import { readFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { absent, failed, observed, SNAPSHOT_SCHEMA_VERSION, type Observation, type SnapshotV2 } from './contract.js'
import { listInstanceCandidates, type InstanceRecord } from './instance.js'

export interface SnapshotOptions {
  readonly now?: number
  readonly env?: NodeJS.ProcessEnv
  readonly readFile?: (path: string) => Promise<string | Uint8Array>
  readonly listInstances?: (env: NodeJS.ProcessEnv, now: number) => Promise<InstanceRecord[]>
}

export const EMPTY_SNAPSHOT = (now = Date.now()): SnapshotV2 => ({
  schemaVersion: SNAPSHOT_SCHEMA_VERSION,
  collectedAt: now,
  server: {
    state: absent('unverified', 'server identity was not verified'),
    origin: absent('unverified'),
    managed: absent('unverified'),
  },
  conversation: {
    sessionId: absent('active-conversation', 'no confirmed foreground conversation'),
    cwd: absent('active-conversation'),
    permission: absent('active-conversation'),
    project: absent('active-conversation'),
  },
  sessions: {
    total: absent('dsh-session-service'),
    running: absent('dsh-session-service'),
  },
  usage: {
    dshCalls: absent('omarchy-collector'),
    workbuddyCredits: absent('workbuddy-cli'),
    accountQuota: absent('account-quota'),
  },
  system: {
    load: absent('system'),
    errors: absent('system'),
    failedUnits: absent('system'),
  },
})

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function numberIn(value: unknown, min: number, max: number): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max ? value : null
}

function stringIn(value: unknown, maxLength: number): string | null {
  return typeof value === 'string' && value.length > 0 && value.length <= maxLength ? value : null
}

/** Parse an Omarchy usage record without exposing credentials or treating a zero as absence. */
function parseUsageRecord(text: string | Uint8Array): Record<string, unknown> | null {
  try {
    const parsed: unknown = JSON.parse(typeof text === 'string' ? text : Buffer.from(text).toString('utf8'))
    return isRecord(parsed) ? parsed : null
  } catch {
    return null
  }
}

/**
 * Build the complete structured snapshot from disk-only sources.
 * Host-side live values are merged by the caller; this module never guesses a
 * foreground conversation, a server identity, or an account total.
 */
export async function buildSnapshot(options: SnapshotOptions = {}): Promise<SnapshotV2> {
  const now = options.now ?? Date.now()
  const env = options.env ?? process.env
  const snapshot = EMPTY_SNAPSHOT(now)
  const read = options.readFile ?? readFile
  const list = options.listInstances ?? listInstanceCandidates

  try {
    const instances = (await list(env, now))
      .filter(instance => numberIn(instance.port, 1, 65535) !== null)
      .sort((left, right) => right.publishedAt - left.publishedAt)
    const instance = instances[0]
    if (instance !== undefined) {
      snapshot.server.state = observed('dsh-web', 'dsh-web-instance', instance.publishedAt, `${instance.host}:${instance.port}`)
      snapshot.server.origin = observed(instance.origin, 'dsh-web-instance', instance.publishedAt)
      snapshot.server.pid = observed(instance.pid, 'dsh-web-instance', instance.publishedAt)
      snapshot.server.instanceId = observed(instance.instanceId, 'dsh-web-instance', instance.publishedAt)
      snapshot.server.managed = observed(false, 'dsh-web-instance', instance.publishedAt, 'external instance record')
    }
  } catch {
    snapshot.server.state = failed('dsh-web-instance', 'instance scan failed')
  }

  const usageDir = join(homedir(), '.local', 'state', 'omarchy', 'agents', 'usage')
  const sources = ['dsh-workbuddy', 'deepseek', 'agy', 'codex'] as const
  const records: Array<{ id: string; value: Record<string, unknown> }> = []
  for (const id of sources) {
    try {
      const value = parseUsageRecord(await read(join(usageDir, `${id}.json`)))
      if (value !== null) records.push({ id, value })
    } catch {
      // A missing individual collector does not invalidate the others.
    }
  }

  if (records.length > 0) {
    let prompts = 0
    let tokens = 0
    let partial = false
    for (const { id, value } of records) {
      const dayPrompts = numberIn(value.todayPrompts ?? (value as { promptsToday?: unknown }).promptsToday, 0, Number.MAX_SAFE_INTEGER)
      const dayTokens = numberIn(value.todayTotalTokens ?? (value as { tokensToday?: unknown }).tokensToday, 0, Number.MAX_SAFE_INTEGER)
      if (dayPrompts === null || dayTokens === null) partial = true
      prompts += dayPrompts ?? 0
      tokens += dayTokens ?? 0
    }
    snapshot.usage.dshCalls = observed(
      { prompts, tokens, sources: records.map(record => record.id), partial },
      'omarchy-collector',
      now,
      partial ? 'some collectors did not report both figures' : undefined,
    )
  }

  const deepseek = records.find(record => record.id === 'deepseek')?.value
  if (deepseek !== undefined) {
    const balance = deepseek.balance
    const remaining = isRecord(balance) ? numberIn(balance.remaining, 0, Number.MAX_SAFE_INTEGER) : null
    const tier = stringIn(deepseek.tierLabel, 80)
    const status = stringIn(deepseek.usageStatusText, 160)
    if (remaining !== null) {
      snapshot.usage.accountQuota = observed(
        { provider: 'deepseek', remaining },
        'account-quota',
        now,
        tier === null ? undefined : tier,
      )
    } else if (tier === null && status === null) {
      snapshot.usage.accountQuota = observed(
        { provider: 'deepseek', available: false },
        'account-quota',
        now,
        'no API key or account quota reported',
      )
    }
  }

  return snapshot
}

/** Merge host-verified values without allowing them to override probes with guesses. */
export function mergeObservations(snapshot: SnapshotV2, values: Record<string, Observation<unknown>>): SnapshotV2 {
  const merged: Record<string, Record<string, Observation<unknown>>> = {
    server: { ...snapshot.server },
    conversation: { ...snapshot.conversation },
    sessions: { ...snapshot.sessions },
    usage: { ...snapshot.usage },
    system: { ...snapshot.system },
  }
  for (const [key, value] of Object.entries(values)) {
    for (const group of Object.values(merged)) {
      if (Object.hasOwn(group, key)) group[key] = value
    }
  }
  return {
    ...snapshot,
    server: merged.server as SnapshotV2['server'],
    conversation: merged.conversation as SnapshotV2['conversation'],
    sessions: merged.sessions as SnapshotV2['sessions'],
    usage: merged.usage as SnapshotV2['usage'],
    system: merged.system as SnapshotV2['system'],
  }
}
