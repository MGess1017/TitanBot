import {
    ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, ModalBuilder, StringSelectMenuBuilder,
    TextInputBuilder, TextInputStyle,
    type APIActionRowComponent, type APIComponentInMessageActionRow, type APIEmbed
} from "discord.js";
import {
    COSMETICS, ENGAGEMENT_COSMETIC_MILESTONES, getCosmetic, getCosmeticPrice, getNextEngagementCosmeticMilestone, MAX_SHOWCASE_BADGES,
    type CosmeticItem, type CosmeticKind, type CosmeticState, type ProfilePreferences
} from "../game/cosmetics";
import {
    MAX_FEATURED_ACHIEVEMENTS, MAX_PROFILE_BIO_LENGTH, type PlayerIdentityState
} from "../game/profileIdentity";
import type { PlayerProgressionState } from "../game/playerProgression";

export const PROFILE_PAGES = {
    overview: { label: "Overview", emoji: "🪪", description: "Identity, theme, title, and showcase" },
    progression: { label: "Progression", emoji: "📊", description: "XP, levels, roles, and PMC progress" },
    achievements: { label: "Achievements", emoji: "🏆", description: "Earned awards and next targets" },
    collections: { label: "Collections", emoji: "🎒", description: "Cosmetics, crates, boss hearts, player card" },
    activity: { label: "Activity", emoji: "⏱️", description: "Voice, streaks, raids, and games" },
    support: { label: "Support", emoji: "⭐", description: "Ticket ratings, response performance, and support reputation" },
    preferences: { label: "Preferences", emoji: "⚙️", description: "Notifications and profile visibility" }
} as const;
export type ProfilePage = keyof typeof PROFILE_PAGES;

export const PROFILE_IDS = {
    page: "profile:page",
    shop: "profile:shop",
    shopKind: "profile:shopkind",
    buy: "profile:buy",
    equip: "profile:equip",
    pref: "profile:pref",
    editIdentity: "profile:identity",
    identityModal: "profile:identity_modal",
    bioInput: "profile_bio",
    featureAchievements: "profile:feature_achievements",
    achievementPage: "profile:achievement_page"
} as const;

export type ProfileSnapshot = {
    userId: string;
    username: string;
    avatarUrl: string | null;
    cosmetics: CosmeticState;
    identity?: PlayerIdentityState;
    progression?: PlayerProgressionState;
    preferences: ProfilePreferences;
    xp: number;
    level: number;
    xpBar: string;
    xpRole: string;
    prestigeLabel: string;
    fnTokens: number;
    bankTokens: number;
    pmcLevel: number;
    pmcXp: number;
    pmcRaids: number;
    pmcRaidWins: number;
    pmcBossKills: number;
    voiceMultiplier: 1 | 2;
    inVoice: boolean;
    voiceTime: string;
    dailyStreak: number;
    lastXpAt: number;
    achievementTitle: string | null;
    xpAchievements: { earned: string[]; total: number; next: string | null };
    voiceAchievements: { earned: string[]; total: number; next: string | null };
    messageAchievements?: { earned: string[]; total: number; next: string | null };
    achievementShowcase?: {
        featured: string[];
        favorite: string | null;
        rarest: string | null;
        newest: string | null;
        earned: number;
        total: number;
        percentage: number;
        available: Array<{ id: string; title: string }>;
    };
    supportStats?: {
        averageRating: number | null;
        ticketsResolved: number;
        approval: number;
        rank: string;
        responseTime: string;
        fiveStarStreak: number;
        ratingBreakdown: [number, number, number, number, number];
        reputation: { lifetime: number; weekly: number; monthly: number; seasonal: number };
        recentReviews: Array<{ rating: number; comment: string; at: number }>;
    };
    recentAchievements: string[];
    latestCrate: { name: string; xp: number; claimedAt: number; color: number } | null;
    nextCrateAt: number | null;
    bossHearts: string[];
    checkpoint: { rating: number; tier: string; url: string | null } | null;
    games: { played: number; wins: number; losses: number; net: number };
    cosmeticShopEnabled: boolean;
    priceMultiplier: number;
};

const rel = (ms: number) => `<t:${Math.floor(ms / 1000)}:R>`;

export function getThemeColor(state: CosmeticState): number {
    return getCosmetic(state.themeId)?.color ?? 0x9b59b6;
}

export function formatShowcase(state: CosmeticState): string {
    const badges = state.badgeIds.map(id => getCosmetic(id)).filter(Boolean).map(item =>
        `${item!.id === "badge_fnt_architect_crown" ? "✦ " : ""}${item!.emoji} ${item!.name}${item!.id === "badge_fnt_architect_crown" ? " ✦" : ""}`);
    return badges.length ? badges.join("  •  ") : "No badges showcased";
}

function header(snapshot: ProfileSnapshot, page: ProfilePage): EmbedBuilder {
    const title = getCosmetic(snapshot.cosmetics.titleId);
    const embed = new EmbedBuilder()
        .setColor(getThemeColor(snapshot.cosmetics))
        .setAuthor({ name: `${snapshot.username}${title ? ` • ${title.text}` : ""}`, ...(snapshot.avatarUrl ? { iconURL: snapshot.avatarUrl } : {}) })
        .setTitle(`${PROFILE_PAGES[page].emoji} FNTCORD Profile • ${PROFILE_PAGES[page].label}`)
        .setFooter({ text: `FNTCORD • ${getCosmetic(snapshot.cosmetics.themeId)?.name || "FNT Signature Purple"} • Bot-tracked / Arena self-reported` })
        .setTimestamp();
    if (snapshot.avatarUrl) embed.setThumbnail(snapshot.avatarUrl);
    return embed;
}

export function buildProfileEmbed(snapshot: ProfileSnapshot, page: ProfilePage, progressionEmbed?: APIEmbed): APIEmbed {
    if (page === "progression" && progressionEmbed) {
        const base = header(snapshot, page).toJSON();
        return { ...progressionEmbed, color: base.color, author: base.author, title: base.title, footer: base.footer };
    }
    const embed = header(snapshot, page);
    switch (page) {
        case "overview":
            embed.setDescription([
                `<@${snapshot.userId}>`,
                snapshot.identity?.bio || "No biography set.",
                `**Showcase:** ${formatShowcase(snapshot.cosmetics)}`,
                (() => {
                    const loadout = (["card", "border", "effect", "nameplate", "decoration"] as CosmeticKind[])
                        .map(kind => getCosmetic(snapshot.cosmetics.loadout[kind]))
                        .filter(Boolean)
                        .map(item => `${item!.emoji ? `${item!.emoji} ` : ""}${item!.name}`);
                    return loadout.length ? `**Signature Loadout:** ${loadout.join(" • ")}` : "";
                })()
            ].join("\n")).addFields(
                { name: "Engagement", value: `Level **${snapshot.level}** • **${snapshot.xp.toLocaleString()} XP**\n${snapshot.xpBar}\nRole: **${snapshot.xpRole}**`, inline: false },
                { name: "Voice", value: snapshot.inVoice ? `In VC • **${snapshot.voiceMultiplier}x XP**` : "Not in VC • 1x", inline: true },
                { name: "FN Token$", value: `Wallet **${snapshot.fnTokens.toLocaleString()}**\nBank **${snapshot.bankTokens.toLocaleString()}**`, inline: true },
                { name: "PMC", value: `Level **${snapshot.pmcLevel}** • ${snapshot.pmcRaids} raids`, inline: true },
                {
                    name: "Arena Rating",
                    value: snapshot.checkpoint && snapshot.preferences.showCheckpointRating
                        ? `**${snapshot.checkpoint.rating}/100** • ${snapshot.checkpoint.tier} • Self-reported${snapshot.checkpoint.url ? ` • [Card](${snapshot.checkpoint.url})` : ""}`
                        : snapshot.checkpoint ? "Hidden by player" : "No card yet",
                    inline: true
                },
                { name: "Prestige", value: snapshot.prestigeLabel, inline: true },
                { name: "Achievement Title", value: snapshot.achievementTitle || "None equipped", inline: true },
                {
                    name: "Community Identity",
                    value: `Reputation **${snapshot.progression?.reputation ?? 0}** • Community score **${snapshot.progression?.communityScore ?? 0}**\nAchievement points **${snapshot.progression?.achievementPoints ?? 0}**`,
                    inline: false
                },
                {
                    name: "Holographic Progress",
                    value: (() => {
                        const xp = snapshot.progression?.lifetime.engagementXp ?? 0;
                        const milestones = ENGAGEMENT_COSMETIC_MILESTONES;
                        const unlocked = milestones.filter(threshold => threshold <= xp).length;
                        const next = getNextEngagementCosmeticMilestone(xp);
                        return next
                            ? `Chat + voice XP: **${xp.toLocaleString()}**\nMilestones: **${unlocked}/${milestones.length}** • ${Math.max(0, next.threshold - xp).toLocaleString()} XP to **${next.items.map(item => item.name).join(" / ")}**`
                            : `Chat + voice XP: **${xp.toLocaleString()}**\nAll **${milestones.length}** holographic milestones unlocked.`;
                    })(),
                    inline: false
                },
                {
                    name: "Featured Achievements",
                    value: snapshot.achievementShowcase?.featured.slice(0, 5).join(" • ") || "No achievements featured yet",
                    inline: false
                }
            );
            break;
        case "achievements":
            embed.addFields(
                { name: `XP Awards (${snapshot.xpAchievements.earned.length}/${snapshot.xpAchievements.total})`, value: snapshot.xpAchievements.earned.slice(-8).join("\n") || "None yet", inline: true },
                { name: `Voice Awards (${snapshot.voiceAchievements.earned.length}/${snapshot.voiceAchievements.total})`, value: snapshot.voiceAchievements.earned.slice(-8).join("\n") || "None yet", inline: true },
                ...(snapshot.messageAchievements ? [{ name: `Message Awards (${snapshot.messageAchievements.earned.length}/${snapshot.messageAchievements.total})`, value: snapshot.messageAchievements.earned.slice(-8).join("\n") || "None yet", inline: true }] : []),
                { name: "Next Targets", value: [snapshot.xpAchievements.next, snapshot.voiceAchievements.next, snapshot.messageAchievements?.next].filter(Boolean).join("\n") || "Every tracked award earned", inline: false },
                { name: "Recent", value: snapshot.recentAchievements.slice(-5).reverse().join("\n") || "No achievements yet", inline: false }
                ,
                {
                    name: "Completion",
                    value: snapshot.achievementShowcase
                        ? `${snapshot.achievementShowcase.earned}/${snapshot.achievementShowcase.total} • **${snapshot.achievementShowcase.percentage.toFixed(1)}%**`
                        : "No achievement catalog data",
                    inline: true
                },
                {
                    name: "Highlights",
                    value: snapshot.achievementShowcase
                        ? `Favorite: **${snapshot.achievementShowcase.favorite || "None"}**\nRarest: **${snapshot.achievementShowcase.rarest || "None"}**\nNewest: **${snapshot.achievementShowcase.newest || "None"}**`
                        : "No highlights",
                    inline: true
                },
                {
                    name: "Featured",
                    value: snapshot.achievementShowcase?.featured.join("\n") || "Choose up to 10 achievements below.",
                    inline: false
                }
            );
            break;
        case "collections": {
            const owned = (kind: CosmeticKind) => COSMETICS.filter(item => item.kind === kind && snapshot.cosmetics.owned.includes(item.id));
            const total = (kind: CosmeticKind) => COSMETICS.filter(item => item.kind === kind).length;
            embed.addFields(
                { name: `Themes (${owned("theme").length}/${total("theme")})`, value: owned("theme").map(item => `${item.id === snapshot.cosmetics.themeId ? "▶ " : ""}${item.name}`).join("\n"), inline: true },
                { name: `Titles (${owned("title").length}/${total("title")})`, value: owned("title").map(item => `${item.id === snapshot.cosmetics.titleId ? "▶ " : ""}${item.name}`).join("\n") || "None", inline: true },
                { name: `Badges (${owned("badge").length}/${total("badge")})`, value: owned("badge").map(item => `${item.emoji} ${item.name}${snapshot.cosmetics.badgeIds.includes(item.id) ? " ★" : ""}`).join("\n") || "None", inline: true },
                ...(["card", "background", "border", "nameplate", "effect", "decoration", "emoji"] as CosmeticKind[]).map(kind => ({
                    name: `${KIND_LABEL[kind]} (${owned(kind).length}/${total(kind)})`,
                    value: owned(kind).map(item => `${snapshot.cosmetics.loadout[kind] === item.id || snapshot.cosmetics.emojiIds.includes(item.id) ? "▶ " : ""}${item.emoji || ""} ${item.name}`.trim()).join("\n").slice(0, 1024) || "None",
                    inline: true
                })),
                {
                    name: "Latest XP Crate",
                    value: snapshot.latestCrate
                        ? `**${snapshot.latestCrate.name}** • +${snapshot.latestCrate.xp.toLocaleString()} XP • ${rel(snapshot.latestCrate.claimedAt)}`
                        : "No crate opened yet",
                    inline: false
                },
                { name: "Next Crate", value: snapshot.nextCrateAt && snapshot.nextCrateAt > Date.now() ? rel(snapshot.nextCrateAt) : "Ready now", inline: true },
                { name: `Boss Hearts (${snapshot.bossHearts.length})`, value: snapshot.bossHearts.slice(0, 10).join(", ") || "None", inline: true },
                {
                    name: "Arena Player Card",
                    value: snapshot.checkpoint && snapshot.preferences.showCheckpointRating
                        ? `**${snapshot.checkpoint.rating}/100** ${snapshot.checkpoint.tier} / Self-reported${snapshot.checkpoint.url ? `\n[Open card](${snapshot.checkpoint.url})` : ""}`
                        : snapshot.checkpoint ? "Hidden by player" : "Not created",
                    inline: true
                }
            );
            break;
        }
        case "activity":
            embed.addFields(
                { name: "Voice", value: `Tracked: **${snapshot.voiceTime}**\nNow: ${snapshot.inVoice ? `**${snapshot.voiceMultiplier}x** live` : "Offline"}`, inline: true },
                { name: "Streaks", value: `Daily: **${snapshot.dailyStreak}**\nLast XP: ${snapshot.lastXpAt ? rel(snapshot.lastXpAt) : "Never"}`, inline: true },
                { name: "Raids", value: `Raids **${snapshot.pmcRaids}** • Wins **${snapshot.pmcRaidWins}**\nBoss kills **${snapshot.pmcBossKills}** • PMC XP **${snapshot.pmcXp.toLocaleString()}**`, inline: false },
                { name: "Games", value: `Sessions **${snapshot.games.played}** • W/L **${snapshot.games.wins}/${snapshot.games.losses}**\nNet **${snapshot.games.net >= 0 ? "+" : ""}${snapshot.games.net.toLocaleString()}** FN Token$`, inline: false },
                {
                    name: "This Week",
                    value: snapshot.progression
                        ? `XP **${snapshot.progression.weekly.xp.toLocaleString()}** • Messages **${snapshot.progression.weekly.messages.toLocaleString()}**\nVoice **${snapshot.progression.weekly.voiceMinutes.toLocaleString()} min** • Events **${snapshot.progression.weekly.communityEvents.toLocaleString()}**`
                        : "No activity recorded yet",
                    inline: false
                },
                {
                    name: "Season",
                    value: snapshot.progression?.seasonal.seasonId
                        ? `**${snapshot.progression.seasonal.seasonId}** • ${snapshot.progression.seasonal.xp.toLocaleString()} XP • ${snapshot.progression.seasonal.achievementPoints.toLocaleString()} AP`
                        : "No active season",
                    inline: true
                }
            );
            break;
        case "preferences":
            embed.setDescription("Only you can change these. Changes apply instantly.").addFields(
                { name: "2x Voice XP DM", value: snapshot.preferences.doubleXpDm ? "✅ On" : "❌ Off", inline: true },
                { name: "Show Arena Rating", value: snapshot.preferences.showCheckpointRating ? "✅ On" : "❌ Off", inline: true }
            );
            break;
        case "support":
            if (!snapshot.supportStats) {
                embed.setDescription("Support statistics are available only to official Ticket Handlers.");
                break;
            }
            embed.setDescription([
                "━━━━━━━━━━━━ Support Statistics ━━━━━━━━━━━━",
                `**Average Rating** ${"⭐".repeat(Math.round(snapshot.supportStats.averageRating || 0))} ${snapshot.supportStats.averageRating?.toFixed(2) || "No ratings"}`,
                `**Tickets Resolved** ${snapshot.supportStats.ticketsResolved.toLocaleString()}`,
                `**Community Approval** ${snapshot.supportStats.approval}%`,
                `**Current Support Rank** ${snapshot.supportStats.rank}`,
                `**Average Response Time** ${snapshot.supportStats.responseTime}`,
                `**Current Five-Star Streak** ${snapshot.supportStats.fiveStarStreak}`,
                `**Reputation** Lifetime ${snapshot.supportStats.reputation.lifetime.toLocaleString()} • Weekly ${snapshot.supportStats.reputation.weekly.toLocaleString()} • Monthly ${snapshot.supportStats.reputation.monthly.toLocaleString()} • Seasonal ${snapshot.supportStats.reputation.seasonal.toLocaleString()}`,
                "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
            ].join("\n")).addFields(
                {
                    name: "Rating Breakdown",
                    value: snapshot.supportStats.ratingBreakdown.map((count, index) =>
                        `${"⭐".repeat(5 - index)} **${count.toLocaleString()}**`).join("\n"),
                    inline: false
                },
                {
                    name: "Recent Reviews",
                    value: snapshot.supportStats.recentReviews.length
                        ? snapshot.supportStats.recentReviews.map(review =>
                            `${"★".repeat(review.rating)}${"☆".repeat(5 - review.rating)} "${review.comment || "No written review"}"`).join("\n").slice(0, 1024)
                        : "No reviews yet.",
                    inline: false
                }
            );
            break;
        default:
            break;
    }
    return embed.toJSON();
}

type Row = APIActionRowComponent<APIComponentInMessageActionRow>;

export const ACHIEVEMENTS_PER_PAGE = 25;

export function mergeFeaturedAchievements(current: string[], pageIds: string[], selected: string[]): string[] | null {
    const pageSet = new Set(pageIds);
    if (new Set(selected).size !== selected.length || selected.some(id => !pageSet.has(id))) return null;
    const selectedSet = new Set(selected);
    const merged = [...current.filter(id => !pageSet.has(id) || selectedSet.has(id)),
        ...selected.filter(id => !current.includes(id))];
    return merged.length <= MAX_FEATURED_ACHIEVEMENTS ? merged : null;
}

export function buildProfileComponents(snapshot: ProfileSnapshot, page: ProfilePage, viewerId: string, achievementPage = 0): Row[] {
    const rows: Row[] = [
        new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(new StringSelectMenuBuilder()
            .setCustomId(`${PROFILE_IDS.page}:${snapshot.userId}`)
            .setPlaceholder("Profile section")
            .addOptions(Object.entries(PROFILE_PAGES)
                .filter(([key]) => key !== "support" || Boolean(snapshot.supportStats))
                .map(([key, value]) => ({
                label: value.label, value: key, emoji: value.emoji, description: value.description, default: key === page
            })))).toJSON()
    ];
    if (page === "preferences" && viewerId === snapshot.userId) {
        rows.push(new ActionRowBuilder<ButtonBuilder>().addComponents(
            new ButtonBuilder().setCustomId(`${PROFILE_IDS.pref}:doubleXpDm:${snapshot.userId}`).setLabel(`2x DM: ${snapshot.preferences.doubleXpDm ? "On" : "Off"}`)
                .setStyle(snapshot.preferences.doubleXpDm ? ButtonStyle.Success : ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId(`${PROFILE_IDS.pref}:showCheckpointRating:${snapshot.userId}`).setLabel(`Arena rating: ${snapshot.preferences.showCheckpointRating ? "Shown" : "Hidden"}`)
                .setStyle(snapshot.preferences.showCheckpointRating ? ButtonStyle.Success : ButtonStyle.Secondary)
        ).toJSON());
    }
    if (page === "achievements" && viewerId === snapshot.userId && snapshot.achievementShowcase?.available.length) {
        const available = snapshot.achievementShowcase.available;
        const pageCount = Math.ceil(available.length / ACHIEVEMENTS_PER_PAGE);
        const currentPage = Math.max(0, Math.min(Math.floor(achievementPage), pageCount - 1));
        const pageItems = available.slice(currentPage * ACHIEVEMENTS_PER_PAGE, (currentPage + 1) * ACHIEVEMENTS_PER_PAGE);
        rows.push(new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
            new StringSelectMenuBuilder()
                .setCustomId(`${PROFILE_IDS.featureAchievements}:${snapshot.userId}:${currentPage}`)
                .setPlaceholder(`Feature up to 10 achievements (${currentPage + 1}/${pageCount})`)
                .setMinValues(0)
                .setMaxValues(Math.min(MAX_FEATURED_ACHIEVEMENTS, pageItems.length))
                .addOptions(pageItems.map(item => ({
                    label: item.title.slice(0, 100),
                    value: item.id,
                    default: snapshot.identity?.showcase.achievementIds.includes(item.id) || false
                })))
        ).toJSON());
        if (pageCount > 1) {
            rows.push(new ActionRowBuilder<ButtonBuilder>().addComponents(
                new ButtonBuilder().setCustomId(`${PROFILE_IDS.achievementPage}:${snapshot.userId}:${currentPage - 1}`)
                    .setLabel("Previous achievements").setStyle(ButtonStyle.Secondary).setDisabled(currentPage === 0),
                new ButtonBuilder().setCustomId(`${PROFILE_IDS.achievementPage}:${snapshot.userId}:${currentPage + 1}`)
                    .setLabel("Next achievements").setStyle(ButtonStyle.Secondary).setDisabled(currentPage === pageCount - 1)
            ).toJSON());
        }
    }
    if ((page === "overview" || page === "collections" || page === "progression") && snapshot.cosmeticShopEnabled) {
        rows.push(new ActionRowBuilder<ButtonBuilder>().addComponents(
            new ButtonBuilder().setCustomId(PROFILE_IDS.shop).setLabel("Cosmetic Shop").setEmoji("🛍️").setStyle(ButtonStyle.Primary)
        ).toJSON());
    }
    if (page === "overview" && viewerId === snapshot.userId) {
        rows.push(new ActionRowBuilder<ButtonBuilder>().addComponents(
            new ButtonBuilder().setCustomId(PROFILE_IDS.editIdentity).setLabel("Edit Profile Bio").setEmoji("✏️").setStyle(ButtonStyle.Secondary)
        ).toJSON());
    }
    return rows;
}

const KIND_LABEL: Record<CosmeticKind, string> = {
    theme: "Themes", background: "Backgrounds", border: "Borders", badge: "Badges",
    title: "Titles", nameplate: "Nameplates", emoji: "Emojis", effect: "Effects",
    decoration: "Decorations", card: "Cards"
};
/** Ephemeral shop view for the clicking member; purchases are cosmetic only. */
export function buildShopPayload(state: CosmeticState, fnTokens: number, kind: CosmeticKind, multiplier: number): { embeds: APIEmbed[]; components: Row[] } {
    const items = COSMETICS.filter(item => item.kind === kind);
    const embed = new EmbedBuilder()
        .setColor(getThemeColor(state))
        .setTitle(`🛍️ FNTCORD Cosmetic Shop • ${KIND_LABEL[kind]}`)
        .setDescription([
            "Cosmetic only — no XP, raid, or game advantage.",
            `Wallet: **${fnTokens.toLocaleString()} FN Token$**`,
            kind === "badge" ? `Showcase up to **${MAX_SHOWCASE_BADGES}** badges on your profile.`
                : kind === "emoji" ? "Equip a personal emoji loadout from owned collectibles." : ""
        ].filter(Boolean).join("\n"))
        .addFields({
            name: KIND_LABEL[kind],
            value: items.map(item => {
                const owned = state.owned.includes(item.id);
                const equipped = item.id === state.themeId || item.id === state.titleId
                    || state.badgeIds.includes(item.id) || state.emojiIds.includes(item.id)
                    || state.loadout[item.kind] === item.id;
                const rarity = item.rarity || "common";
                const price = getCosmeticPrice(item, multiplier);
                const availability = owned ? (equipped ? "✅ Equipped" : "Owned")
                    : item.unlock === "engagement" && item.engagementXp
                        ? `🔒 ${item.engagementXp.toLocaleString()} chat + voice XP`
                        : item.unlock && item.unlock !== "shop"
                            ? `🔒 ${item.unlock}`
                            : `${price.toLocaleString()} FN Token$`;
                return `${item.emoji ? `${item.emoji} ` : ""}**${item.name}** — ${availability}\n-# ${rarity.toUpperCase()} • ${item.description}`;
            }).join("\n").slice(0, 1024)
        });
    const buyable = items.filter(item => !state.owned.includes(item.id) && (!item.unlock || item.unlock === "shop"));
    const owned = items.filter(item => state.owned.includes(item.id));
    const rows: Row[] = [
        new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(new StringSelectMenuBuilder()
            .setCustomId(`${PROFILE_IDS.shopKind}:category`)
            .setPlaceholder(KIND_LABEL[kind])
            .addOptions((Object.keys(KIND_LABEL) as CosmeticKind[]).map(key => ({
                label: KIND_LABEL[key],
                value: key,
                default: key === kind
            })))).toJSON()
    ];
    if (buyable.length) {
        rows.push(new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(new StringSelectMenuBuilder()
            .setCustomId(`${PROFILE_IDS.buy}:${kind}`).setPlaceholder("Buy a cosmetic")
            .addOptions(buyable.map(item => ({
                label: `${item.emoji ? `${item.emoji} ` : ""}${item.name} — ${getCosmeticPrice(item, multiplier).toLocaleString()}`.slice(0, 100),
                value: item.id, description: item.description.slice(0, 100)
            })))).toJSON());
    }
    if (owned.length) {
        const ownedPages: CosmeticItem[][] = [];
        for (let index = 0; index < owned.length; index += 25) ownedPages.push(owned.slice(index, index + 25));
        for (const [page, items] of ownedPages.slice(0, 2).entries()) {
            rows.push(new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(new StringSelectMenuBuilder()
                .setCustomId(`${PROFILE_IDS.equip}:${kind}:${page}`)
                .setPlaceholder(kind === "badge"
                    ? `Showcase badge page ${page + 1}/${ownedPages.length}`
                    : kind === "title" ? "Equip or remove a title" : "Equip a theme")
                .addOptions(items.map(item => ({
                    label: `${item.emoji ? `${item.emoji} ` : ""}${item.name}`.slice(0, 100),
                    value: item.id
                })))).toJSON());
        }
    }
    return { embeds: [embed.toJSON()], components: rows };
}

export function buildIdentityModal(identity: PlayerIdentityState | undefined) {
    return new ModalBuilder()
        .setCustomId(PROFILE_IDS.identityModal)
        .setTitle("Customize Your FNT Profile")
        .addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(
            new TextInputBuilder()
                .setCustomId(PROFILE_IDS.bioInput)
                .setLabel("Profile biography")
                .setStyle(TextInputStyle.Paragraph)
                .setRequired(false)
                .setMaxLength(MAX_PROFILE_BIO_LENGTH)
                .setValue(identity?.bio || "")
        ));
}
