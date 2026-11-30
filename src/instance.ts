import { createHash } from 'node:crypto'
import { lstat, readFile, readdir, realpath } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'

/** Minimal, non-secret description of a live local DSH Web instance. */
export interface InstanceRecord {
  readonly schemaVersion: 2
  readonly instanceId: string
  readonly pid: number
  readonly processStartId: string
  readonly origin: string
  readonly host: string
  readonly port: number
  readonly publishedAt: number
  readonly expiresAt: number
  readonly dshVersion?: string
  readonly profile?: string
}

export const INSTANCE_SCHEMA_VERSION = 2 as const
export const INSTANCE_TTL_MS = 15_000
export const INSTANCE_DIR_MODE = 0o700

/** Runtime directory root, with a stable fallback for non-systemd sessions. */
export function runtimeRoot(env: NodeJS.ProcessEnv = process.env): string {
  const candidate = (env.XDG_RUNTIME_DIR ?? '').trim()
  return candidate !== '' ? candidate : join(tmpdir(), `dsh-omarchy-agent-${env.USER || 'user'}`)
}

/** Private directory holding one instance record per live DSH Web process. */
export function instanceDir(env: NodeJS.ProcessEnv = process.env): string {
  return join(runtimeRoot(env), 'dsh-omarchy-agent')
}

/** Predictable file name; ownership and content are validated before use. */
export function instancePath(pid: number, env: NodeJS.ProcessEnv = process.env): string {
  if (!Number.isSafeInteger(pid) || pid <= 0) throw new RangeError('invalid pid')
  return join(instanceDir(env), `instance-${pid}.json`)
}

/** Stable, non-secret identifier that survives PID reuse only for the same start. */
export function processStartId(startTimeTicks: number, bootId: string): string {
  return createHash('sha256').update(`${bootId}:${startTimeTicks}`).digest('hex').slice(0, 24)
}

/** Validate shape and freshness before any value reaches the UI. */
export function isFreshInstance(value: unknown, now = Date.now(), env: NodeJS.ProcessEnv = process.env): value is InstanceRecord {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false
  const record = value as Partial<InstanceRecord>
  if (record.schemaVersion !== INSTANCE_SCHEMA_VERSION) return false
  if (!Number.isSafeInteger(record.pid) || (record.pid ?? 0) <= 0) return false
  if (typeof record.instanceId !== 'string' || !/^[a-zA-Z0-9_-]{8,128}$/.test(record.instanceId)) return false
  if (typeof record.processStartId !== 'string' || !/^[a-f0-9]{24}$/.test(record.processStartId)) return false
  if (typeof record.origin !== 'string' || !/^https?:\/\/[^/\s]+$/.test(record.origin)) return false
  if (typeof record.host !== 'string' || record.host.length === 0 || record.host.length > 256) return false
  if (!Number.isSafeInteger(record.port) || (record.port ?? 0) < 1 || (record.port ?? 0) > 65535) return false
  if (!Number.isSafeInteger(record.publishedAt) || !Number.isSafeInteger(record.expiresAt)) return false
  if ((record.expiresAt ?? 0) <= now || (record.expiresAt ?? 0) - (record.publishedAt ?? 0) > INSTANCE_TTL_MS) return false
  const expected = instancePath(record.pid as number, env)
  if (dirname(resolve(expected)) !== resolve(instanceDir(env))) return false
  return true
}

/** Read one private instance record; symlinks, parse errors and stale files are ignored. */
export async function readInstance(pid: number, env: NodeJS.ProcessEnv = process.env, now = Date.now()): Promise<InstanceRecord | null> {
  const path = instancePath(pid, env)
  try {
    const info = await lstat(path)
    if (!info.isFile() || info.uid !== process.getuid?.()) return null
    if (info.size > 16 * 1024) return null
    const parsed: unknown = JSON.parse(await readFile(path, 'utf8'))
    return isFreshInstance(parsed, now, env) ? parsed : null
  } catch {
    return null
  }
}

/** List candidate PIDs for one configured port without trusting stale records. */
export async function listInstanceCandidates(env: NodeJS.ProcessEnv = process.env, now = Date.now()): Promise<InstanceRecord[]> {
  const dir = instanceDir(env)
  let names: string[]
  try {
    const info = await lstat(dir)
    if (!info.isDirectory() || info.isSymbolicLink() || info.uid !== process.getuid?.()) return []
    names = await readdir(dir)
  } catch {
    return []
  }
  const found: InstanceRecord[] = []
  for (const name of names.slice(0, 128)) {
    const match = /^instance-(\d+)\.json$/.exec(name)
    if (match === null) continue
    const pid = Number(match[1])
    const record = await readInstance(pid, env, now)
    if (record !== null) found.push(record)
  }
  return found
}

/** Resolve the real directory, rejecting symlink substitution. */
export async function resolveInstanceDir(env: NodeJS.ProcessEnv = process.env): Promise<string | null> {
  const dir = instanceDir(env)
  try {
    const info = await lstat(dir)
    if (!info.isDirectory() || info.isSymbolicLink()) return null
    return await realpath(dir)
  } catch {
    return null
  }
}
