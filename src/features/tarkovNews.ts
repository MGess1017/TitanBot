import { EmbedBuilder } from "discord.js";
import { queueJsonWrite, readJsonSnapshot } from "../runtime/jsonPersistence";

export type TarkovNewsKind = "news" | "patch" | "nikita";
export type TarkovNewsItem = {
    id: string;
    kind: TarkovNewsKind;
    title: string;
    url: string;
    summary: string;
    publishedAt: number | null;
    creator?: string;
    imageUrl?: string;
    avatarUrl?: string;
};
export type TarkovNewsCursor = { id: string; publishedAt: number | null };
export type TarkovNewsCursorStoreApi = {
    get(stream: string): TarkovNewsCursor | null;
    markSeen(stream: string, item: TarkovNewsItem): void;
};

const EMBED_COLORS = [
    0xe75a42, 0xf0a443, 0x41b6a4, 0x4b8fd8, 0x9771c8,
    0xd85b87, 0x65a85e, 0x3f9fbd, 0xc07b45, 0x727bc7
];
const MAX_ITEMS_PER_POLL = 5;

function isRecord(value: unknown): value is Record<string, unknown> {
    return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function decodeHtml(value: string): string {
    return value
        .replace(/<!--[\s\S]*?-->/g, " ")
        .replace(/&#x([0-9a-f]+);/gi, (_, code: string) => String.fromCodePoint(parseInt(code, 16)))
        .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(parseInt(code, 10)))
        .replace(/&nbsp;/gi, " ")
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, "\"")
        .replace(/&#39;|&apos;/g, "'");
}

function plainText(value: string): string {
    return decodeHtml(value.replace(/<[^>]*>/g, " "))
        .replace(/\s+/g, " ")
        .trim();
}

function getSafeHttpsUrl(value: unknown): string | undefined {
    if (typeof value !== "string") return undefined;
    try {
        const url = new URL(value);
        return url.protocol === "https:" ? url.toString() : undefined;
    } catch {
        return undefined;
    }
}

export function parseTarkovArticleImage(html: string, baseUrl: string): string | undefined {
    const candidates = ["og:image:secure_url", "og:image", "twitter:image:src", "twitter:image"];
    const metaTags = [...html.matchAll(/<meta\b[^>]*>/gi)].map(([tag]) => tag);
    for (const property of candidates) {
        for (const tag of metaTags) {
            const name = tag.match(/\b(?:property|name)\s*=\s*(["'])(.*?)\1/i)?.[2] || "";
            if (name.toLowerCase() !== property) continue;
            const content = tag.match(/\bcontent\s*=\s*(["'])(.*?)\1/i)?.[2] || "";
            if (!content) continue;
            try {
                return getSafeHttpsUrl(new URL(decodeHtml(content), baseUrl).toString());
            } catch {
                return undefined;
            }
        }
    }
    return undefined;
}

export function parseTarkovWikiNews(html: string): TarkovNewsItem[] {
    return [...html.matchAll(/<li\b[^>]*\bid="n-(\d+)"[^>]*>([\s\S]*?)<\/li\s*>/gi)]
        .map(([, articleId, articleHtml]): TarkovNewsItem | null => {
            const heading = articleHtml.match(/<h3\b[^>]*>[\s\S]*?<a\b[^>]*href=(["'])(.*?)\1[^>]*>([\s\S]*?)<\/a>/i);
            if (!heading) return null;
            const url = getSafeHttpsUrl(decodeHtml(heading[2]));
            const title = plainText(heading[3]);
            if (!url || !title) return null;

            const metadata = articleHtml.match(/<div\b[^>]*class="[^"]*mb-1\.5[^"]*"[^>]*>([\s\S]*?)<\/div>/i)?.[1] || "";
            const metadataText = plainText(metadata);
            const patch = /\bpatch\b/i.test(metadataText) || /\bpatch(?:es)?\s+[\d.]+/i.test(title);
            const publishedDate = articleHtml.match(/<time\b[^>]*\bdateTime="([^"]+)"/i)?.[1] || "";
            const publishedAt = publishedDate ? Date.parse(publishedDate) : NaN;
            const summaryHtml = articleHtml.match(/<\/h3>[\s\S]*?<p\b[^>]*>([\s\S]*?)<\/p>/i)?.[1] || "";

            return {
                id: `wiki-${articleId}`,
                kind: patch ? "patch" : "news",
                title,
                url,
                summary: plainText(summaryHtml),
                publishedAt: Number.isFinite(publishedAt) ? publishedAt : null,
                creator: metadataText.includes("Battlestate Games") ? "Battlestate Games" : undefined
            };
        })
        .filter((item): item is TarkovNewsItem => item !== null);
}

export function parseNikitaTweets(payload: unknown): TarkovNewsItem[] {
    if (!isRecord(payload) || !Array.isArray(payload.data)) return [];
    const mediaByKey = new Map<string, Record<string, unknown>>();
    let avatarUrl: string | undefined;
    if (isRecord(payload.includes) && Array.isArray(payload.includes.media)) {
        for (const media of payload.includes.media) {
            if (isRecord(media) && typeof media.media_key === "string") mediaByKey.set(media.media_key, media);
        }
    }
    if (isRecord(payload.includes) && Array.isArray(payload.includes.users)) {
        const user = payload.includes.users.find(isRecord);
        avatarUrl = getSafeHttpsUrl(user?.profile_image_url);
    }

    return payload.data.flatMap((post): TarkovNewsItem[] => {
        if (!isRecord(post) || typeof post.id !== "string" || typeof post.text !== "string") return [];
        const createdAt = typeof post.created_at === "string" ? Date.parse(post.created_at) : NaN;
        const attachments = isRecord(post.attachments) && Array.isArray(post.attachments.media_keys)
            ? post.attachments.media_keys
            : [];
        const media = attachments
            .map(key => typeof key === "string" ? mediaByKey.get(key) : undefined)
            .find((entry): entry is Record<string, unknown> => Boolean(entry));
        const imageUrl = getSafeHttpsUrl(media?.url || media?.preview_image_url);
        return [{
            id: `x-${post.id}`,
            kind: "nikita",
            title: "Nikita Buyanov",
            url: `https://x.com/nikgeneburn/status/${encodeURIComponent(post.id)}`,
            summary: post.text,
            publishedAt: Number.isFinite(createdAt) ? createdAt : null,
            creator: "@nikgeneburn",
            imageUrl,
            avatarUrl
        }];
    });
}

function parseCursorMap(value: unknown): Record<string, TarkovNewsCursor> | null {
    if (!isRecord(value)) return null;
    const cursors = isRecord(value.cursors) ? value.cursors : {};
    const valid: Record<string, TarkovNewsCursor> = {};
    for (const [stream, raw] of Object.entries(cursors)) {
        if (!isRecord(raw) || typeof raw.id !== "string" || !raw.id) continue;
        valid[stream] = {
            id: raw.id,
            publishedAt: typeof raw.publishedAt === "number" && Number.isFinite(raw.publishedAt)
                ? raw.publishedAt
                : null
        };
    }
    return valid;
}

export class TarkovNewsCursorStore implements TarkovNewsCursorStoreApi {
    private cursors: Record<string, TarkovNewsCursor>;

    constructor(private readonly filePath: string) {
        try {
            this.cursors = readJsonSnapshot(filePath, parseCursorMap, {});
        } catch (error) {
            console.error("[tarkovNews] Could not load saved feed cursors:", error);
            this.cursors = {};
        }
    }

    get(stream: string): TarkovNewsCursor | null {
        return this.cursors[stream] || null;
    }

    markSeen(stream: string, item: TarkovNewsItem): void {
        this.cursors[stream] = { id: item.id, publishedAt: item.publishedAt };
        queueJsonWrite(this.filePath, { cursors: this.cursors });
    }
}

export function getUnseenTarkovItems(
    items: TarkovNewsItem[],
    cursor: TarkovNewsCursor | null
): TarkovNewsItem[] {
    if (!cursor || items.length === 0) return [];
    const cursorIndex = items.findIndex(item => item.id === cursor.id);
    if (cursorIndex >= 0) return items.slice(0, cursorIndex).reverse();
    if (cursor.publishedAt === null) return [];
    const lastPublishedAt = cursor.publishedAt;
    return items
        .filter(item => item.publishedAt !== null && item.publishedAt > lastPublishedAt)
        .reverse();
}

export async function publishTarkovStream(
    stream: string,
    items: TarkovNewsItem[],
    store: TarkovNewsCursorStoreApi,
    publish: (item: TarkovNewsItem) => Promise<void>
): Promise<void> {
    if (items.length === 0) return;
    const cursor = store.get(stream);
    const unseen = cursor ? getUnseenTarkovItems(items, cursor) : items.slice(0, 1);
    for (const item of unseen.slice(-MAX_ITEMS_PER_POLL)) {
        await publish(item);
        store.markSeen(stream, item);
    }
}

export function buildTarkovNewsEmbed(item: TarkovNewsItem, random: () => number = Math.random): EmbedBuilder {
    const patch = item.kind === "patch";
    const nikita = item.kind === "nikita";
    const embed = new EmbedBuilder()
        .setColor(EMBED_COLORS[Math.floor(random() * EMBED_COLORS.length)])
        .setAuthor({
            name: nikita ? "NIKITA // DIRECT SIGNAL" : patch ? "TARKOV // PATCH BAY" : "TARKOV // FIELD INTEL",
            ...(nikita
                ? (item.avatarUrl ? { iconURL: item.avatarUrl } : {})
                : { iconURL: "https://tarkovwiki.com/opengraph-image.png" }),
            ...(nikita ? { url: "https://x.com/nikgeneburn" } : { url: "https://tarkovwiki.com/news" })
        })
        .setTitle(nikita ? "🗣️ NIKITA UPDATE" : `${patch ? "🛠️" : "📡"} ${item.title}`.slice(0, 256))
        .setURL(item.url)
        .setDescription(item.summary.slice(0, 3800))
        .addFields({
            name: nikita ? "SOURCE" : patch ? "PATCH CLASSIFICATION" : "INTEL SOURCE",
            value: [
                item.creator ? `**${item.creator}**` : "",
                patch ? "Official patch announcement" : "",
                nikita ? "Direct post from X" : "Official notice via TarkovWiki"
            ].filter(Boolean).join(" • "),
            inline: false
        })
        .setFooter({
            text: nikita ? "FIELD COMMS // NIKITA BUYANOV" : patch ? "PATCH BAY // VERIFIED BATTLESTATE INTEL" : "TARKOV INTEL // BATTLESTATE GAMES"
        });
    if (item.publishedAt !== null) {
        embed.addFields({ name: "TIMESTAMP", value: `<t:${Math.floor(item.publishedAt / 1000)}:R>`, inline: true });
        embed.setTimestamp(new Date(item.publishedAt));
    }
    const imageUrl = getSafeHttpsUrl(item.imageUrl);
    if (imageUrl) embed.setImage(imageUrl);
    return embed;
}

export function buildTarkovChannelIntro(kind: TarkovNewsKind): string {
    switch (kind) {
        case "news": return "╭─ 📡 **TARKOV // FIELD INTEL** ─╮\n╰─ Official transmissions from the Norvinsk region ─╯";
        case "patch": return "╭─ 🛠️ **TARKOV // PATCH BAY** ─╮\n╰─ Verified changes. Read the full operational brief below. ─╯";
        case "nikita": return "╭─ 🗣️ **DIRECT SIGNAL // NIKITA** ─╮\n╰─ Unfiltered updates from the studio director ─╯";
    }
}
