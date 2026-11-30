import { type Observation } from './contract.js';
export interface ConversationOptions {
    readonly env?: NodeJS.ProcessEnv;
    readonly now?: number;
    readonly maxAgeMs?: number;
    readonly readFile?: (path: string) => Promise<string | Uint8Array>;
    readonly list?: (path: string) => Promise<string[]>;
    readonly stat?: (path: string) => Promise<{
        mtimeMs: number;
    }>;
}
export interface ConversationFacts {
    readonly sessionId: string;
    readonly cwd: string;
    readonly permission: string;
    readonly branch: string | null;
    readonly dirty: number | null;
    readonly observedAt: number;
}
/**
 * Read the most recently touched, non-blank session projection cache entry.
 * This is deliberately narrower than "a session exists": no conversation is
 * reported when the cache is absent, blank, stale, malformed, or unreadable.
 */
export declare function observeConversation(options?: ConversationOptions): Promise<{
    session: Observation<ConversationFacts>;
    cwd: Observation<string>;
    permission: Observation<string>;
}>;
