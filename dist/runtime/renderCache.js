"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RenderCache = void 0;
exports.hashRenderState = hashRenderState;
const node_crypto_1 = require("node:crypto");
class RenderCache {
    constructor(options) {
        this.options = options;
        this.entries = new Map();
        this.inFlight = new Map();
        this.bytes = 0;
        this.hits = 0;
        this.misses = 0;
        this.evictions = 0;
    }
    get(key, now = Date.now()) {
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
    set(key, value, bytes, now = Date.now()) {
        this.delete(key);
        const entry = {
            value,
            bytes: Math.max(0, Math.floor(bytes)),
            createdAt: now,
            touchedAt: now
        };
        this.entries.set(key, entry);
        this.bytes += entry.bytes;
        this.evict(now);
    }
    getOrSet(key, bytes, render, now = Date.now()) {
        const cached = this.get(key, now);
        if (cached !== undefined)
            return Promise.resolve(cached);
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
    delete(key) {
        const entry = this.entries.get(key);
        if (!entry)
            return false;
        this.entries.delete(key);
        this.bytes -= entry.bytes;
        return true;
    }
    clear() {
        this.entries.clear();
        this.bytes = 0;
        this.inFlight.clear();
    }
    stats() {
        return {
            entries: this.entries.size,
            bytes: this.bytes,
            hits: this.hits,
            misses: this.misses,
            evictions: this.evictions
        };
    }
    evict(now) {
        for (const [key, entry] of this.entries) {
            if (now - entry.createdAt > this.options.ttlMs)
                this.delete(key);
        }
        while (this.entries.size > this.options.maxEntries
            || this.bytes > this.options.maxBytes) {
            const oldestKey = this.entries.keys().next().value;
            if (!oldestKey)
                break;
            if (this.delete(oldestKey))
                this.evictions++;
        }
    }
}
exports.RenderCache = RenderCache;
function hashRenderState(value) {
    return (0, node_crypto_1.createHash)("sha256").update(JSON.stringify(value)).digest("hex").slice(0, 32);
}
