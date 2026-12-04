import https from "node:https";
import type { OutgoingHttpHeaders } from "node:http";

export type HttpsTextOptions = {
    headers?: OutgoingHttpHeaders;
    timeoutMs?: number;
    maxBytes?: number;
    maxRedirects?: number;
};

export function getHttpsText(
    input: URL,
    options: HttpsTextOptions = {},
    redirects = 0
): Promise<string> {
    if (input.protocol !== "https:") return Promise.reject(new Error("Only HTTPS requests are allowed."));
    const timeoutMs = options.timeoutMs ?? 15_000;
    const maxBytes = options.maxBytes ?? 2 * 1024 * 1024;
    const maxRedirects = options.maxRedirects ?? 5;

    return new Promise((resolve, reject) => {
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
                void getHttpsText(nextUrl, options, redirects + 1).then(resolve, reject);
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
}
