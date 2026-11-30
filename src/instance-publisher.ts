import { mkdir, rename, readFile, unlink, writeFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { join } from 'node:path'
import { INSTANCE_SCHEMA_VERSION, INSTANCE_TTL_MS, instanceDir, instancePath, processStartId } from './instance.js'

export interface PublisherOptions {
  readonly env?: NodeJS.ProcessEnv
  readonly pid?: number
  readonly origin: string
  readonly host: string
  readonly port: number
  readonly now?: () => number
  readonly renewMs?: number
  readonly write?: (path: string, data: string) => Promise<void>
  readonly remove?: (path: string) => Promise<void>
}

async function kernelStartId(pid: number): Promise<string | null> {
  try {
    const stat = await readFile(`/proc/${pid}/stat`, 'utf8')
    const close = stat.lastIndexOf(')')
    if (close < 0) return null
    const fields = stat.slice(close + 2).trim().split(/\s+/)
    const starttime = Number(fields[17])
    const boot = (await readFile('/proc/sys/kernel/random/boot_id', 'utf8')).trim()
    if (!Number.isFinite(starttime) || boot.length === 0) return null
    return processStartId(starttime, boot)
  } catch {
    return null
  }
}

/** Publish a short-lived, non-secret instance record for the local bar panel. */
export function createInstancePublisher(options: PublisherOptions): { start: () => Promise<() => Promise<void>> } {
  const env = options.env ?? process.env
  const pid = options.pid ?? process.pid
  const now = options.now ?? Date.now
  const renewMs = options.renewMs ?? 5_000
  const dir = instanceDir(env)
  const path = instancePath(pid, env)
  const write = options.write ?? ((target, data) => writeFile(target, data, { mode: 0o600 }))
  const remove = options.remove ?? ((target) => unlink(target).catch(() => {}))
  const instanceId = randomUUID().replace(/-/g, '').slice(0, 24)

  return {
    async start(): Promise<() => Promise<void>> {
      const startId = await kernelStartId(pid)
      if (startId === null) return async () => {}
      let active = true
      const publish = async (): Promise<void> => {
        if (!active) return
        const publishedAt = now()
        const record = {
          schemaVersion: INSTANCE_SCHEMA_VERSION,
          instanceId,
          pid,
          processStartId: startId,
          origin: options.origin,
          host: options.host,
          port: options.port,
          publishedAt,
          expiresAt: publishedAt + INSTANCE_TTL_MS,
        }
        try {
          await mkdir(dir, { recursive: true, mode: 0o700 })
          const temporary = join(dir, `.instance-${pid}-${randomUUID().slice(0, 8)}.tmp`)
          await write(temporary, `${JSON.stringify(record)}\n`)
          await rename(temporary, path)
        } catch {
          // A failed publish is never fatal to the host process.
        }
      }
      await publish()
      const timer = setInterval(() => { void publish() }, renewMs)
      timer.unref?.()
      return async () => {
        active = false
        clearInterval(timer)
        await remove(path)
      }
    },
  }
}
