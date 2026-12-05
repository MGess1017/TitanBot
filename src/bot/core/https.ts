import https from "node:https";
import type { OutgoingHttpHeaders } from "node:http";
import { recordExternalRequest } from "./metrics";

export type HttpsTextOptions = {
    headers?: OutgoingHttpHeaders;
    timeoutMs?: number;
    maxBytes?: number;
    maxRedirects?: number;
    maxRetries?: number;
    rateLimitMs?: number;
    dependency?: string;
};

const lastRequestAt = new Map<string, number>();
const hostQueues = new Map<string, Promise<void>>();

function delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms).unref());
}

async function waitForHost(url: URL, minimumDelayMs: number): Promise<void> {
    const previous = hostQueues.get(url.host) || Promise.resolve();
    const current = previous.then(async () => {
        const elapsed = Date.now() - (lastRequestAt.get(url.host) || 0);
        if (elapsed < minimumDelayMs) await delay(minimumDelayMs - elapsed);
        lastRequestAt.set(url.host, Date.now());
    });
    hostQueues.set(url.host, current.catch(() => undefined));
    await current;
}

export function getHttpsText(
    input: URL,
    options: HttpsTextOptions = {},
    redirects = 0
): Promise<string> {
    return getHttpsTextWithAttempts(input, options, redirects, 0);
}

async function getHttpsTextWithAttempts(
    input: URL,
    options: HttpsTextOptions,
    redirects: number,
    attempt: number
): Promise<string> {
    if (input.protocol !== "https:") return Promise.reject(new Error("Only HTTPS requests are allowed."));
    const timeoutMs = options.timeoutMs ?? 15_000;
    const maxBytes = options.maxBytes ?? 2 * 1024 * 1024;
    const maxRedirects = options.maxRedirects ?? 5;
    const maxRetries = options.maxRetries ?? 2;
    const dependency = options.dependency || input.host;
    await waitForHost(input, options.rateLimitMs ?? 250);
    const startedAt = Date.now();

    try {
        const result = await new Promise<string>((resolve, reject) => {
        const request = https.get(input, {
            headers: options.headers,
            timeout: timeoutMs
        }, response => {
            const status = response.statusCode || 0;
            if (status >= 300 && status < 400 && response.headers.location) {
                response.resume();
                if (redirects >= maxRedirects) {
                    reject(new Error("HTTPS request exceeded the redirect limit."));
                    return;
                }
                let nextUrl: URL;
                try {
                    nextUrl = new URL(response.headers.location, input);
                } catch (error) {
                    reject(error);
                    return;
                }
                const hasAuthorization = Object.keys(options.headers || {})
                    .some(name => name.toLowerCase() === "authorization");
                if (hasAuthorization && nextUrl.host !== input.host) {
                    reject(new Error("Authenticated HTTPS requests cannot redirect to a different host."));
                    return;
                }
                void getHttpsTextWithAttempts(nextUrl, options, redirects + 1, attempt).then(resolve, reject);
                return;
            }
            if (status !== 200) {
                response.resume();
                reject(new Error(`HTTPS request returned HTTP ${status}.`));
                return;
            }

            const chunks: Buffer[] = [];
            let size = 0;
            response.on("data", (chunk: Buffer | string) => {
                const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
                size += buffer.length;
                if (size > maxBytes) {
                    request.destroy(new Error(`HTTPS response exceeded the ${maxBytes}-byte limit.`));
                    return;
                }
                chunks.push(buffer);
            });
            response.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
            response.on("error", reject);
        });
        request.on("timeout", () => request.destroy(new Error(`HTTPS request timed out after ${timeoutMs}ms.`)));
        request.on("error", reject);
        });
        recordExternalRequest(dependency, true, Date.now() - startedAt, attempt, false);
        return result;
    } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        const nonRetryableHttpStatus = /HTTP (400|401|403|404|405|410|422)\b/.exec(message);
        const retryable = attempt < maxRetries && !nonRetryableHttpStatus && !(
            /size limit|different host|Only HTTPS|redirect limit/.test(message)
        );
        recordExternalRequest(dependency, false, Date.now() - startedAt, attempt, retryable, error);
        if (!retryable) throw error;
        await delay(Math.min(30_000, 500 * 2 ** attempt) + Math.floor(Math.random() * 250));
        return getHttpsTextWithAttempts(input, options, redirects, attempt + 1);
    }
}
