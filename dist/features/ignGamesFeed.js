"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.IgnGamesFeedCursorStore = exports.IGN_GAMES_FEED_POLL_INTERVAL_MS = exports.IGN_GAMES_FEED_URL = void 0;
exports.parseArticleImageUrl = parseArticleImageUrl;
exports.parseIgnGamesFeed = parseIgnGamesFeed;
exports.getUnseenIgnItems = getUnseenIgnItems;
exports.publishNewIgnItems = publishNewIgnItems;
exports.buildIgnGamesNewsEmbed = buildIgnGamesNewsEmbed;
exports.buildIgnGamesNewsContent = buildIgnGamesNewsContent;
const discord_js_1 = require("discord.js");
const jsonPersistence_1 = require("../runtime/jsonPersistence");
exports.IGN_GAMES_FEED_URL = "https://feeds.feedburner.com/ign/games-all";
exports.IGN_GAMES_FEED_POLL_INTERVAL_MS = 10 * 60 * 1000;
const MAX_ITEMS_PER_POLL = 5;
function decodeXml(value) {
    return value
        .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
        .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
        .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(parseInt(code, 10)))
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, "\"")
        .replace(/&apos;/g, "'");
}
function getTagValue(xml, tag) {
    const match = xml.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}\\s*>`, "i"));
    return match?.[1] ? decodeXml(match[1].trim()) : "";
}
function cleanDescription(value) {
    return value
        .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
        .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim();
}
function getAttributeValue(element, name) {
    const match = element.match(new RegExp(`\\b${name}\\s*=\\s*(["'])(.*?)\\1`, "i"));
    return match?.[2] ? decodeXml(match[2]) : "";
}
function getSafeImageUrl(value) {
    try {
        const url = new URL(value);
        return url.protocol === "https:" ? url.toString() : undefined;
    }
    catch {
        return undefined;
    }
}
function parseArticleImageUrl(html, baseUrl) {
    const metaTags = [...html.matchAll(/<meta\b[^>]*>/gi)].map(([tag]) => tag);
    const candidates = ["og:image:secure_url", "og:image", "twitter:image:src", "twitter:image"];
    for (const property of candidates) {
        for (const tag of metaTags) {
            const name = getAttributeValue(tag, "property") || getAttributeValue(tag, "name");
            if (name.toLowerCase() !== property)
                continue;
            const raw = getAttributeValue(tag, "content");
            if (!raw)
                continue;
            try {
                const resolved = new URL(decodeXml(raw), baseUrl);
                return getSafeImageUrl(resolved.toString());
            }
            catch {
                return undefined;
            }
        }
    }
    const imageTag = html.match(/<img\b[^>]*>/i)?.[0] || "";
    const source = getAttributeValue(imageTag, "src") || getAttributeValue(imageTag, "data-src");
    if (!source)
        return undefined;
    try {
        return getSafeImageUrl(new URL(decodeXml(source), baseUrl).toString());
    }
    catch {
        return undefined;
    }
}
function parseIgnGamesFeed(xml) {
    return [...xml.matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item\s*>/gi)]
        .map(([, itemXml]) => {
        const title = getTagValue(itemXml, "title");
        const link = getTagValue(itemXml, "link");
        const guid = getTagValue(itemXml, "guid");
        const rawDate = getTagValue(itemXml, "pubDate");
        const publishedAt = rawDate ? Date.parse(rawDate) : NaN;
        if (!title || !link || !/^https?:\/\//i.test(link))
            return null;
        const mediaContent = itemXml.match(/<media:content\b[^>]*\/?>/i)?.[0] || "";
        const mediaThumbnail = getTagValue(itemXml, "media:thumbnail");
        const encodedContent = getTagValue(itemXml, "content:encoded");
        const contentImage = encodedContent.match(/<img\b[^>]*\bsrc\s*=\s*(["'])(.*?)\1/i)?.[2] || "";
        const imageUrl = getSafeImageUrl(getAttributeValue(mediaContent, "url") || mediaThumbnail || contentImage);
        return {
            id: guid || link,
            title,
            link,
            description: cleanDescription(getTagValue(itemXml, "description")),
            publishedAt: Number.isFinite(publishedAt) ? publishedAt : null,
            creator: getTagValue(itemXml, "dc:creator") || undefined,
            imageUrl
        };
    })
        .filter((item) => item !== null);
}
class IgnGamesFeedCursorStore {
    constructor(filePath) {
        this.filePath = filePath;
        try {
            this.cursor = (0, jsonPersistence_1.readJsonSnapshot)(filePath, parseCursor, null);
        }
        catch (error) {
            console.error("[ignGamesNews] Could not load the saved feed cursor:", error);
            this.cursor = null;
        }
    }
    get() {
        return this.cursor;
    }
    markSeen(item) {
        this.cursor = { id: item.id, publishedAt: item.publishedAt };
        (0, jsonPersistence_1.queueJsonWrite)(this.filePath, this.cursor);
    }
}
exports.IgnGamesFeedCursorStore = IgnGamesFeedCursorStore;
function parseCursor(value) {
    if (!value || typeof value !== "object")
        return null;
    const cursor = value;
    if (typeof cursor.id !== "string" || !cursor.id)
        return null;
    return {
        id: cursor.id,
        publishedAt: typeof cursor.publishedAt === "number" && Number.isFinite(cursor.publishedAt)
            ? cursor.publishedAt
            : null
    };
}
function getUnseenIgnItems(items, cursor) {
    if (!cursor || items.length === 0)
        return [];
    const cursorIndex = items.findIndex(item => item.id === cursor.id);
    if (cursorIndex >= 0)
        return items.slice(0, cursorIndex).reverse();
    if (cursor.publishedAt === null)
        return [];
    const lastPublishedAt = cursor.publishedAt;
    return items
        .filter(item => item.publishedAt !== null && item.publishedAt > lastPublishedAt)
        .reverse();
}
async function publishNewIgnItems(items, cursorStore, publish) {
    if (items.length === 0)
        throw new Error("The IGN Games RSS feed contained no usable articles.");
    const cursor = cursorStore.get();
    if (!cursor) {
        cursorStore.markSeen(items[0]);
        console.info("[ignGamesNews] Initialized feed cursor without posting the existing feed backlog.");
        return;
    }
    const unseen = getUnseenIgnItems(items, cursor);
    const selected = unseen.slice(-MAX_ITEMS_PER_POLL);
    for (const item of selected) {
        await publish(item);
        cursorStore.markSeen(item);
    }
    if (unseen.length > selected.length) {
        console.warn(`[ignGamesNews] Limited this poll to the latest ${MAX_ITEMS_PER_POLL} articles.`);
    }
}
function buildIgnGamesNewsEmbed(item) {
    const embed = new discord_js_1.EmbedBuilder()
        .setColor(0xe83d2f)
        .setAuthor({
        name: "IGN • FIELD REPORT",
        iconURL: "https://s3.amazonaws.com/o.assets.images.ign.com/kraken/IGN-Logo-RSS.png",
        url: "https://www.ign.com/articles"
    })
        .setTitle(`🕹️ ${item.title}`.slice(0, 256))
        .setURL(item.link)
        .setFooter({ text: "TITANBOT // DROP ZONE • A signal from IGN" });
    if (item.description)
        embed.setDescription(`**THE HEADLINE**\n${item.description.slice(0, 850)}`);
    if (item.creator || item.publishedAt !== null) {
        embed.addFields({
            name: "TRANSMISSION DATA",
            value: [
                item.creator ? `**By:** ${item.creator.slice(0, 150)}` : "",
                item.publishedAt !== null ? `**Dropped:** <t:${Math.floor(item.publishedAt / 1000)}:R>` : ""
            ].filter(Boolean).join("  •  "),
            inline: false
        });
    }
    if (item.publishedAt !== null)
        embed.setTimestamp(new Date(item.publishedAt));
    if (item.imageUrl)
        embed.setImage(item.imageUrl);
    return embed;
}
function buildIgnGamesNewsContent() {
    return "╭─ 📡 **IGN // DROP ZONE** ─╮\n╰─ *Fresh intel from the gaming front* ─╯";
}
