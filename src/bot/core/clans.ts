import path from "node:path";
import { ChannelType, Guild, PermissionFlagsBits, TextChannel } from "discord.js";
import { ClanStore, CLAN_XP_REQUIREMENT, type Clan } from "../../features/clans";
import { BOT_OWNER_USER_ID, CLAN_CATEGORY_ID, CLAN_CHANNEL_ID, CLAN_DATA_FILE } from "./config";
import { BOT_SRC_DIR } from "./paths";
import { points } from "../../utils";
import { getGuildPanelMessageId, setGuildPanelMessageId } from "../moderation/store";

let clanStore: ClanStore | undefined;
export function getClanStore(): ClanStore {
    return clanStore ??= new ClanStore(CLAN_DATA_FILE || path.resolve(BOT_SRC_DIR, "..", "src", "data", "clans.json"));
}

export function getClanBadgeForUser(guildId: string, userId: string): { emoji: string; tag: string; name: string; color: string } | null {
    const clan = getClanStore().forUser(guildId, userId);
    if (!clan || clan.hiddenBadgeUserIds.includes(userId)) return null;
    return { emoji: clan.badge, tag: clan.tag, name: clan.name, color: clan.color };
}

function canEnterClanChannel(userId: string, guildOwnerId: string): boolean {
    return userId === BOT_OWNER_USER_ID || userId === guildOwnerId || (points[userId]?.xp || 0) >= CLAN_XP_REQUIREMENT;
}

export async function ensureClanChannelAccess(guild: Guild): Promise<TextChannel> {
    const channel = await guild.channels.fetch(CLAN_CHANNEL_ID);
    if (!channel || channel.type !== ChannelType.GuildText) {
        throw new Error(`Clan channel ${CLAN_CHANNEL_ID} is missing or is not a text channel.`);
    }
    if (channel.parentId !== CLAN_CATEGORY_ID) {
        throw new Error(`Clan channel ${CLAN_CHANNEL_ID} is not under the configured private category.`);
    }
    const botMember = guild.members.me || await guild.members.fetchMe();
    await channel.permissionOverwrites.edit(guild.roles.everyone.id, { ViewChannel: false });
    await channel.permissionOverwrites.edit(botMember.id, {
        ViewChannel: true, SendMessages: true, ReadMessageHistory: true, EmbedLinks: true, ManageMessages: true
    });
    const category = channel.parent;
    if (category?.type === ChannelType.GuildCategory) {
        for (const overwrite of category.permissionOverwrites.cache.values()) {
            if (overwrite.type === 0 && overwrite.allow.has(PermissionFlagsBits.ViewChannel)) {
                await channel.permissionOverwrites.edit(overwrite.id, { ViewChannel: false });
            }
        }
    }
    for (const overwrite of channel.permissionOverwrites.cache.values()) {
        if (overwrite.type === 0
            && overwrite.id !== guild.roles.everyone.id
            && overwrite.allow.has(PermissionFlagsBits.ViewChannel)) {
            await channel.permissionOverwrites.edit(overwrite.id, { ViewChannel: false });
        }
    }
    for (const ownerId of new Set([BOT_OWNER_USER_ID, guild.ownerId])) {
        await channel.permissionOverwrites.edit(ownerId, {
            ViewChannel: true, SendMessages: true, ReadMessageHistory: true, EmbedLinks: true
        });
    }
    await syncClanChannelAccess(guild, channel);
    return channel;
}

export async function syncClanChannelAccess(guild: Guild, providedChannel?: TextChannel): Promise<number> {
    const fetched = providedChannel || await guild.channels.fetch(CLAN_CHANNEL_ID);
    if (!fetched || fetched.type !== ChannelType.GuildText) {
        throw new Error(`Clan channel ${CLAN_CHANNEL_ID} is missing or is not a text channel.`);
    }
    const channel = fetched;
    const eligible = new Set<string>([BOT_OWNER_USER_ID, guild.ownerId]);
    for (const [userId, state] of Object.entries(points)) {
        if (state.xp >= CLAN_XP_REQUIREMENT) eligible.add(userId);
    }
    let changed = 0;
    for (const userId of eligible) {
        const member = guild.members.cache.get(userId) || await guild.members.fetch(userId).catch(() => null);
        if (!member || member.permissionsIn(channel).has(PermissionFlagsBits.ViewChannel)) continue;
        await channel.permissionOverwrites.edit(userId, {
            ViewChannel: true, SendMessages: true, ReadMessageHistory: true, EmbedLinks: true,
            AttachFiles: true, AddReactions: true
        });
        changed++;
    }
    const protectedIds = new Set<string>([BOT_OWNER_USER_ID, guild.ownerId, guild.roles.everyone.id, guild.members.me?.id || ""]);
    for (const overwrite of channel.permissionOverwrites.cache.values()) {
        if (overwrite.type !== 1 || protectedIds.has(overwrite.id) || eligible.has(overwrite.id)) continue;
        await channel.permissionOverwrites.delete(overwrite.id, "XP fell below the clan-channel threshold.");
        changed++;
    }
    return changed;
}

export async function syncClanAccessForMember(guild: Guild, userId: string): Promise<void> {
    if (!canEnterClanChannel(userId, guild.ownerId)) return;
    const channel = guild.channels.cache.get(CLAN_CHANNEL_ID) || await guild.channels.fetch(CLAN_CHANNEL_ID).catch(() => null);
    if (!channel || channel.type !== ChannelType.GuildText) {
        console.error(`[clans] Clan channel ${CLAN_CHANNEL_ID} is unavailable for access grant.`);
        return;
    }
    await channel.permissionOverwrites.edit(userId, {
        ViewChannel: true, SendMessages: true, ReadMessageHistory: true, EmbedLinks: true,
        AttachFiles: true, AddReactions: true
    });
}

export function clanPanelMessageId(guildId: string): string | null {
    return getGuildPanelMessageId(guildId, "clanPanel");
}

export function rememberClanPanelMessage(guildId: string, messageId: string): void {
    setGuildPanelMessageId(guildId, "clanPanel", messageId);
}

export function getClanBadgeSummary(clan: Clan): string {
    return `${clan.badge} ${clan.name} [${clan.tag}]`;
}
