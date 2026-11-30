import { readFile } from 'node:fs/promises';
import { failed, observed } from './contract.js';
const readText = (path) => readFile(path, 'utf8');
function textOf(value) {
    return typeof value === 'string' ? value : Buffer.from(value).toString('utf8');
}
/** Read one small numeric value without invoking a shell. */
async function readNumber(path, read) {
    try {
        const value = Number(textOf(await read(path)).trim().split(/\s+/)[0] ?? '');
        return Number.isFinite(value) && value >= 0 ? value : null;
    }
    catch {
        return null;
    }
}
/** Bounded, shell-free system observations; a failed read is never a zero. */
export async function observeSystem(options = {}) {
    const now = options.now ?? Date.now();
    const read = options.readFile ?? readText;
    const load1 = await readNumber('/proc/loadavg', read);
    const meminfo = await read('/proc/meminfo').then(textOf).catch(() => '');
    let total = 0;
    let available = 0;
    for (const line of meminfo.split('\n')) {
        const match = /^(MemTotal|MemAvailable):\s+(\d+)\s+kB/.exec(line);
        if (match === null)
            continue;
        if (match[1] === 'MemTotal')
            total = Number(match[2]) * 1024;
        if (match[1] === 'MemAvailable')
            available = Number(match[2]) * 1024;
    }
    return {
        load: load1 === null ? failed('system', 'loadavg unavailable') : observed(load1, 'system', now),
        memory: total > 0 && available >= 0 && available <= total
            ? observed({ used: total - available, total }, 'system', now)
            : failed('system', 'meminfo unavailable'),
        errors: failed('system', 'journal probe is not available in this one-shot snapshot'),
        failedUnits: failed('system', 'systemctl probe is not available in this one-shot snapshot'),
    };
}
