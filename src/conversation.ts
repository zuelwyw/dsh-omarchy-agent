import { execFile } from 'node:child_process'
import { readdir, readFile, stat } from 'node:fs/promises'
import { promisify } from 'node:util'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { absent, failed, observed, type Observation } from './contract.js'

export interface ConversationOptions {
  readonly env?: NodeJS.ProcessEnv
  readonly now?: number
  readonly maxAgeMs?: number
  readonly readFile?: (path: string) => Promise<string | Uint8Array>
  readonly list?: (path: string) => Promise<string[]>
  readonly stat?: (path: string) => Promise<{ mtimeMs: number }>
}

export interface ConversationFacts {
  readonly sessionId: string
  readonly cwd: string
  readonly permission: string
  readonly branch: string | null
  readonly dirty: number | null
  readonly observedAt: number
}

function text(value: string | Uint8Array): string {
  return typeof value === 'string' ? value : Buffer.from(value).toString('utf8')
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

/** Git facts are read from the confirmed cwd with a bounded argv-only call. */
async function gitFacts(cwd: string): Promise<{ branch: string | null; dirty: number | null }> {
  const exec = promisify(execFile)
  const opts = { cwd, timeout: 2000, maxBuffer: 64 * 1024 }
  try {
    const branch = (await exec('git', ['-C', cwd, 'rev-parse', '--abbrev-ref', 'HEAD'], opts)).stdout.trim()
    const dirty = (await exec('git', ['-C', cwd, 'status', '--porcelain'], opts)).stdout.trim().split('\n').filter(line => line !== '').length
    return {
      branch: /^[A-Za-z0-9._/-]{1,200}$/.test(branch) ? branch : null,
      dirty: Number.isSafeInteger(dirty) && dirty >= 0 ? dirty : null,
    }
  } catch {
    return { branch: null, dirty: null }
  }
}

/** Reject anything that cannot be shown as plain text without a control char. */
function clean(value: unknown, maxLength: number): string | null {
  if (typeof value !== 'string' || value.length === 0 || value.length > maxLength) return null
  return /[\u0000-\u001f\u007f]/.test(value) ? null : value
}

/**
 * Read the most recently touched, non-blank session projection cache entry.
 * This is deliberately narrower than "a session exists": no conversation is
 * reported when the cache is absent, blank, stale, malformed, or unreadable.
 */
export async function observeConversation(options: ConversationOptions = {}): Promise<{
  session: Observation<ConversationFacts>
  cwd: Observation<string>
  permission: Observation<string>
}> {
  const now = options.now ?? Date.now()
  const env = options.env ?? process.env
  const maxAge = options.maxAgeMs ?? 60_000
  const root = join((env.DSH_HOME ?? '').trim() || join(homedir(), '.dsh'), 'storages', 'session_projcache', 'sessions')
  const empty = {
    session: absent<ConversationFacts>('active-conversation', 'no confirmed foreground conversation'),
    cwd: absent<string>('active-conversation', 'no confirmed foreground conversation'),
    permission: absent<string>('active-conversation', 'no confirmed foreground conversation'),
  }
  let names: string[]
  try {
    names = await (options.list ?? readdir)(root)
  } catch {
    return { session: failed('active-conversation', 'projection cache unavailable'), cwd: failed('active-conversation'), permission: failed('active-conversation') }
  }

  const candidates = names.filter(name => /^session-[0-9a-fA-F-]{36}\.json$/.test(name)).slice(0, 512)
  const read = options.readFile ?? readFile
  const statFile = options.stat ?? stat
  let best: { id: string; facts: ConversationFacts; touched: number } | null = null
  for (const name of candidates) {
    try {
      const path = join(root, name)
      const info = await statFile(path)
      if (info.mtimeMs > now + 5_000 || now - info.mtimeMs > maxAge) continue
      const parsed: unknown = JSON.parse(text(await read(path)))
      if (!isRecord(parsed) || parsed.version !== 7 || !isRecord(parsed.record)) continue
      const rows = parsed.record.rows
      if (!isRecord(rows)) continue
      const metadata = isRecord(rows.sessionListMetadata) && isRecord(rows.sessionListMetadata.val) ? rows.sessionListMetadata.val : null
      if (metadata === null || metadata.blank === true) continue
      const cwdValue = isRecord(rows.workingDirectory) ? clean(rows.workingDirectory.val, 4096) : null
      const permissionValue = isRecord(rows.permissions) && isRecord(rows.permissions.val) ? clean(rows.permissions.val.preset, 80) : null
      if (cwdValue === null || permissionValue === null) continue
      const touched = typeof metadata.lastPromptAt === 'number' && Number.isFinite(metadata.lastPromptAt) ? metadata.lastPromptAt : info.mtimeMs
      if (best === null || touched > best.touched) {
        const git = await gitFacts(cwdValue)
        best = {
          id: name.replace(/\.json$/, ''),
          facts: { sessionId: name.replace(/\.json$/, ''), cwd: cwdValue, permission: permissionValue, branch: git.branch, dirty: git.dirty, observedAt: info.mtimeMs },
          touched,
        }
      }
    } catch {
      // One unreadable cache entry never invalidates the others.
    }
  }
  if (best === null) return empty
  return {
    session: observed(best.facts, 'active-conversation', best.facts.observedAt),
    cwd: observed(best.facts.cwd, 'active-conversation', best.facts.observedAt),
    permission: observed(best.facts.permission, 'active-conversation', best.facts.observedAt),
  }
}
