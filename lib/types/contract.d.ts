/** Stable version of the structured snapshot shared by the bar, tools and clipboard. */
export declare const SNAPSHOT_SCHEMA_VERSION = 2;
/** Validity of one observed value. A real zero remains `ok`; only absence is not `ok`. */
export type ObservationStatus = 'ok' | 'stale' | 'unavailable' | 'failed' | 'absent' | 'unverified';
/** Where a displayed value came from, so no source can masquerade as another. */
export type ObservationSource = 'panel-managed' | 'dsh-web-instance' | 'dsh-web-observed' | 'port' | 'active-conversation' | 'dsh-session-service' | 'omarchy-collector' | 'workbuddy-cli' | 'account-quota' | 'system' | 'setting' | 'unverified';
/** One field plus the facts needed to judge whether it can be shown. */
export interface Observation<T> {
    readonly value: T | null;
    readonly status: ObservationStatus;
    readonly source: ObservationSource;
    readonly observedAt: number | null;
    readonly detail?: string;
}
/** A value that may be absent without inventing a zero or a default. */
export declare function absent<T>(source: ObservationSource, detail?: string): Observation<T>;
/** A verified value. `value` may legitimately be `0`. */
export declare function observed<T>(value: T, source: ObservationSource, observedAt?: number, detail?: string): Observation<T>;
/** A stale but previously verified value; its original collection time is kept. */
export declare function stale<T>(value: T, source: ObservationSource, observedAt: number | null, detail?: string): Observation<T>;
/** A failed probe never presents a cached value as current. */
export declare function failed<T>(source: ObservationSource, detail?: string): Observation<T>;
/** A value whose origin could not be confirmed is never promoted to DSH state. */
export declare function unverified<T>(source?: ObservationSource, detail?: string): Observation<T>;
export type SnapshotGroup = Record<string, Observation<unknown>>;
export interface SnapshotV2 {
    readonly schemaVersion: typeof SNAPSHOT_SCHEMA_VERSION;
    readonly collectedAt: number;
    readonly server: SnapshotGroup;
    readonly conversation: SnapshotGroup;
    readonly sessions: SnapshotGroup;
    readonly usage: SnapshotGroup;
    readonly system: SnapshotGroup;
}
/** Render a verified zero as zero; render only absence or failure as a dash. */
export declare function displayCount(observation: Observation<number> | undefined): string;
/** Never label an unknown or empty source as running. */
export declare function displayStatus(observation: Observation<string> | undefined): string;
/** Convert v2 to the old flat shape without filling unknown fields with fake values. */
export declare function legacySignals(snapshot: SnapshotV2): Record<string, unknown>;
