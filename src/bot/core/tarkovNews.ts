import { ChannelType, Guild, PermissionFlagsBits, TextChannel } from "discord.js";
import {
    TARKOV_NEWS_CATEGORY_ID, TARKOV_NEWS_CURSOR_FILE, X_API_BEARER_TOKEN
} from "./config";
import { getHttpsText } from "./https";
import { runAsyncWithBoundary } from "./metrics";
import {
    buildTarkovChannelIntro, buildTarkovNewsEmbed, parseNikitaTweets, parseTarkovArticleImage, parseTarkovWikiNews,
    publishTarkovStream, TarkovNewsCursorStore, TarkovNewsKind
} from "../../features/tarkovNews";

const TARKOV_NEWS_URL = "https://tarkovwiki.com/news";
const NIKITA_USERNAME = "nikgeneburn";
const POLL_INTERVAL_MS = 10 * 60 * 1000;
const REQUEST_HEADERS = { "User-Agent": "TitanBot-Tarkov-News/1.0", Accept: "text/html, application/json" };
const cursorStore = new TarkovNewsCursorStore(TARKOV_NEWS_CURSOR_FILE);
const guildPollers = new Map<string, NodeJS.Timeout[]>();
let nikitaUserId: string | null = null;
let warnedMissingXToken = false;

export type TarkovNewsChannels = Record<TarkovNewsKind, TextChannel>;

async function ensureTextChannel(
    guild: Guild,
    categoryId: string,
    name: string,
    topic: string
): Promise<TextChannel> {
    const channel = guild.channels.cache.find(candidate =>
        candidate.type === ChannelType.GuildText && candidate.name === name
    );
    if (channel?.type === ChannelType.GuildText) {
        if (channel.parentId !== categoryId) {
            await channel.setParent(categoryId, { lockPermissions: false, reason: "Organize Tarkov news feeds under the configured category." });
        }
        if (channel.topic !== topic) await channel.setTopic(topic, "Update Tarkov news feed description.");
        return channel;
    }

    const created = await guild.channels.create({
        name,
        type: ChannelType.GuildText,
        parent: categoryId,
        topic,
        reason: "Create an organized Tarkov news feed channel."
    });
    if (created.type !== ChannelType.GuildText) {
        throw new Error(`Discord created ${name} with an unexpected channel type.`);
    }
    return created;
}

export async function ensureTarkovNewsChannels(guild: Guild): Promise<TarkovNewsChannels | null> {
    const category = await guild.channels.fetch(TARKOV_NEWS_CATEGORY_ID).catch(error => {
        console.error(`[tarkovNews] Could not fetch category ${TARKOV_NEWS_CATEGORY_ID} in guild ${guild.id}:`, error);
        return null;
    });
    if (!category || category.type !== ChannelType.GuildCategory) {
        console.error(`[tarkovNews] Category ${TARKOV_NEWS_CATEGORY_ID} is missing or is not a category in guild ${guild.id}.`);
        return null;
    }
    const botMember = guild.members.me || await guild.members.fetchMe().catch(error => {
        console.error(`[tarkovNews] Could not verify channel permissions in guild ${guild.id}:`, error);
        return null;
    });
    if (!botMember?.permissionsIn(category).has(PermissionFlagsBits.ManageChannels)) {
        console.error(`[tarkovNews] The bot needs Manage Channels permission in category ${category.id}.`);
        return null;
    }

    await guild.channels.fetch();
    const news = await ensureTextChannel(guild, category.id, "tarkov-news", "Official Battlestate Games announcements from TarkovWiki.");
    const patch = await ensureTextChannel(guild, category.id, "tarkov-patches", "Verified Escape from Tarkov patch announcements and notes.");
    const nikita = await ensureTextChannel(guild, category.id, "nikita-updates", "Public posts from Nikita Buyanov (@nikgeneburn) on X.");
    return { news, patch, nikita };
}

function getStreamId(guildId: string, kind: TarkovNewsKind): string {
    return `${guildId}:${kind}`;
}

async function pollWiki(guildId: string, channels: TarkovNewsChannels): Promise<void> {
    const html = await getHttpsText(new URL(TARKOV_NEWS_URL), {
        headers: REQUEST_HEADERS, dependency: "tarkovwiki-news", rateLimitMs: 1_000, maxRetries: 3
    });
    const items = parseTarkovWikiNews(html);
    if (items.length === 0) throw new Error("TarkovWiki news page contained no parseable announcements.");
    for (const kind of ["news", "patch"] as const) {
        const channel = channels[kind];
        await publishTarkovStream(
            getStreamId(guildId, kind),
            items.filter(item => item.kind === kind),
            cursorStore,
            async item => {
                if (!item.imageUrl) {
                    const articleHtml = await getHttpsText(new URL(item.url), {
                        headers: REQUEST_HEADERS,
                        maxBytes: 1024 * 1024,
                        dependency: "steam-tarkov-article",
                        rateLimitMs: 500,
                        maxRetries: 2
                    }).catch(error => {
                        console.warn(`[tarkovNews] Could not load article artwork for ${item.url}:`, error);
                        return "";
                    });
                    if (articleHtml) item.imageUrl = parseTarkovArticleImage(articleHtml, item.url);
                }
                await channel.send({
                    content: buildTarkovChannelIntro(kind),
                    embeds: [buildTarkovNewsEmbed(item)],
                    allowedMentions: { parse: [] }
                });
            }
        );
    }
}

async function resolveNikitaUserId(): Promise<string> {
    if (nikitaUserId) return nikitaUserId;
    const url = new URL(`https://api.x.com/2/users/by/username/${NIKITA_USERNAME}`);
    url.searchParams.set("user.fields", "profile_image_url");
    const result: unknown = JSON.parse(await getHttpsText(url, {
        headers: { ...REQUEST_HEADERS, Authorization: `Bearer ${X_API_BEARER_TOKEN}` },
        dependency: "x-user-lookup", rateLimitMs: 1_000, maxRetries: 2
    }));
    if (!result || typeof result !== "object" || !("data" in result)) {
        throw new Error("X did not return a user record for @nikgeneburn.");
    }
    const user = (result as { data?: { id?: unknown } }).data;
    if (!user || typeof user.id !== "string") throw new Error("X user lookup did not include a valid user ID.");
    nikitaUserId = user.id;
    return user.id;
}

async function pollNikita(guildId: string, channel: TextChannel): Promise<void> {
    if (!X_API_BEARER_TOKEN) {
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
    const payload: unknown = JSON.parse(await getHttpsText(url, {
        headers: { ...REQUEST_HEADERS, Authorization: `Bearer ${X_API_BEARER_TOKEN}` },
        dependency: "x-nikita-timeline", rateLimitMs: 2_000, maxRetries: 2
    }));
    const items = parseNikitaTweets(payload);
    await publishTarkovStream(
        getStreamId(guildId, "nikita"),
        items,
        cursorStore,
        async item => {
            await channel.send({
                content: buildTarkovChannelIntro("nikita"),
                embeds: [buildTarkovNewsEmbed(item)],
                allowedMentions: { parse: [] }
            });
        }
    );
}

export function startTarkovNewsPollers(guildId: string, channels: TarkovNewsChannels): void {
    if (guildPollers.has(guildId)) return;
    const pollWikiFeed = () => runAsyncWithBoundary(
        `tarkovWikiNews:${guildId}`,
        () => pollWiki(guildId, channels)
    );
    const pollNikitaFeed = () => runAsyncWithBoundary(
        `nikitaUpdates:${guildId}`,
        () => pollNikita(guildId, channels.nikita)
    );
    pollWikiFeed();
    pollNikitaFeed();
    guildPollers.set(guildId, [
        setInterval(pollWikiFeed, POLL_INTERVAL_MS).unref(),
        setInterval(pollNikitaFeed, POLL_INTERVAL_MS).unref()
    ]);
}

export async function setupTarkovNews(guild: Guild): Promise<void> {
    const channels = await ensureTarkovNewsChannels(guild);
    if (channels) startTarkovNewsPollers(guild.id, channels);
}

export function stopTarkovNewsPollers(): void {
    for (const timers of guildPollers.values()) {
        for (const timer of timers) clearInterval(timer);
    }
    guildPollers.clear();
}
