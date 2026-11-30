import { type Observation } from './contract.js';
export interface SessionCountOptions {
    readonly env?: NodeJS.ProcessEnv;
    readonly now?: number;
    readonly list?: (path: string) => Promise<string[]>;
}
/** Count persisted sessions by ID, not by workspace directories. */
export declare function observeSessionCount(options?: SessionCountOptions): Promise<Observation<number>>;
