/** Minimal, non-secret description of a live local DSH Web instance. */
export interface InstanceRecord {
    readonly schemaVersion: 2;
    readonly instanceId: string;
    readonly pid: number;
    readonly processStartId: string;
    readonly origin: string;
    readonly host: string;
    readonly port: number;
    readonly publishedAt: number;
    readonly expiresAt: number;
    readonly dshVersion?: string;
    readonly profile?: string;
}
export declare const INSTANCE_SCHEMA_VERSION: 2;
export declare const INSTANCE_TTL_MS = 15000;
export declare const INSTANCE_DIR_MODE = 448;
/** Runtime directory root, with a stable fallback for non-systemd sessions. */
export declare function runtimeRoot(env?: NodeJS.ProcessEnv): string;
/** Private directory holding one instance record per live DSH Web process. */
export declare function instanceDir(env?: NodeJS.ProcessEnv): string;
/** Predictable file name; ownership and content are validated before use. */
export declare function instancePath(pid: number, env?: NodeJS.ProcessEnv): string;
/** Stable, non-secret identifier that survives PID reuse only for the same start. */
export declare function processStartId(startTimeTicks: number, bootId: string): string;
/** Validate shape and freshness before any value reaches the UI. */
export declare function isFreshInstance(value: unknown, now?: number, env?: NodeJS.ProcessEnv): value is InstanceRecord;
/** Read one private instance record; symlinks, parse errors and stale files are ignored. */
export declare function readInstance(pid: number, env?: NodeJS.ProcessEnv, now?: number): Promise<InstanceRecord | null>;
/** List candidate PIDs for one configured port without trusting stale records. */
export declare function listInstanceCandidates(env?: NodeJS.ProcessEnv, now?: number): Promise<InstanceRecord[]>;
/** Resolve the real directory, rejecting symlink substitution. */
export declare function resolveInstanceDir(env?: NodeJS.ProcessEnv): Promise<string | null>;
