export interface PublisherOptions {
    readonly env?: NodeJS.ProcessEnv;
    readonly pid?: number;
    readonly origin: string;
    readonly host: string;
    readonly port: number;
    readonly now?: () => number;
    readonly renewMs?: number;
    readonly write?: (path: string, data: string) => Promise<void>;
    readonly remove?: (path: string) => Promise<void>;
}
/** Publish a short-lived, non-secret instance record for the local bar panel. */
export declare function createInstancePublisher(options: PublisherOptions): {
    start: () => Promise<() => Promise<void>>;
};
