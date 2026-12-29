// /profile pages and the cosmetic shop.
import {
    ActionRowBuilder, APIEmbed, ButtonBuilder, ButtonStyle, EmbedBuilder, Guild, MessageFlags, User, type Interaction
} from "discord.js";
import {
    ensureUser, getPmcLevel, getGameStatsSummary, getXPLevel, savePoints, syncProgressAchievements,
    withDeferredPointsSave, xpBar
} from "../../utils";
import { getUnlockedBossHeartNames } from "../../game/bossHearts";
import {
    ALL_ACHIEVEMENT_BY_ID, MESSAGE_ACHIEVEMENTS, VOICE_ACHIEVEMENTS, XP_ACHIEVEMENTS
} from "../../game/achievements";
import { ACHIEVEMENT_TITLE_BUTTON_ID, getEquippedAchievementTitle } from "../../features/achievementTitles";
import { getXpCrateDefinition, XP_CRATE_COOLDOWN_MS } from "../../game/xpCrates";
import { isCheckpointComplete } from "../../game/checkpointRating";
import {
    ACHIEVEMENTS_PER_PAGE, buildIdentityModal, buildProfileComponents, buildProfileEmbed,
    buildShopPayload as buildCosmeticShopPayload, mergeFeaturedAchievements, PROFILE_IDS,
    PROFILE_PAGES, type ProfilePage, type ProfileSnapshot
} from "../../features/profileHub";
import { equipCosmetic, purchaseCosmetic, type CosmeticKind } from "../../game/cosmetics";
import { normalizePlayerIdentity, updatePlayerBio } from "../../game/profileIdentity";
import { formatResponseTime, getSupportReviews, isOfficialTicketHandler } from "../tickets/support";
import { calculateCheckpointRating, getCheckpointTier } from "../../game/checkpointRating";
import { getCheckpointCardUrl } from "../panels/playerCards";
import { client } from "../core/client";
import { formatVoiceDuration, getCurrentVoiceXpMultiplier, getLiveVoiceTimeMs } from "../xp/engagement";
import { botSettingsStore, isFeatureEnabled } from "../core/settings";
import { getPrestigeBadge } from "../pmc/visuals";
import { appendAuditEvent } from "../core/audit";
import { buildXpIntelligenceEmbed, getXpRoleProgress } from "../xp/roles";
import { buildHubSettings, withHubNavigation } from "../../features/inquiryPanel";
import { normalizeHubPreferences } from "../../game/hubPreferences";

// ---------- Unified profile ----------

function buildProfileSnapshot(target: User, guild: Guild | null): ProfileSnapshot {
    const user = ensureUser(target.id);
    syncProgressAchievements(target.id);
    const settings = botSettingsStore.get();
    const voiceMs = getLiveVoiceTimeMs(target.id);
    const voiceMinutes = Math.floor(voiceMs / 60_000);
    const games = getGameStatsSummary(target.id);
    const nextXp = XP_ACHIEVEMENTS.find(achievement => user.xp < achievement.threshold);
    const nextVoice = VOICE_ACHIEVEMENTS.find(achievement => voiceMinutes < achievement.threshold);
    const nextMessage = MESSAGE_ACHIEVEMENTS.find(achievement => user.progression.lifetime.messages < achievement.threshold);
    const guildMember = guild?.members.cache.get(target.id);
    const supportStats = guild && guildMember && isOfficialTicketHandler(guildMember)
        ? getSupportReviews().stats(guild.id, target.id)
        : null;
    const earnedAchievements = user.achievementIds
        .map(id => ALL_ACHIEVEMENT_BY_ID.get(id))
        .filter((achievement): achievement is NonNullable<typeof achievement> => Boolean(achievement));
    const featured = user.identity.showcase.achievementIds
        .map(id => ALL_ACHIEVEMENT_BY_ID.get(id))
        .filter((achievement): achievement is NonNullable<typeof achievement> => Boolean(achievement))
        .map(achievement => achievement.title);
    const rarityWeight = (achievement: NonNullable<ReturnType<typeof ALL_ACHIEVEMENT_BY_ID.get>>) => {
        const tier = "tier" in achievement ? String(achievement.tier) : "";
        return ({ bronze: 1, silver: 2, gold: 3, platinum: 4, diamond: 5, titan: 6, mythic: 7 } as Record<string, number>)[tier] || 0;
    };
    const rarest = earnedAchievements.reduce<typeof earnedAchievements[number] | null>((best, achievement) =>
        !best || rarityWeight(achievement) > rarityWeight(best) ? achievement : best, null);
    const newestId = user.achievementIds[user.achievementIds.length - 1] || null;
    const crate = user.latestXpCrate ? getXpCrateDefinition(user.latestXpCrate.crateId) : null;
    const checkpointProfile = user.checkpointProfile;
    const checkpointRating = checkpointProfile && isCheckpointComplete(checkpointProfile.stats)
        ? calculateCheckpointRating(checkpointProfile.stats).rating
        : null;
    return {
        userId: target.id,
        username: target.username,
        avatarUrl: target.displayAvatarURL({ extension: "png", size: 128 }),
        cosmetics: user.cosmetics,
        identity: user.identity,
        progression: user.progression,
        preferences: user.preferences,
        xp: user.xp,
        level: getXPLevel(user.xp),
        xpBar: xpBar(user.xp),
        xpRole: getXpRoleProgress(user.xp).currentRole?.name || "No role yet",
        prestigeLabel: getPrestigeBadge(user.prestige).label,
        fnTokens: user.fnTokens,
        bankTokens: user.bankTokens,
        pmcLevel: getPmcLevel(user.pmcXP),
        pmcXp: user.pmcXP,
        pmcRaids: user.pmcRaids,
        pmcRaidWins: user.pmcRaidWins,
        pmcBossKills: user.pmcBossKills,
        voiceMultiplier: getCurrentVoiceXpMultiplier(guild, target.id),
        inVoice: Boolean(guild?.voiceStates.cache.get(target.id)?.channelId),
        voiceTime: formatVoiceDuration(voiceMs),
        dailyStreak: user.dailyStreak,
        lastXpAt: user.lastXP,
        achievementTitle: getEquippedAchievementTitle(user.achievementTitleId, user.achievementIds)?.title || null,
        xpAchievements: {
            earned: XP_ACHIEVEMENTS.filter(achievement => user.achievementIds.includes(achievement.id)).map(achievement => achievement.title),
            total: XP_ACHIEVEMENTS.length,
            next: nextXp ? `XP: **${nextXp.title}** at ${nextXp.threshold.toLocaleString()} XP` : null
        },
        voiceAchievements: {
            earned: VOICE_ACHIEVEMENTS.filter(achievement => user.achievementIds.includes(achievement.id)).map(achievement => achievement.title),
            total: VOICE_ACHIEVEMENTS.length,
            next: nextVoice ? `Voice: **${nextVoice.title}** at ${nextVoice.threshold.toLocaleString()} min` : null
        },
        messageAchievements: {
            earned: MESSAGE_ACHIEVEMENTS.filter(achievement => user.achievementIds.includes(achievement.id)).map(achievement => achievement.title),
            total: MESSAGE_ACHIEVEMENTS.length,
            next: nextMessage ? `Messages: **${nextMessage.title}** at ${nextMessage.threshold.toLocaleString()} tracked messages` : null
        },
        achievementShowcase: {
            featured,
            favorite: user.identity.favoriteAchievementId
                ? ALL_ACHIEVEMENT_BY_ID.get(user.identity.favoriteAchievementId)?.title || null
                : null,
            rarest: rarest?.title || null,
            newest: newestId ? ALL_ACHIEVEMENT_BY_ID.get(newestId)?.title || null : null,
            earned: earnedAchievements.length,
            total: ALL_ACHIEVEMENT_BY_ID.size,
            percentage: ALL_ACHIEVEMENT_BY_ID.size
                ? earnedAchievements.length / ALL_ACHIEVEMENT_BY_ID.size * 100
                : 0,
            available: earnedAchievements.map(achievement => ({ id: achievement.id, title: achievement.title }))
        },
        ...(supportStats ? {
            supportStats: {
                averageRating: supportStats.averageRating,
                ticketsResolved: supportStats.ticketsResolved,
                approval: supportStats.approval,
                rank: supportStats.rank,
                responseTime: formatResponseTime(supportStats.responseTimeMs),
                fiveStarStreak: supportStats.fiveStarStreak,
                ratingBreakdown: supportStats.ratingBreakdown,
                reputation: supportStats.reputation,
                recentReviews: supportStats.recentReviews.map(review => ({
                    rating: review.rating, comment: review.comment, at: review.at
                }))
            }
        } : {}),
        recentAchievements: user.achievements,
        latestCrate: user.latestXpCrate && crate
            ? { name: crate.name, xp: user.latestXpCrate.xp, claimedAt: user.latestXpCrate.claimedAt, color: crate.color }
            : null,
        nextCrateAt: user.latestXpCrate ? user.latestXpCrate.claimedAt + XP_CRATE_COOLDOWN_MS : null,
        bossHearts: getUnlockedBossHeartNames(target.id),
        checkpoint: checkpointProfile && checkpointRating !== null
            ? { rating: checkpointRating, tier: getCheckpointTier(checkpointRating).name, url: getCheckpointCardUrl(checkpointProfile, guild?.id ?? null) }
            : null,
        games: { played: games.casinoPlayed, wins: games.wins, losses: games.losses, net: games.net },
        cosmeticShopEnabled: settings.features.cosmeticShop,
        priceMultiplier: settings.rewards.cosmeticPriceMultiplier
    };
}

export function buildProfilePayload(target: User, page: ProfilePage, viewerId: string, guild: Guild | null, achievementPage = 0): { embed: APIEmbed; components: ReturnType<typeof buildProfileComponents> } {
    const state = ensureUser(target.id);
    const preferences = normalizeHubPreferences(state.preferences.hub);
    if (preferences.cardVisibility === "private" && viewerId !== target.id) {
        return { embed: new EmbedBuilder().setColor(0x9b59b6).setTitle("FNTCORD | Private Profile")
            .setDescription("This player keeps their profile private.").toJSON(), components: [] };
    }
    if (page === "preferences" && viewerId === target.id) {
        const payload = withHubNavigation(buildHubSettings(preferences, "", state.preferences), "settings");
        return { embed: payload.embed, components: payload.components || [] };
    }
    const snapshot = buildProfileSnapshot(target, guild);
    const embed = buildProfileEmbed(snapshot, page, page === "progression" ? buildXpIntelligenceEmbed({ user: { id: target.id } }).toJSON() : undefined);
    const components = buildProfileComponents(snapshot, page, viewerId, achievementPage);
    if (page === "achievements" && viewerId === target.id) {
        components.push(new ActionRowBuilder<ButtonBuilder>().addComponents(
            new ButtonBuilder().setCustomId(ACHIEVEMENT_TITLE_BUTTON_ID).setLabel("Equip Achievement Title").setStyle(ButtonStyle.Secondary)).toJSON());
    }
    const navigable = withHubNavigation({ embed, components }, "profile");
    return { embed: navigable.embed, components: navigable.components || [] };
}

function buildShopReply(userId: string, kind: CosmeticKind, notice?: string) {
    const user = ensureUser(userId);
    const payload = buildCosmeticShopPayload(user.cosmetics, user.fnTokens, kind, botSettingsStore.get().rewards.cosmeticPriceMultiplier);
    const navigable = withHubNavigation({ embed: payload.embeds[0], components: payload.components }, "themes");
    return { content: notice || "", embeds: [navigable.embed], components: navigable.components };
}

export function buildThemeStudioPayload(userId: string) {
    if (!isFeatureEnabled("cosmeticShop")) throw new Error("The cosmetic shop is closed by staff right now.");
    const payload = buildShopReply(userId, "theme");
    return { embed: payload.embeds[0], components: payload.components };
}

export async function handleProfileInteraction(interaction: Interaction): Promise<boolean> {
    if (!(interaction.isButton() || interaction.isStringSelectMenu() || interaction.isModalSubmit())
        || !interaction.customId.startsWith("profile:")) return false;

    if (interaction.isModalSubmit() && interaction.customId === PROFILE_IDS.identityModal) {
        const user = ensureUser(interaction.user.id);
        const previous = user.identity;
        user.identity = updatePlayerBio(user.identity, interaction.fields.getTextInputValue(PROFILE_IDS.bioInput));
        try { savePoints(); } catch (error) {
            user.identity = previous;
            console.error("[profile] Identity save failed:", error);
            await interaction.reply({ content: "Your profile could not be saved. Please try again.", flags: MessageFlags.Ephemeral });
            return true;
        }
        appendAuditEvent("profile_biography_changed", { userId: interaction.user.id });
        const payload = buildProfilePayload(interaction.user, "overview", interaction.user.id, interaction.guild);
        await interaction.reply({ embeds: [payload.embed], components: payload.components, flags: MessageFlags.Ephemeral });
        return true;
    }

    if (interaction.isButton() && interaction.customId === PROFILE_IDS.editIdentity) {
        await interaction.showModal(buildIdentityModal(normalizePlayerIdentity(ensureUser(interaction.user.id).identity)));
        return true;
    }

    if (interaction.isButton() && interaction.customId.startsWith(`${PROFILE_IDS.achievementPage}:`)) {
        const [ownerId, pageText, ...extra] = interaction.customId.slice(PROFILE_IDS.achievementPage.length + 1).split(":");
        if (extra.length || ownerId !== interaction.user.id || !/^\d+$/.test(pageText || "")) {
            await interaction.reply({ content: "This achievement page is invalid or belongs to another player.", flags: MessageFlags.Ephemeral });
            return true;
        }
        const payload = buildProfilePayload(interaction.user, "achievements", interaction.user.id, interaction.guild, Number(pageText));
        await interaction.update({ embeds: [payload.embed], components: payload.components });
        return true;
    }

    if (interaction.isStringSelectMenu() && (interaction.customId === PROFILE_IDS.featureAchievements
        || interaction.customId.startsWith(`${PROFILE_IDS.featureAchievements}:`))) {
        const legacy = interaction.customId === PROFILE_IDS.featureAchievements;
        const [ownerId, pageText, ...extra] = legacy ? [interaction.user.id, "0"] : interaction.customId.slice(PROFILE_IDS.featureAchievements.length + 1).split(":");
        if (extra.length || ownerId !== interaction.user.id || !/^\d+$/.test(pageText || "")) {
            await interaction.reply({ content: "This achievement selector is invalid or belongs to another player.", flags: MessageFlags.Ephemeral });
            return true;
        }
        const page = Number(pageText);
        const user = ensureUser(interaction.user.id);
        const available = user.achievementIds.filter(id => ALL_ACHIEVEMENT_BY_ID.has(id));
        const pageIds = available.slice(page * ACHIEVEMENTS_PER_PAGE, (page + 1) * ACHIEVEMENTS_PER_PAGE);
        const validIds = mergeFeaturedAchievements(user.identity.showcase.achievementIds, pageIds, interaction.values);
        if (!pageIds.length || !validIds) {
            await interaction.reply({ content: "Choose earned achievements from this page, with at most 10 featured across all pages.", flags: MessageFlags.Ephemeral });
            return true;
        }
        user.identity.showcase.achievementIds = validIds;
        user.identity.favoriteAchievementId = validIds.includes(user.identity.favoriteAchievementId || "")
            ? user.identity.favoriteAchievementId : validIds[0] || null;
        savePoints();
        const payload = buildProfilePayload(interaction.user, "achievements", interaction.user.id, interaction.guild, page);
        await interaction.update({ embeds: [payload.embed], components: payload.components });
        return true;
    }

    if (interaction.isStringSelectMenu() && interaction.customId.startsWith(`${PROFILE_IDS.page}:`)) {
        const ownerId = interaction.customId.slice(PROFILE_IDS.page.length + 1);
        const page = interaction.values[0] as ProfilePage;
        if (!Object.prototype.hasOwnProperty.call(PROFILE_PAGES, page)) return true;
        const target = await client.users.fetch(ownerId);
        const payload = buildProfilePayload(target, page, interaction.user.id, interaction.guild);
        if (interaction.user.id === ownerId
            && (page !== "preferences" || interaction.message.flags.has(MessageFlags.Ephemeral))
            && (interaction.message.flags.has(MessageFlags.Ephemeral)
                || normalizeHubPreferences(ensureUser(ownerId).preferences.hub).cardVisibility === "public")) {
            await interaction.update({ embeds: [payload.embed], components: payload.components });
        } else {
            await interaction.reply({ embeds: [payload.embed], components: payload.components, flags: MessageFlags.Ephemeral });
        }
        return true;
    }

    if (interaction.isButton() && interaction.customId.startsWith(`${PROFILE_IDS.pref}:`)) {
        const [, , key, ownerId] = interaction.customId.split(":");
        if (interaction.user.id !== ownerId) {
            await interaction.reply({ content: "Only the profile owner can change these preferences. Open your own with `/profile`.", flags: MessageFlags.Ephemeral });
            return true;
        }
        if (key !== "doubleXpDm" && key !== "showCheckpointRating") return true;
        const user = ensureUser(interaction.user.id);
        const previous = user.preferences[key];
        user.preferences[key] = !user.preferences[key];
        try { savePoints(); } catch (error) {
            user.preferences[key] = previous;
            console.error("[profile] Preference save failed:", error);
            await interaction.reply({ content: "Your preference could not be saved. Please try again.", flags: MessageFlags.Ephemeral });
            return true;
        }
        appendAuditEvent("profile_preference_changed", { userId: interaction.user.id, key, value: user.preferences[key] });
        const payload = buildProfilePayload(interaction.user, "preferences", interaction.user.id, interaction.guild);
        if (interaction.message.flags.has(MessageFlags.Ephemeral)) await interaction.update({ embeds: [payload.embed], components: payload.components });
        else await interaction.reply({ embeds: [payload.embed], components: payload.components, flags: MessageFlags.Ephemeral });
        return true;
    }

    if (!isFeatureEnabled("cosmeticShop")) {
        await interaction.reply({ content: "The cosmetic shop is closed by staff right now.", flags: MessageFlags.Ephemeral });
        return true;
    }

    if (interaction.isButton() && interaction.customId === PROFILE_IDS.shop) {
        await interaction.reply({ ...buildShopReply(interaction.user.id, "theme"), flags: MessageFlags.Ephemeral });
        return true;
    }

    const kindFrom = (customId: string, prefix: string): CosmeticKind | null => {
        const kind = customId.slice(prefix.length + 1).split(":")[0];
        return kind === "theme" || kind === "title" || kind === "badge"
            || kind === "background" || kind === "border" || kind === "nameplate"
            || kind === "emoji" || kind === "effect" || kind === "decoration" || kind === "card"
            ? kind : null;
    };

    if (interaction.isStringSelectMenu() && interaction.customId === `${PROFILE_IDS.shopKind}:category`) {
        const kind = interaction.values[0] as CosmeticKind;
        if (kind) await interaction.update(buildShopReply(interaction.user.id, kind));
        return true;
    }

    if (interaction.isButton() && interaction.customId.startsWith(`${PROFILE_IDS.shopKind}:`)) {
        const kind = kindFrom(interaction.customId, PROFILE_IDS.shopKind);
        if (kind) await interaction.update(buildShopReply(interaction.user.id, kind));
        return true;
    }

    if (interaction.isStringSelectMenu() && interaction.customId.startsWith(`${PROFILE_IDS.buy}:`)) {
        const kind = kindFrom(interaction.customId, PROFILE_IDS.buy);
        if (!kind) return true;
        const itemId = interaction.values[0];
        const result = withDeferredPointsSave(() => {
            const user = ensureUser(interaction.user.id);
            const purchase = purchaseCosmetic(user.cosmetics, user, itemId, botSettingsStore.get().rewards.cosmeticPriceMultiplier);
            const equipped = purchase.ok ? equipCosmetic(user.cosmetics, purchase.item.id).ok : false;
            if (purchase.ok) savePoints();
            return { purchase, equipped };
        });
        let notice: string;
        const purchase = result.purchase;
        if (purchase.ok) {
            appendAuditEvent("cosmetic_purchased", { userId: interaction.user.id, itemId, price: purchase.price });
            notice = `✅ Purchased ${result.equipped ? "and equipped " : ""}**${purchase.item.name}** for ${purchase.price.toLocaleString()} FN Token$.`
                + (result.equipped ? "" : " Your badge showcase is full — swap one out below.");
        } else if (purchase.reason === "funds") {
            notice = `❌ You need ${purchase.price?.toLocaleString()} FN Token$ for that.`;
        } else if (purchase.reason === "owned") {
            notice = "You already own that cosmetic.";
        } else {
            notice = "That cosmetic is no longer available.";
        }
        await interaction.update(buildShopReply(interaction.user.id, kind, notice));
        return true;
    }

    if (interaction.isStringSelectMenu() && interaction.customId.startsWith(`${PROFILE_IDS.equip}:`)) {
        const kind = kindFrom(interaction.customId, PROFILE_IDS.equip);
        if (!kind) return true;
        const user = ensureUser(interaction.user.id);
        const result = equipCosmetic(user.cosmetics, interaction.values[0]);
        if (result.ok) savePoints();
        await interaction.update(buildShopReply(interaction.user.id, kind, result.ok ? `✅ ${result.message}` : `❌ ${result.message}`));
        return true;
    }
    return true;
}
