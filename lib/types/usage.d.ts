import type { Config } from './config.js';
import { type Observation } from './contract.js';
import { type RunOptions } from './exec.js';
export interface WorkbuddyCreditView {
    readonly region: 'cn' | 'global';
    readonly status: string;
    readonly credits: number | null;
    readonly accountName?: string;
    readonly accountCount?: number;
    readonly hostBundle?: string;
}
export interface WorkbuddyResult {
    readonly available: boolean;
    readonly credits: Observation<WorkbuddyCreditView[]>;
}
/** Resolve the WorkBuddy CLI without executing any user-supplied path. */
export declare function workbuddyCli(config: Config): string | null;
/** Parse only the fields the panel needs; an error string invalidates a zero. */
export declare function parseWorkbuddyStatus(text: string, now?: number): Observation<WorkbuddyCreditView[]>;
/** Read one WorkBuddy status snapshot. No network or credential operation runs here. */
export declare function readWorkbuddyCredits(config: Config, options: RunOptions, now?: number): Promise<WorkbuddyResult>;
/** Keep only the last successful result for the same selected account. */
export declare function cacheCredits(previous: Observation<WorkbuddyCreditView[]> | null, next: Observation<WorkbuddyCreditView[]>, now?: number): Observation<WorkbuddyCreditView[]>;
