import { readdir } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { failed, observed } from './contract.js';
/** Count persisted sessions by ID, not by workspace directories. */
export async function observeSessionCount(options = {}) {
    const now = options.now ?? Date.now();
    const env = options.env ?? process.env;
    const root = join((env.DSH_HOME ?? '').trim() || join(homedir(), '.dsh'), 'sessions');
    const list = options.list ?? readdir;
    try {
        const workspaces = await list(root);
        const ids = new Set();
        const results = await Promise.all(workspaces.map(async (workspace) => {
            try {
                return await list(join(root, workspace));
            }
            catch {
                return [];
            }
        }));
        for (const names of results) {
            for (const name of names) {
                if (!/^session-[0-9a-fA-F-]{36}$/.test(name))
                    continue;
                ids.add(name);
            }
        }
        return observed(ids.size, 'dsh-session-service', now, 'persisted sessions by unique ID');
    }
    catch {
        return failed('dsh-session-service', 'session directory unavailable');
    }
}
