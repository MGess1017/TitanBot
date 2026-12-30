"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getClanStore = getClanStore;
exports.getClanBadgeForUser = getClanBadgeForUser;
exports.ensureClanChannelAccess = ensureClanChannelAccess;
exports.syncClanChannelAccess = syncClanChannelAccess;
exports.syncClanAccessForMember = syncClanAccessForMember;
exports.clanPanelMessageId = clanPanelMessageId;
exports.rememberClanPanelMessage = rememberClanPanelMessage;
exports.getClanBadgeSummary = getClanBadgeSummary;
exports.getClanLeaderboard = getClanLeaderboard;
exports.ensureClanInfrastructure = ensureClanInfrastructure;
exports.syncAllClanInfrastructure = syncAllClanInfrastructure;
exports.removeClanInfrastructure = removeClanInfrastructure;
exports.evaluateClanAchievements = evaluateClanAchievements;
const node_path_1 = __importDefault(require("node:path"));
const discord_js_1 = require("discord.js");
const clans_1 = require("../../features/clans");
const config_1 = require("./config");
const paths_1 = require("./paths");
const utils_1 = require("../../utils");
const store_1 = require("../moderation/store");
let clanStore;
function getClanStore() {
    return clanStore ?? (clanStore = new clans_1.ClanStore(config_1.CLAN_DATA_FILE || node_path_1.default.resolve(paths_1.BOT_SRC_DIR, "..", "src", "data", "clans.json")));
}
function getClanBadgeForUser(guildId, userId) {
    const clan = getClanStore().forUser(guildId, userId);
    if (!clan || clan.hiddenBadgeUserIds.includes(userId))
        return null;
    return { emoji: clan.badge, tag: clan.tag, name: clan.name, color: clan.color };
}
function canEnterClanChannel(userId, guildOwnerId) {
    return userId === config_1.BOT_OWNER_USER_ID || userId === guildOwnerId || (utils_1.points[userId]?.xp || 0) >= clans_1.CLAN_XP_REQUIREMENT;
}
async function ensureClanChannelAccess(guild) {
    const channel = await guild.channels.fetch(config_1.CLAN_CHANNEL_ID);
    if (!channel || channel.type !== discord_js_1.ChannelType.GuildText) {
        throw new Error(`Clan channel ${config_1.CLAN_CHANNEL_ID} is missing or is not a text channel.`);
    }
    if (channel.parentId !== config_1.CLAN_CATEGORY_ID) {
        throw new Error(`Clan channel ${config_1.CLAN_CHANNEL_ID} is not under the configured private category.`);
    }
    const botMember = guild.members.me || await guild.members.fetchMe();
    await channel.permissionOverwrites.edit(guild.roles.everyone.id, { ViewChannel: false });
    await channel.permissionOverwrites.edit(botMember.id, {
        ViewChannel: true, SendMessages: true, ReadMessageHistory: true, EmbedLinks: true, ManageMessages: true
    });
    const category = channel.parent;
    if (category?.type === discord_js_1.ChannelType.GuildCategory) {
        for (const overwrite of category.permissionOverwrites.cache.values()) {
            if (overwrite.type === 0 && overwrite.allow.has(discord_js_1.PermissionFlagsBits.ViewChannel)) {
                await channel.permissionOverwrites.edit(overwrite.id, { ViewChannel: false });
            }
        }
    }
    for (const overwrite of channel.permissionOverwrites.cache.values()) {
        if (overwrite.type === 0
            && overwrite.id !== guild.roles.everyone.id
            && overwrite.allow.has(discord_js_1.PermissionFlagsBits.ViewChannel)) {
            await channel.permissionOverwrites.edit(overwrite.id, { ViewChannel: false });
        }
    }
    for (const ownerId of new Set([config_1.BOT_OWNER_USER_ID, guild.ownerId])) {
        await channel.permissionOverwrites.edit(ownerId, {
            ViewChannel: true, SendMessages: true, ReadMessageHistory: true, EmbedLinks: true
        });
    }
    await syncClanChannelAccess(guild, channel);
    return channel;
}
async function syncClanChannelAccess(guild, providedChannel) {
    const fetched = providedChannel || await guild.channels.fetch(config_1.CLAN_CHANNEL_ID);
    if (!fetched || fetched.type !== discord_js_1.ChannelType.GuildText) {
        throw new Error(`Clan channel ${config_1.CLAN_CHANNEL_ID} is missing or is not a text channel.`);
    }
    const channel = fetched;
    const eligible = new Set([config_1.BOT_OWNER_USER_ID, guild.ownerId]);
    for (const [userId, state] of Object.entries(utils_1.points)) {
        if (state.xp >= clans_1.CLAN_XP_REQUIREMENT)
            eligible.add(userId);
    }
    let changed = 0;
    for (const userId of eligible) {
        const member = guild.members.cache.get(userId) || await guild.members.fetch(userId).catch(() => null);
        if (!member || member.permissionsIn(channel).has(discord_js_1.PermissionFlagsBits.ViewChannel))
            continue;
        await channel.permissionOverwrites.edit(userId, {
            ViewChannel: true, SendMessages: true, ReadMessageHistory: true, EmbedLinks: true,
            AttachFiles: true, AddReactions: true
        });
        changed++;
    }
    const protectedIds = new Set([config_1.BOT_OWNER_USER_ID, guild.ownerId, guild.roles.everyone.id, guild.members.me?.id || ""]);
    for (const overwrite of channel.permissionOverwrites.cache.values()) {
        if (overwrite.type !== 1 || protectedIds.has(overwrite.id) || eligible.has(overwrite.id))
            continue;
        await channel.permissionOverwrites.delete(overwrite.id, "XP fell below the clan-channel threshold.");
        changed++;
    }
    return changed;
}
async function syncClanAccessForMember(guild, userId) {
    if (!canEnterClanChannel(userId, guild.ownerId))
        return;
    const channel = guild.channels.cache.get(config_1.CLAN_CHANNEL_ID) || await guild.channels.fetch(config_1.CLAN_CHANNEL_ID).catch(() => null);
    if (!channel || channel.type !== discord_js_1.ChannelType.GuildText) {
        console.error(`[clans] Clan channel ${config_1.CLAN_CHANNEL_ID} is unavailable for access grant.`);
        return;
    }
    await channel.permissionOverwrites.edit(userId, {
        ViewChannel: true, SendMessages: true, ReadMessageHistory: true, EmbedLinks: true,
        AttachFiles: true, AddReactions: true
    });
}
function clanPanelMessageId(guildId) {
    return (0, store_1.getGuildPanelMessageId)(guildId, "clanPanel");
}
function rememberClanPanelMessage(guildId, messageId) {
    (0, store_1.setGuildPanelMessageId)(guildId, "clanPanel", messageId);
}
function getClanBadgeSummary(clan) {
    return `${clan.badge} ${clan.name} [${clan.tag}]`;
}
function getClanLeaderboard(guildId) {
    const season = (0, clans_1.currentClanSeason)();
    return getClanStore().list(guildId).map(clan => {
        const totalXp = clan.memberIds.reduce((sum, userId) => sum + Math.max(0, utils_1.points[userId]?.xp || 0), 0);
        const seasonalXp = clan.memberIds.reduce((sum, userId) => {
            const baseline = clan.xpBaselines[userId];
            if (!baseline || baseline.seasonKey !== season)
                return sum;
            return sum + Math.max(0, (utils_1.points[userId]?.xp || 0) - baseline.xp);
        }, 0);
        return { clan, totalXp, seasonalXp };
    }).sort((a, b) => b.totalXp - a.totalXp || b.seasonalXp - a.seasonalXp);
}
async function ensureClanInfrastructure(guild, clan) {
    const botMember = guild.members.me || await guild.members.fetchMe();
    const existingText = clan.announcementChannelId
        ? await guild.channels.fetch(clan.announcementChannelId).catch(() => null)
        : guild.channels.cache.find(channel => channel.type === discord_js_1.ChannelType.GuildText
            && channel.parentId === config_1.CLAN_CATEGORY_ID && channel.name === `${clan.tag.toLowerCase()}-announcements`);
    const existingVoice = clan.voiceChannelId
        ? await guild.channels.fetch(clan.voiceChannelId).catch(() => null)
        : guild.channels.cache.find(channel => channel.type === discord_js_1.ChannelType.GuildVoice
            && channel.parentId === config_1.CLAN_CATEGORY_ID && channel.name === `${clan.tag.toLowerCase()}-hq`);
    const text = existingText?.type === discord_js_1.ChannelType.GuildText ? existingText : await guild.channels.create({
        name: `${clan.tag.toLowerCase()}-announcements`,
        type: discord_js_1.ChannelType.GuildText,
        parent: config_1.CLAN_CATEGORY_ID,
        topic: `${clan.name} clan announcements and private operational notices.`,
        reason: `Create private infrastructure for clan ${clan.name}.`
    });
    const voice = existingVoice?.type === discord_js_1.ChannelType.GuildVoice ? existingVoice : await guild.channels.create({
        name: `${clan.tag.toLowerCase()}-hq`,
        type: discord_js_1.ChannelType.GuildVoice,
        parent: config_1.CLAN_CATEGORY_ID,
        reason: `Create a private voice HQ for clan ${clan.name}.`
    });
    if (text.type !== discord_js_1.ChannelType.GuildText || voice.type !== discord_js_1.ChannelType.GuildVoice)
        throw new Error("Clan HQ channel creation returned an unexpected channel type.");
    const textName = `${clan.tag.toLowerCase()}-announcements`;
    const voiceName = `${clan.tag.toLowerCase()}-hq`;
    if (text.name !== textName)
        await text.setName(textName, `Clan ${clan.name} tag changed.`);
    if (voice.name !== voiceName)
        await voice.setName(voiceName, `Clan ${clan.name} tag changed.`);
    const managedIds = new Set([guild.roles.everyone.id, botMember.id, ...clan.memberIds, config_1.BOT_OWNER_USER_ID, guild.ownerId]);
    await text.permissionOverwrites.edit(guild.roles.everyone.id, { ViewChannel: false });
    await voice.permissionOverwrites.edit(guild.roles.everyone.id, { ViewChannel: false, Connect: false });
    const category = text.parent;
    if (category?.type === discord_js_1.ChannelType.GuildCategory) {
        for (const overwrite of category.permissionOverwrites.cache.values()) {
            if (overwrite.type !== 0 || !overwrite.allow.has(discord_js_1.PermissionFlagsBits.ViewChannel))
                continue;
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
async function syncAllClanInfrastructure(guild) {
    for (const clan of getClanStore().list(guild.id)) {
        await ensureClanInfrastructure(guild, clan);
    }
}
async function removeClanInfrastructure(guild, clan) {
    for (const channelId of [clan.announcementChannelId, clan.voiceChannelId]) {
        if (!channelId)
            continue;
        const channel = guild.channels.cache.get(channelId) || await guild.channels.fetch(channelId).catch(() => null);
        if (channel)
            await channel.delete(`Clan ${clan.name} was disbanded.`).catch(error => {
                console.error(`[clans] Could not delete clan channel ${channelId}:`, error);
            });
    }
}
function evaluateClanAchievements(guildId) {
    const store = getClanStore();
    const memberXp = Object.fromEntries(Object.entries(utils_1.points).map(([userId, state]) => [userId, state.xp]));
    for (const clan of store.list(guildId)) {
        store.rollSeason(clan.id, memberXp);
        store.ensureSeasonBaselines(clan.id, memberXp);
    }
    for (const { clan, seasonalXp } of getClanLeaderboard(guildId)) {
        for (const [id, threshold] of [
            ["season_100k", 100000],
            ["season_1m", 1000000],
            ["season_10m", 10000000]
        ]) {
            const achievementId = `${(0, clans_1.currentClanSeason)()}:${id}`;
            if (seasonalXp >= threshold && !clan.achievementIds.includes(achievementId)) {
                store.awardSeasonalAchievement(clan.id, achievementId);
            }
        }
    }
}
