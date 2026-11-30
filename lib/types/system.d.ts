import { type SnapshotV2 } from './contract.js';
export interface SystemOptions {
    readonly now?: number;
    readonly readFile?: (path: string) => Promise<string | Uint8Array>;
}
/** Bounded, shell-free system observations; a failed read is never a zero. */
export declare function observeSystem(options?: SystemOptions): Promise<SnapshotV2['system']>;
