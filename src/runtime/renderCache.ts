import { createHash } from "node:crypto";

type CacheEntry<T> = {
    value: T;
    bytes: number;
    createdAt: number;
    touchedAt: number;
};

export type RenderCacheOptions = {
    maxEntries: number;
    maxBytes: number;
    ttlMs: number;
};

export type RenderCacheStats = {
    entries: number;
    bytes: number;
    hits: number;
    misses: number;
    evictions: number;
};

export class RenderCache<T> {
    private readonly entries = new Map<string, CacheEntry<T>>();
    private readonly inFlight = new Map<string, Promise<T>>();
    private bytes = 0;
    private hits = 0;
    private misses = 0;
    private evictions = 0;

    constructor(private readonly options: RenderCacheOptions) {}

    get(key: string, now = Date.now()): T | undefined {
        const entry = this.entries.get(key);
        if (!entry) {
            this.misses++;
            return undefined;
        }
        if (now - entry.createdAt > this.options.ttlMs) {
            this.delete(key);
            this.misses++;
            return undefined;
        }
        entry.touchedAt = now;
        this.entries.delete(key);
        this.entries.set(key, entry);
        this.hits++;
        return entry.value;
    }

    set(key: string, value: T, bytes: number, now = Date.now()): void {
        this.delete(key);
        const entry: CacheEntry<T> = {
            value,
            bytes: Math.max(0, Math.floor(bytes)),
            createdAt: now,
            touchedAt: now
        };
        this.entries.set(key, entry);
        this.bytes += entry.bytes;
        this.evict(now);
    }

    getOrSet(key: string, bytes: (value: T) => number, render: () => Promise<T>, now = Date.now()): Promise<T> {
        const cached = this.get(key, now);
        if (cached !== undefined) return Promise.resolve(cached);
        const pending = this.inFlight.get(key);
        if (pending) {
            this.hits++;
            return pending;
        }
        const next = render()
            .then(value => {
                this.set(key, value, bytes(value), Date.now());
                return value;
            })
            .finally(() => this.inFlight.delete(key));
        this.inFlight.set(key, next);
        return next;
    }

    delete(key: string): boolean {
        const entry = this.entries.get(key);
        if (!entry) return false;
        this.entries.delete(key);
        this.bytes -= entry.bytes;
        return true;
    }

    clear(): void {
        this.entries.clear();
        this.bytes = 0;
        this.inFlight.clear();
    }

    stats(): RenderCacheStats {
        return {
            entries: this.entries.size,
            bytes: this.bytes,
            hits: this.hits,
            misses: this.misses,
            evictions: this.evictions
        };
    }

    private evict(now: number): void {
        for (const [key, entry] of this.entries) {
            if (now - entry.createdAt > this.options.ttlMs) this.delete(key);
        }
        while (
            this.entries.size > this.options.maxEntries
            || this.bytes > this.options.maxBytes
        ) {
            const oldestKey = this.entries.keys().next().value as string | undefined;
            if (!oldestKey) break;
            if (this.delete(oldestKey)) this.evictions++;
        }
    }
}

export function hashRenderState(value: unknown): string {
    return createHash("sha256").update(JSON.stringify(value)).digest("hex").slice(0, 32);
}
