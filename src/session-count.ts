import { readdir } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { failed, observed, type Observation } from './contract.js'

export interface SessionCountOptions {
  readonly env?: NodeJS.ProcessEnv
  readonly now?: number
  readonly list?: (path: string) => Promise<string[]>
}

/** Count persisted sessions by ID, not by workspace directories. */
export async function observeSessionCount(options: SessionCountOptions = {}): Promise<Observation<number>> {
  const now = options.now ?? Date.now()
  const env = options.env ?? process.env
  const root = join((env.DSH_HOME ?? '').trim() || join(homedir(), '.dsh'), 'sessions')
  const list = options.list ?? readdir
  try {
    const workspaces = await list(root)
    const ids = new Set<string>()
    const results = await Promise.all(workspaces.map(async workspace => {
      try {
        return await list(join(root, workspace))
      } catch {
        return [] as string[]
      }
    }))
    for (const names of results) {
      for (const name of names) {
        if (!/^session-[0-9a-fA-F-]{36}$/.test(name)) continue
        ids.add(name)
      }
    }
    return observed(ids.size, 'dsh-session-service', now, 'persisted sessions by unique ID')
  } catch {
    return failed('dsh-session-service', 'session directory unavailable')
  }
}
