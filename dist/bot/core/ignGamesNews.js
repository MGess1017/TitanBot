"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.startIgnGamesNews = startIgnGamesNews;
exports.stopIgnGamesNews = stopIgnGamesNews;
const client_1 = require("./client");
const config_1 = require("./config");
const https_1 = require("./https");
const ignGamesFeed_1 = require("../../features/ignGamesFeed");
const metrics_1 = require("./metrics");
const cursorStore = new ignGamesFeed_1.IgnGamesFeedCursorStore(config_1.IGN_GAMES_NEWS_CURSOR_FILE);
let pollTimer = null;
let polling = false;
function getFeedXml() {
    return (0, https_1.getHttpsText)(new URL(ignGamesFeed_1.IGN_GAMES_FEED_URL), {
        headers: {
            "User-Agent": "TitanBot-IGN-Games-News/1.0",
            Accept: "application/rss+xml, application/xml, text/xml"
        },
        dependency: "ign-games-feed",
        rateLimitMs: 1000,
        maxRetries: 3
    });
}
async function pollIgnGamesNews() {
    if (polling || !config_1.IGN_GAMES_NEWS_CHANNEL_ID)
        return;
    polling = true;
    try {
        const channel = await client_1.client.channels.fetch(config_1.IGN_GAMES_NEWS_CHANNEL_ID);
        if (!channel || !channel.isTextBased() || !("send" in channel)) {
            throw new Error(`IGN news channel ${config_1.IGN_GAMES_NEWS_CHANNEL_ID} is missing or not text-based.`);
        }
        const xml = await getFeedXml();
        const items = (0, ignGamesFeed_1.parseIgnGamesFeed)(xml);
        await (0, ignGamesFeed_1.publishNewIgnItems)(items, cursorStore, async (item) => {
            if (!item.imageUrl) {
                const articleHtml = await (0, https_1.getHttpsText)(new URL(item.link), {
                    headers: { "User-Agent": "TitanBot-IGN-Games-News/1.0", Accept: "text/html" },
                    maxBytes: 1024 * 1024,
                    dependency: "ign-article-art",
                    rateLimitMs: 500,
                    maxRetries: 2
                }).catch(error => {
                    console.warn(`[ignGamesNews] Could not load article artwork for ${item.link}:`, error);
                    return "";
                });
                if (articleHtml)
                    item.imageUrl = (0, ignGamesFeed_1.parseArticleImageUrl)(articleHtml, item.link);
            }
            await channel.send({
                content: (0, ignGamesFeed_1.buildIgnGamesNewsContent)(),
                embeds: [(0, ignGamesFeed_1.buildIgnGamesNewsEmbed)(item)],
                allowedMentions: { parse: [] }
            });
        });
    }
    finally {
        polling = false;
    }
}
function startIgnGamesNews() {
    if (pollTimer)
        return;
    (0, metrics_1.runAsyncWithBoundary)("ignGamesNewsInitialPoll", pollIgnGamesNews);
    pollTimer = setInterval(() => {
        (0, metrics_1.runAsyncWithBoundary)("ignGamesNewsPoll", pollIgnGamesNews);
    }, ignGamesFeed_1.IGN_GAMES_FEED_POLL_INTERVAL_MS);
    pollTimer.unref();
}
function stopIgnGamesNews() {
    if (!pollTimer)
        return;
    clearInterval(pollTimer);
    pollTimer = null;
}
