import { client } from "./client";
import { IGN_GAMES_NEWS_CHANNEL_ID, IGN_GAMES_NEWS_CURSOR_FILE } from "./config";
import { getHttpsText } from "./https";
import {
    buildIgnGamesNewsContent, buildIgnGamesNewsEmbed, IGN_GAMES_FEED_POLL_INTERVAL_MS, IGN_GAMES_FEED_URL,
    parseArticleImageUrl,
    IgnGamesFeedCursorStore, parseIgnGamesFeed, publishNewIgnItems
} from "../../features/ignGamesFeed";
import { runAsyncWithBoundary } from "./metrics";

const cursorStore = new IgnGamesFeedCursorStore(IGN_GAMES_NEWS_CURSOR_FILE);
let pollTimer: NodeJS.Timeout | null = null;
let polling = false;

function getFeedXml(): Promise<string> {
    return getHttpsText(new URL(IGN_GAMES_FEED_URL), {
        headers: {
            "User-Agent": "TitanBot-IGN-Games-News/1.0",
            Accept: "application/rss+xml, application/xml, text/xml"
        },
        dependency: "ign-games-feed",
        rateLimitMs: 1_000,
        maxRetries: 3
    });
}

async function pollIgnGamesNews(): Promise<void> {
    if (polling || !IGN_GAMES_NEWS_CHANNEL_ID) return;
    polling = true;
    try {
        const channel = await client.channels.fetch(IGN_GAMES_NEWS_CHANNEL_ID);
        if (!channel || !channel.isTextBased() || !("send" in channel)) {
            throw new Error(`IGN news channel ${IGN_GAMES_NEWS_CHANNEL_ID} is missing or not text-based.`);
        }
        const xml = await getFeedXml();
        const items = parseIgnGamesFeed(xml);
        await publishNewIgnItems(items, cursorStore, async item => {
            if (!item.imageUrl) {
                const articleHtml = await getHttpsText(new URL(item.link), {
                    headers: { "User-Agent": "TitanBot-IGN-Games-News/1.0", Accept: "text/html" },
                    maxBytes: 1024 * 1024,
                    dependency: "ign-article-art",
                    rateLimitMs: 500,
                    maxRetries: 2
                }).catch(error => {
                    console.warn(`[ignGamesNews] Could not load article artwork for ${item.link}:`, error);
                    return "";
                });
                if (articleHtml) item.imageUrl = parseArticleImageUrl(articleHtml, item.link);
            }
            await channel.send({
                content: buildIgnGamesNewsContent(),
                embeds: [buildIgnGamesNewsEmbed(item)],
                allowedMentions: { parse: [] }
            });
        });
    } finally {
        polling = false;
    }
}

export function startIgnGamesNews(): void {
    if (pollTimer) return;
    runAsyncWithBoundary("ignGamesNewsInitialPoll", pollIgnGamesNews);
    pollTimer = setInterval(() => {
        runAsyncWithBoundary("ignGamesNewsPoll", pollIgnGamesNews);
    }, IGN_GAMES_FEED_POLL_INTERVAL_MS);
    pollTimer.unref();
}

export function stopIgnGamesNews(): void {
    if (!pollTimer) return;
    clearInterval(pollTimer);
    pollTimer = null;
}
