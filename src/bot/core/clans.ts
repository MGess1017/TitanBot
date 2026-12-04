import path from "node:path";
import { ChannelType, Guild, PermissionFlagsBits, TextChannel, type VoiceChannel } from "discord.js";
import { ClanStore, CLAN_XP_REQUIREMENT, currentClanSeason, type Clan } from "../../features/clans";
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

export function getClanLeaderboard(guildId: string): Array<{ clan: Clan; totalXp: number; seasonalXp: number }> {
    const season = currentClanSeason();
    return getClanStore().list(guildId).map(clan => {
        const totalXp = clan.memberIds.reduce((sum, userId) => sum + Math.max(0, points[userId]?.xp || 0), 0);
        const seasonalXp = clan.memberIds.reduce((sum, userId) => {
            const baseline = clan.xpBaselines[userId];
            if (!baseline || baseline.seasonKey !== season) return sum;
            return sum + Math.max(0, (points[userId]?.xp || 0) - baseline.xp);
        }, 0);
        return { clan, totalXp, seasonalXp };
    }).sort((a, b) => b.totalXp - a.totalXp || b.seasonalXp - a.seasonalXp);
}

export async function ensureClanInfrastructure(guild: Guild, clan: Clan): Promise<{ clan: Clan; text: TextChannel; voice: VoiceChannel }> {
    const botMember = guild.members.me || await guild.members.fetchMe();
    const existingText = clan.announcementChannelId
        ? await guild.channels.fetch(clan.announcementChannelId).catch(() => null)
        : guild.channels.cache.find(channel => channel.type === ChannelType.GuildText
            && channel.parentId === CLAN_CATEGORY_ID && channel.name === `${clan.tag.toLowerCase()}-announcements`);
    const existingVoice = clan.voiceChannelId
        ? await guild.channels.fetch(clan.voiceChannelId).catch(() => null)
        : guild.channels.cache.find(channel => channel.type === ChannelType.GuildVoice
            && channel.parentId === CLAN_CATEGORY_ID && channel.name === `${clan.tag.toLowerCase()}-hq`);
    const text = existingText?.type === ChannelType.GuildText ? existingText : await guild.channels.create({
        name: `${clan.tag.toLowerCase()}-announcements`,
        type: ChannelType.GuildText,
        parent: CLAN_CATEGORY_ID,
        topic: `${clan.name} clan announcements and private operational notices.`,
        reason: `Create private infrastructure for clan ${clan.name}.`
    });
    const voice = existingVoice?.type === ChannelType.GuildVoice ? existingVoice : await guild.channels.create({
        name: `${clan.tag.toLowerCase()}-hq`,
        type: ChannelType.GuildVoice,
        parent: CLAN_CATEGORY_ID,
        reason: `Create a private voice HQ for clan ${clan.name}.`
    });
    if (text.type !== ChannelType.GuildText || voice.type !== ChannelType.GuildVoice) throw new Error("Clan HQ channel creation returned an unexpected channel type.");
    const textName = `${clan.tag.toLowerCase()}-announcements`;
    const voiceName = `${clan.tag.toLowerCase()}-hq`;
    if (text.name !== textName) await text.setName(textName, `Clan ${clan.name} tag changed.`);
    if (voice.name !== voiceName) await voice.setName(voiceName, `Clan ${clan.name} tag changed.`);
    const managedIds = new Set([guild.roles.everyone.id, botMember.id, ...clan.memberIds, BOT_OWNER_USER_ID, guild.ownerId]);
    await text.permissionOverwrites.edit(guild.roles.everyone.id, { ViewChannel: false });
    await voice.permissionOverwrites.edit(guild.roles.everyone.id, { ViewChannel: false, Connect: false });
    const category = text.parent;
    if (category?.type === ChannelType.GuildCategory) {
        for (const overwrite of category.permissionOverwrites.cache.values()) {
            if (overwrite.type !== 0 || !overwrite.allow.has(PermissionFlagsBits.ViewChannel)) continue;
            await text.permissionOverwrites.edit(overwrite.id, { ViewChannel: false });
            await voice.permissionOverwrites.edit(overwrite.id, { ViewChannel: false, Connect: false });
        }
    }
    await text.permissionOverwrites.edit(botMember.id, {
        ViewChannel: true, SendMessages: true, ReadMessageHistory: true, ManageMessages: true, ManageChannels: true
    });
    await voice.permissionOverwrites.edit(botMember.id, {
        ViewChannel: true, Connect: true, Speak: true, ManageChannels: true, MoveMembers: true
    });
    for (const userId of clan.memberIds) {
        const senior = clan.leaderId === userId || clan.seniorOfficerIds.includes(userId);
        const officer = senior || clan.officerIds.includes(userId);
        await text.permissionOverwrites.edit(userId, {
            ViewChannel: true, ReadMessageHistory: true, SendMessages: officer,
            ManageMessages: senior, AddReactions: true, AttachFiles: officer
        });
        await voice.permissionOverwrites.edit(userId, {
            ViewChannel: true, Connect: true, Speak: true,
            MuteMembers: senior, DeafenMembers: senior, MoveMembers: senior
        });
    }
    for (const channel of [text, voice]) {
        for (const overwrite of channel.permissionOverwrites.cache.values()) {
            if (overwrite.type === 1 && !managedIds.has(overwrite.id)) {
                await channel.permissionOverwrites.delete(overwrite.id, "Clan membership or infrastructure permissions changed.");
            }
        }
    }
    const saved = getClanStore().setInfrastructure(clan.id, text.id, voice.id);
    return { clan: saved, text, voice };
}

export async function syncAllClanInfrastructure(guild: Guild): Promise<void> {
    for (const clan of getClanStore().list(guild.id)) {
        await ensureClanInfrastructure(guild, clan);
    }
}

export async function removeClanInfrastructure(guild: Guild, clan: Clan): Promise<void> {
    for (const channelId of [clan.announcementChannelId, clan.voiceChannelId]) {
        if (!channelId) continue;
        const channel = guild.channels.cache.get(channelId) || await guild.channels.fetch(channelId).catch(() => null);
        if (channel) await channel.delete(`Clan ${clan.name} was disbanded.`).catch(error => {
            console.error(`[clans] Could not delete clan channel ${channelId}:`, error);
        });
    }
}

export function evaluateClanAchievements(guildId: string): void {
    const store = getClanStore();
    const memberXp = Object.fromEntries(Object.entries(points).map(([userId, state]) => [userId, state.xp]));
    for (const clan of store.list(guildId)) {
        store.rollSeason(clan.id, memberXp);
        store.ensureSeasonBaselines(clan.id, memberXp);
    }
    for (const { clan, seasonalXp } of getClanLeaderboard(guildId)) {
        for (const [id, threshold] of [
            ["season_100k", 100_000],
            ["season_1m", 1_000_000],
            ["season_10m", 10_000_000]
        ] as const) {
            const achievementId = `${currentClanSeason()}:${id}`;
            if (seasonalXp >= threshold && !clan.achievementIds.includes(achievementId)) {
                store.awardSeasonalAchievement(clan.id, achievementId);
            }
        }
    }
}
