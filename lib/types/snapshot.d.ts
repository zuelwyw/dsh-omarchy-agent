import { type Observation, type SnapshotV2 } from './contract.js';
import { type InstanceRecord } from './instance.js';
export interface SnapshotOptions {
    readonly now?: number;
    readonly env?: NodeJS.ProcessEnv;
    readonly readFile?: (path: string) => Promise<string | Uint8Array>;
    readonly listInstances?: (env: NodeJS.ProcessEnv, now: number) => Promise<InstanceRecord[]>;
}
export declare const EMPTY_SNAPSHOT: (now?: number) => SnapshotV2;
/**
 * Build the complete structured snapshot from disk-only sources.
 * Host-side live values are merged by the caller; this module never guesses a
 * foreground conversation, a server identity, or an account total.
 */
export declare function buildSnapshot(options?: SnapshotOptions): Promise<SnapshotV2>;
/** Merge host-verified values without allowing them to override probes with guesses. */
export declare function mergeObservations(snapshot: SnapshotV2, values: Record<string, Observation<unknown>>): SnapshotV2;
