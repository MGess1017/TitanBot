"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ensureTarkovNewsChannels = ensureTarkovNewsChannels;
exports.startTarkovNewsPollers = startTarkovNewsPollers;
exports.setupTarkovNews = setupTarkovNews;
exports.stopTarkovNewsPollers = stopTarkovNewsPollers;
const discord_js_1 = require("discord.js");
const config_1 = require("./config");
const https_1 = require("./https");
const metrics_1 = require("./metrics");
const tarkovNews_1 = require("../../features/tarkovNews");
const TARKOV_NEWS_URL = "https://tarkovwiki.com/news";
const NIKITA_USERNAME = "nikgeneburn";
const POLL_INTERVAL_MS = 10 * 60 * 1000;
const REQUEST_HEADERS = { "User-Agent": "TitanBot-Tarkov-News/1.0", Accept: "text/html, application/json" };
const cursorStore = new tarkovNews_1.TarkovNewsCursorStore(config_1.TARKOV_NEWS_CURSOR_FILE);
const guildPollers = new Map();
let nikitaUserId = null;
let warnedMissingXToken = false;
async function ensureTextChannel(guild, categoryId, name, topic) {
    const channel = guild.channels.cache.find(candidate => candidate.type === discord_js_1.ChannelType.GuildText && candidate.name === name);
    if (channel?.type === discord_js_1.ChannelType.GuildText) {
        if (channel.parentId !== categoryId) {
            await channel.setParent(categoryId, { lockPermissions: false, reason: "Organize Tarkov news feeds under the configured category." });
        }
        if (channel.topic !== topic)
            await channel.setTopic(topic, "Update Tarkov news feed description.");
        return channel;
    }
    const created = await guild.channels.create({
        name,
        type: discord_js_1.ChannelType.GuildText,
        parent: categoryId,
        topic,
        reason: "Create an organized Tarkov news feed channel."
    });
    if (created.type !== discord_js_1.ChannelType.GuildText) {
        throw new Error(`Discord created ${name} with an unexpected channel type.`);
    }
    return created;
}
async function ensureTarkovNewsChannels(guild) {
    const category = await guild.channels.fetch(config_1.TARKOV_NEWS_CATEGORY_ID).catch(error => {
        console.error(`[tarkovNews] Could not fetch category ${config_1.TARKOV_NEWS_CATEGORY_ID} in guild ${guild.id}:`, error);
        return null;
    });
    if (!category || category.type !== discord_js_1.ChannelType.GuildCategory) {
        console.error(`[tarkovNews] Category ${config_1.TARKOV_NEWS_CATEGORY_ID} is missing or is not a category in guild ${guild.id}.`);
        return null;
    }
    const botMember = guild.members.me || await guild.members.fetchMe().catch(error => {
        console.error(`[tarkovNews] Could not verify channel permissions in guild ${guild.id}:`, error);
        return null;
    });
    if (!botMember?.permissionsIn(category).has(discord_js_1.PermissionFlagsBits.ManageChannels)) {
        console.error(`[tarkovNews] The bot needs Manage Channels permission in category ${category.id}.`);
        return null;
    }
    await guild.channels.fetch();
    const news = await ensureTextChannel(guild, category.id, "tarkov-news", "Official Battlestate Games announcements from TarkovWiki.");
    const patch = await ensureTextChannel(guild, category.id, "tarkov-patches", "Verified Escape from Tarkov patch announcements and notes.");
    const nikita = await ensureTextChannel(guild, category.id, "nikita-updates", "Public posts from Nikita Buyanov (@nikgeneburn) on X.");
    return { news, patch, nikita };
}
function getStreamId(guildId, kind) {
    return `${guildId}:${kind}`;
}
async function pollWiki(guildId, channels) {
    const html = await (0, https_1.getHttpsText)(new URL(TARKOV_NEWS_URL), {
        headers: REQUEST_HEADERS, dependency: "tarkovwiki-news", rateLimitMs: 1000, maxRetries: 3
    });
    const items = (0, tarkovNews_1.parseTarkovWikiNews)(html);
    if (items.length === 0)
        throw new Error("TarkovWiki news page contained no parseable announcements.");
    for (const kind of ["news", "patch"]) {
        const channel = channels[kind];
        await (0, tarkovNews_1.publishTarkovStream)(getStreamId(guildId, kind), items.filter(item => item.kind === kind), cursorStore, async (item) => {
            if (!item.imageUrl) {
                const articleHtml = await (0, https_1.getHttpsText)(new URL(item.url), {
                    headers: REQUEST_HEADERS,
                    maxBytes: 1024 * 1024,
                    dependency: "steam-tarkov-article",
                    rateLimitMs: 500,
                    maxRetries: 2
                }).catch(error => {
                    console.warn(`[tarkovNews] Could not load article artwork for ${item.url}:`, error);
                    return "";
                });
                if (articleHtml)
                    item.imageUrl = (0, tarkovNews_1.parseTarkovArticleImage)(articleHtml, item.url);
            }
            await channel.send({
                content: (0, tarkovNews_1.buildTarkovChannelIntro)(kind),
                embeds: [(0, tarkovNews_1.buildTarkovNewsEmbed)(item)],
                allowedMentions: { parse: [] }
            });
        });
    }
}
async function resolveNikitaUserId() {
    if (nikitaUserId)
        return nikitaUserId;
    const url = new URL(`https://api.x.com/2/users/by/username/${NIKITA_USERNAME}`);
    url.searchParams.set("user.fields", "profile_image_url");
    const result = JSON.parse(await (0, https_1.getHttpsText)(url, {
        headers: { ...REQUEST_HEADERS, Authorization: `Bearer ${config_1.X_API_BEARER_TOKEN}` },
        dependency: "x-user-lookup", rateLimitMs: 1000, maxRetries: 2
    }));
    if (!result || typeof result !== "object" || !("data" in result)) {
        throw new Error("X did not return a user record for @nikgeneburn.");
    }
    const user = result.data;
    if (!user || typeof user.id !== "string")
        throw new Error("X user lookup did not include a valid user ID.");
    nikitaUserId = user.id;
    return user.id;
}
async function pollNikita(guildId, channel) {
    if (!config_1.X_API_BEARER_TOKEN) {
        if (!warnedMissingXToken) {
            warnedMissingXToken = true;
            console.warn("[tarkovNews] Set X_API_BEARER_TOKEN in .env to enable @nikgeneburn updates.");
        }
        return;
    }
    const userId = await resolveNikitaUserId();
    const url = new URL(`https://api.x.com/2/users/${encodeURIComponent(userId)}/tweets`);
    url.searchParams.set("max_results", "10");
    url.searchParams.set("exclude", "replies,retweets");
    url.searchParams.set("tweet.fields", "created_at,attachments");
    url.searchParams.set("expansions", "attachments.media_keys,author_id");
    url.searchParams.set("user.fields", "profile_image_url");
    url.searchParams.set("media.fields", "url,preview_image_url,type");
    const payload = JSON.parse(await (0, https_1.getHttpsText)(url, {
        headers: { ...REQUEST_HEADERS, Authorization: `Bearer ${config_1.X_API_BEARER_TOKEN}` },
        dependency: "x-nikita-timeline", rateLimitMs: 2000, maxRetries: 2
    }));
    const items = (0, tarkovNews_1.parseNikitaTweets)(payload);
    await (0, tarkovNews_1.publishTarkovStream)(getStreamId(guildId, "nikita"), items, cursorStore, async (item) => {
        await channel.send({
            content: (0, tarkovNews_1.buildTarkovChannelIntro)("nikita"),
            embeds: [(0, tarkovNews_1.buildTarkovNewsEmbed)(item)],
            allowedMentions: { parse: [] }
        });
    });
}
function startTarkovNewsPollers(guildId, channels) {
    if (guildPollers.has(guildId))
        return;
    const pollWikiFeed = () => (0, metrics_1.runAsyncWithBoundary)(`tarkovWikiNews:${guildId}`, () => pollWiki(guildId, channels));
    const pollNikitaFeed = () => (0, metrics_1.runAsyncWithBoundary)(`nikitaUpdates:${guildId}`, () => pollNikita(guildId, channels.nikita));
    pollWikiFeed();
    pollNikitaFeed();
    guildPollers.set(guildId, [
        setInterval(pollWikiFeed, POLL_INTERVAL_MS).unref(),
        setInterval(pollNikitaFeed, POLL_INTERVAL_MS).unref()
    ]);
}
async function setupTarkovNews(guild) {
    const channels = await ensureTarkovNewsChannels(guild);
    if (channels)
        startTarkovNewsPollers(guild.id, channels);
}
function stopTarkovNewsPollers() {
    for (const timers of guildPollers.values()) {
        for (const timer of timers)
            clearInterval(timer);
    }
    guildPollers.clear();
}
