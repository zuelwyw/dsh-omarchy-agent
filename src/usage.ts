import { createRequire } from 'node:module'
import { homedir } from 'node:os'
import { dirname, isAbsolute, join, resolve } from 'node:path'
import type { Config } from './config.js'
import { failed, observed, stale, type Observation } from './contract.js'
import { run, type RunOptions } from './exec.js'

export interface WorkbuddyCreditView {
  readonly region: 'cn' | 'global'
  readonly status: string
  readonly credits: number | null
  readonly accountName?: string
  readonly accountCount?: number
  readonly hostBundle?: string
}

export interface WorkbuddyResult {
  readonly available: boolean
  readonly credits: Observation<WorkbuddyCreditView[]>
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

/** Resolve the WorkBuddy CLI without executing any user-supplied path. */
export function workbuddyCli(config: Config): string | null {
  const configured = config.workbuddyCli?.trim()
  if (configured !== undefined && configured !== '') {
    if (!isAbsolute(configured)) return null
    const normalized = resolve(configured)
    if (normalized !== '/usr/share/omarchy' && !normalized.startsWith('/usr/share/omarchy/')) return normalized
    return null
  }
  const roots = [process.cwd(), homedir(), join(homedir(), '.dsh', 'profiles', 'web')]
  for (const root of roots) {
    try {
      const require = createRequire(join(root, 'package.json'))
      const manifest = require.resolve('dsh-connect-workbuddy/package.json')
      const packageJson = require(manifest) as { bin?: Record<string, unknown> }
      const bin = packageJson.bin?.['dsh-connect-workbuddy']
      if (typeof bin !== 'string') continue
      const path = resolve(dirname(manifest), bin)
      return isAbsolute(path) ? path : null
    } catch {
      // Another root may carry the optional bundle.
    }
  }
  return null
}

/** Parse only the fields the panel needs; an error string invalidates a zero. */
export function parseWorkbuddyStatus(text: string, now = Date.now()): Observation<WorkbuddyCreditView[]> {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    return failed('workbuddy-cli', 'invalid JSON')
  }
  if (!isRecord(parsed) || parsed.schemaVersion !== 10 || parsed.package !== 'dsh-connect-workbuddy') {
    return failed('workbuddy-cli', 'unsupported output schema')
  }
  const regions = parsed.regions
  if (!isRecord(regions) || !isRecord(regions.cn) || !isRecord(regions.global)) {
    return failed('workbuddy-cli', 'missing regions')
  }
  const views: WorkbuddyCreditView[] = []
  for (const region of ['cn', 'global'] as const) {
    const entry = regions[region]
    if (!isRecord(entry) || typeof entry.status !== 'string' || entry.status.length > 80) {
      return failed('workbuddy-cli', `invalid ${region} region`)
    }
    const creditValue = entry.credits
    const credits = typeof creditValue === 'number' && Number.isFinite(creditValue) && creditValue >= 0 && creditValue <= 1e12 ? creditValue : null
    if (typeof entry.creditsError === 'string' && entry.creditsError.length > 0) return failed('workbuddy-cli', `invalid ${region} credits`)
    if (entry.creditsError !== undefined && typeof entry.creditsError !== 'string') return failed('workbuddy-cli', `invalid ${region} error`)
    if (creditValue !== undefined && credits === null) return failed('workbuddy-cli', `invalid ${region} credits`)
    const accountCount = typeof entry.accountCount === 'number' && Number.isInteger(entry.accountCount) && entry.accountCount >= 0 ? entry.accountCount : undefined
    const accountName = typeof entry.accountName === 'string' && entry.accountName.length > 0 && entry.accountName.length <= 160 ? entry.accountName : undefined
    views.push({ region, status: entry.status, credits, ...(accountName === undefined ? {} : { accountName }), ...(accountCount === undefined ? {} : { accountCount }) })
  }
  return observed(views, 'workbuddy-cli', now)
}

/** Read one WorkBuddy status snapshot. No network or credential operation runs here. */
export async function readWorkbuddyCredits(config: Config, options: RunOptions, now = Date.now()): Promise<WorkbuddyResult> {
  const cli = workbuddyCli(config)
  if (cli === null) return { available: false, credits: failed('workbuddy-cli', 'CLI not installed in this profile') }
  const outcome = await run(process.execPath, [cli, 'status', '--json'], options)
  if (!outcome.ok) {
    // A signed-out WorkBuddy can still emit valid JSON with exit code 1.
    if (outcome.stdout.trim() === '') {
      return { available: true, credits: failed('workbuddy-cli', outcome.stderr.trim() || 'CLI failed') }
    }
  }
  return { available: true, credits: parseWorkbuddyStatus(outcome.stdout, now) }
}

/** Keep only the last successful result for the same selected account. */
export function cacheCredits(
  previous: Observation<WorkbuddyCreditView[]> | null,
  next: Observation<WorkbuddyCreditView[]>,
  now = Date.now(),
): Observation<WorkbuddyCreditView[]> {
  if (next.status === 'ok') return next
  if (previous === null || previous.status !== 'ok' || previous.value === null) return next
  if (next.status === 'absent') return stale(previous.value, 'workbuddy-cli', previous.observedAt, next.detail)
  if (next.status !== 'failed') return next
  return stale(previous.value, 'workbuddy-cli', previous.observedAt, next.detail)
}
