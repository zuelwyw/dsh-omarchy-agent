/** Stable version of the structured snapshot shared by the bar, tools and clipboard. */
export const SNAPSHOT_SCHEMA_VERSION = 2;
/** A value that may be absent without inventing a zero or a default. */
export function absent(source, detail) {
    return { value: null, status: 'absent', source, observedAt: null, ...(detail === undefined ? {} : { detail }) };
}
/** A verified value. `value` may legitimately be `0`. */
export function observed(value, source, observedAt = Date.now(), detail) {
    return { value, status: 'ok', source, observedAt, ...(detail === undefined ? {} : { detail }) };
}
/** A stale but previously verified value; its original collection time is kept. */
export function stale(value, source, observedAt, detail) {
    return { value, status: 'stale', source, observedAt, ...(detail === undefined ? {} : { detail }) };
}
/** A failed probe never presents a cached value as current. */
export function failed(source, detail) {
    return { value: null, status: 'failed', source, observedAt: null, ...(detail === undefined ? {} : { detail }) };
}
/** A value whose origin could not be confirmed is never promoted to DSH state. */
export function unverified(source = 'unverified', detail) {
    return { value: null, status: 'unverified', source, observedAt: null, ...(detail === undefined ? {} : { detail }) };
}
/** Render a verified zero as zero; render only absence or failure as a dash. */
export function displayCount(observation) {
    if (observation === undefined || observation.status !== 'ok' || observation.value === null)
        return '—';
    return String(observation.value);
}
/** Never label an unknown or empty source as running. */
export function displayStatus(observation) {
    if (observation === undefined || observation.status !== 'ok' || observation.value === null || observation.value === '')
        return '—';
    return observation.value;
}
/** Convert v2 to the old flat shape without filling unknown fields with fake values. */
export function legacySignals(snapshot) {
    const flat = {};
    for (const group of Object.values(snapshot)) {
        if (group === null || typeof group !== 'object' || Array.isArray(group))
            continue;
        for (const [key, entry] of Object.entries(group)) {
            if (entry === null || typeof entry !== 'object')
                continue;
            flat[key] = entry.status === 'ok' ? entry.value : null;
        }
    }
    return flat;
}
