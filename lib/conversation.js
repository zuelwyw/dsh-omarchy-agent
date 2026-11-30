import { execFile } from 'node:child_process';
import { readdir, readFile, stat } from 'node:fs/promises';
import { promisify } from 'node:util';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { absent, failed, observed } from './contract.js';
function text(value) {
    return typeof value === 'string' ? value : Buffer.from(value).toString('utf8');
}
function isRecord(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
}
/** Git facts are read from the confirmed cwd with a bounded argv-only call. */
async function gitFacts(cwd) {
    const exec = promisify(execFile);
    const opts = { cwd, timeout: 2000, maxBuffer: 64 * 1024 };
    try {
        const branch = (await exec('git', ['-C', cwd, 'rev-parse', '--abbrev-ref', 'HEAD'], opts)).stdout.trim();
        const dirty = (await exec('git', ['-C', cwd, 'status', '--porcelain'], opts)).stdout.trim().split('\n').filter(line => line !== '').length;
        return {
            branch: /^[A-Za-z0-9._/-]{1,200}$/.test(branch) ? branch : null,
            dirty: Number.isSafeInteger(dirty) && dirty >= 0 ? dirty : null,
        };
    }
    catch {
        return { branch: null, dirty: null };
    }
}
/** Reject anything that cannot be shown as plain text without a control char. */
function clean(value, maxLength) {
    if (typeof value !== 'string' || value.length === 0 || value.length > maxLength)
        return null;
    return /[\u0000-\u001f\u007f]/.test(value) ? null : value;
}
/**
 * Read the most recently touched, non-blank session projection cache entry.
 * This is deliberately narrower than "a session exists": no conversation is
 * reported when the cache is absent, blank, stale, malformed, or unreadable.
 */
export async function observeConversation(options = {}) {
    const now = options.now ?? Date.now();
    const env = options.env ?? process.env;
    const maxAge = options.maxAgeMs ?? 60_000;
    const root = join((env.DSH_HOME ?? '').trim() || join(homedir(), '.dsh'), 'storages', 'session_projcache', 'sessions');
    const empty = {
        session: absent('active-conversation', 'no confirmed foreground conversation'),
        cwd: absent('active-conversation', 'no confirmed foreground conversation'),
        permission: absent('active-conversation', 'no confirmed foreground conversation'),
    };
    let names;
    try {
        names = await (options.list ?? readdir)(root);
    }
    catch {
        return { session: failed('active-conversation', 'projection cache unavailable'), cwd: failed('active-conversation'), permission: failed('active-conversation') };
    }
    const candidates = names.filter(name => /^session-[0-9a-fA-F-]{36}\.json$/.test(name)).slice(0, 512);
    const read = options.readFile ?? readFile;
    const statFile = options.stat ?? stat;
    let best = null;
    for (const name of candidates) {
        try {
            const path = join(root, name);
            const info = await statFile(path);
            if (info.mtimeMs > now + 5_000 || now - info.mtimeMs > maxAge)
                continue;
            const parsed = JSON.parse(text(await read(path)));
            if (!isRecord(parsed) || parsed.version !== 7 || !isRecord(parsed.record))
                continue;
            const rows = parsed.record.rows;
            if (!isRecord(rows))
                continue;
            const metadata = isRecord(rows.sessionListMetadata) && isRecord(rows.sessionListMetadata.val) ? rows.sessionListMetadata.val : null;
            if (metadata === null || metadata.blank === true)
                continue;
            const cwdValue = isRecord(rows.workingDirectory) ? clean(rows.workingDirectory.val, 4096) : null;
            const permissionValue = isRecord(rows.permissions) && isRecord(rows.permissions.val) ? clean(rows.permissions.val.preset, 80) : null;
            if (cwdValue === null || permissionValue === null)
                continue;
            const touched = typeof metadata.lastPromptAt === 'number' && Number.isFinite(metadata.lastPromptAt) ? metadata.lastPromptAt : info.mtimeMs;
            if (best === null || touched > best.touched) {
                const git = await gitFacts(cwdValue);
                best = {
                    id: name.replace(/\.json$/, ''),
                    facts: { sessionId: name.replace(/\.json$/, ''), cwd: cwdValue, permission: permissionValue, branch: git.branch, dirty: git.dirty, observedAt: info.mtimeMs },
                    touched,
                };
            }
        }
        catch {
            // One unreadable cache entry never invalidates the others.
        }
    }
    if (best === null)
        return empty;
    return {
        session: observed(best.facts, 'active-conversation', best.facts.observedAt),
        cwd: observed(best.facts.cwd, 'active-conversation', best.facts.observedAt),
        permission: observed(best.facts.permission, 'active-conversation', best.facts.observedAt),
    };
}
