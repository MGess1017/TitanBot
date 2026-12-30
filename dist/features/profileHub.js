"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ACHIEVEMENTS_PER_PAGE = exports.PROFILE_IDS = exports.PROFILE_PAGES = void 0;
exports.getThemeColor = getThemeColor;
exports.formatShowcase = formatShowcase;
exports.buildProfileEmbed = buildProfileEmbed;
exports.mergeFeaturedAchievements = mergeFeaturedAchievements;
exports.buildProfileComponents = buildProfileComponents;
exports.buildShopPayload = buildShopPayload;
exports.buildIdentityModal = buildIdentityModal;
const discord_js_1 = require("discord.js");
const cosmetics_1 = require("../game/cosmetics");
const profileIdentity_1 = require("../game/profileIdentity");
exports.PROFILE_PAGES = {
    overview: { label: "Overview", emoji: "🪪", description: "Identity, theme, title, and showcase" },
    progression: { label: "Progression", emoji: "📊", description: "XP, levels, roles, and PMC progress" },
    achievements: { label: "Achievements", emoji: "🏆", description: "Earned awards and next targets" },
    collections: { label: "Collections", emoji: "🎒", description: "Cosmetics, crates, boss hearts, player card" },
    activity: { label: "Activity", emoji: "⏱️", description: "Voice, streaks, raids, and games" },
    support: { label: "Support", emoji: "⭐", description: "Ticket ratings, response performance, and support reputation" },
    preferences: { label: "Preferences", emoji: "⚙️", description: "Notifications and profile visibility" }
};
exports.PROFILE_IDS = {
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
};
const rel = (ms) => `<t:${Math.floor(ms / 1000)}:R>`;
function getThemeColor(state) {
    return (0, cosmetics_1.getCosmetic)(state.themeId)?.color ?? 0x9b59b6;
}
function formatShowcase(state) {
    const badges = state.badgeIds.map(id => (0, cosmetics_1.getCosmetic)(id)).filter(Boolean).map(item => `${item.id === "badge_fnt_architect_crown" ? "✦ " : ""}${item.emoji} ${item.name}${item.id === "badge_fnt_architect_crown" ? " ✦" : ""}`);
    return badges.length ? badges.join("  •  ") : "No badges showcased";
}
function header(snapshot, page) {
    const title = (0, cosmetics_1.getCosmetic)(snapshot.cosmetics.titleId);
    const embed = new discord_js_1.EmbedBuilder()
        .setColor(getThemeColor(snapshot.cosmetics))
        .setAuthor({ name: `${snapshot.username}${title ? ` • ${title.text}` : ""}`, ...(snapshot.avatarUrl ? { iconURL: snapshot.avatarUrl } : {}) })
        .setTitle(`${exports.PROFILE_PAGES[page].emoji} FNTCORD Profile • ${exports.PROFILE_PAGES[page].label}`)
        .setFooter({ text: `FNTCORD • ${(0, cosmetics_1.getCosmetic)(snapshot.cosmetics.themeId)?.name || "FNT Signature Purple"} • Bot-tracked / Arena self-reported` })
        .setTimestamp();
    if (snapshot.avatarUrl)
        embed.setThumbnail(snapshot.avatarUrl);
    return embed;
}
function buildProfileEmbed(snapshot, page, progressionEmbed) {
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
                    const loadout = ["card", "border", "effect", "nameplate", "decoration"]
                        .map(kind => (0, cosmetics_1.getCosmetic)(snapshot.cosmetics.loadout[kind]))
                        .filter(Boolean)
                        .map(item => `${item.emoji ? `${item.emoji} ` : ""}${item.name}`);
                    return loadout.length ? `**Signature Loadout:** ${loadout.join(" • ")}` : "";
                })()
            ].join("\n")).addFields({ name: "Engagement", value: `Level **${snapshot.level}** • **${snapshot.xp.toLocaleString()} XP**\n${snapshot.xpBar}\nRole: **${snapshot.xpRole}**`, inline: false }, { name: "Voice", value: snapshot.inVoice ? `In VC • **${snapshot.voiceMultiplier}x XP**` : "Not in VC • 1x", inline: true }, { name: "FN Token$", value: `Wallet **${snapshot.fnTokens.toLocaleString()}**\nBank **${snapshot.bankTokens.toLocaleString()}**`, inline: true }, { name: "PMC", value: `Level **${snapshot.pmcLevel}** • ${snapshot.pmcRaids} raids`, inline: true }, {
                name: "Arena Rating",
                value: snapshot.checkpoint && snapshot.preferences.showCheckpointRating
                    ? `**${snapshot.checkpoint.rating}/100** • ${snapshot.checkpoint.tier} • Self-reported${snapshot.checkpoint.url ? ` • [Card](${snapshot.checkpoint.url})` : ""}`
                    : snapshot.checkpoint ? "Hidden by player" : "No card yet",
                inline: true
            }, { name: "Prestige", value: snapshot.prestigeLabel, inline: true }, { name: "Achievement Title", value: snapshot.achievementTitle || "None equipped", inline: true }, {
                name: "Community Identity",
                value: `Reputation **${snapshot.progression?.reputation ?? 0}** • Community score **${snapshot.progression?.communityScore ?? 0}**\nAchievement points **${snapshot.progression?.achievementPoints ?? 0}**`,
                inline: false
            }, {
                name: "Holographic Progress",
                value: (() => {
                    const xp = snapshot.progression?.lifetime.engagementXp ?? 0;
                    const milestones = cosmetics_1.ENGAGEMENT_COSMETIC_MILESTONES;
                    const unlocked = milestones.filter(threshold => threshold <= xp).length;
                    const next = (0, cosmetics_1.getNextEngagementCosmeticMilestone)(xp);
                    return next
                        ? `Chat + voice XP: **${xp.toLocaleString()}**\nMilestones: **${unlocked}/${milestones.length}** • ${Math.max(0, next.threshold - xp).toLocaleString()} XP to **${next.items.map(item => item.name).join(" / ")}**`
                        : `Chat + voice XP: **${xp.toLocaleString()}**\nAll **${milestones.length}** holographic milestones unlocked.`;
                })(),
                inline: false
            }, {
                name: "Featured Achievements",
                value: snapshot.achievementShowcase?.featured.slice(0, 5).join(" • ") || "No achievements featured yet",
                inline: false
            });
            break;
        case "achievements":
            embed.addFields({ name: `XP Awards (${snapshot.xpAchievements.earned.length}/${snapshot.xpAchievements.total})`, value: snapshot.xpAchievements.earned.slice(-8).join("\n") || "None yet", inline: true }, { name: `Voice Awards (${snapshot.voiceAchievements.earned.length}/${snapshot.voiceAchievements.total})`, value: snapshot.voiceAchievements.earned.slice(-8).join("\n") || "None yet", inline: true }, ...(snapshot.messageAchievements ? [{ name: `Message Awards (${snapshot.messageAchievements.earned.length}/${snapshot.messageAchievements.total})`, value: snapshot.messageAchievements.earned.slice(-8).join("\n") || "None yet", inline: true }] : []), { name: "Next Targets", value: [snapshot.xpAchievements.next, snapshot.voiceAchievements.next, snapshot.messageAchievements?.next].filter(Boolean).join("\n") || "Every tracked award earned", inline: false }, { name: "Recent", value: snapshot.recentAchievements.slice(-5).reverse().join("\n") || "No achievements yet", inline: false }, {
                name: "Completion",
                value: snapshot.achievementShowcase
                    ? `${snapshot.achievementShowcase.earned}/${snapshot.achievementShowcase.total} • **${snapshot.achievementShowcase.percentage.toFixed(1)}%**`
                    : "No achievement catalog data",
                inline: true
            }, {
                name: "Highlights",
                value: snapshot.achievementShowcase
                    ? `Favorite: **${snapshot.achievementShowcase.favorite || "None"}**\nRarest: **${snapshot.achievementShowcase.rarest || "None"}**\nNewest: **${snapshot.achievementShowcase.newest || "None"}**`
                    : "No highlights",
                inline: true
            }, {
                name: "Featured",
                value: snapshot.achievementShowcase?.featured.join("\n") || "Choose up to 10 achievements below.",
                inline: false
            });
            break;
        case "collections": {
            const owned = (kind) => cosmetics_1.COSMETICS.filter(item => item.kind === kind && snapshot.cosmetics.owned.includes(item.id));
            const total = (kind) => cosmetics_1.COSMETICS.filter(item => item.kind === kind).length;
            embed.addFields({ name: `Themes (${owned("theme").length}/${total("theme")})`, value: owned("theme").map(item => `${item.id === snapshot.cosmetics.themeId ? "▶ " : ""}${item.name}`).join("\n"), inline: true }, { name: `Titles (${owned("title").length}/${total("title")})`, value: owned("title").map(item => `${item.id === snapshot.cosmetics.titleId ? "▶ " : ""}${item.name}`).join("\n") || "None", inline: true }, { name: `Badges (${owned("badge").length}/${total("badge")})`, value: owned("badge").map(item => `${item.emoji} ${item.name}${snapshot.cosmetics.badgeIds.includes(item.id) ? " ★" : ""}`).join("\n") || "None", inline: true }, ...["card", "background", "border", "nameplate", "effect", "decoration", "emoji"].map(kind => ({
                name: `${KIND_LABEL[kind]} (${owned(kind).length}/${total(kind)})`,
                value: owned(kind).map(item => `${snapshot.cosmetics.loadout[kind] === item.id || snapshot.cosmetics.emojiIds.includes(item.id) ? "▶ " : ""}${item.emoji || ""} ${item.name}`.trim()).join("\n").slice(0, 1024) || "None",
                inline: true
            })), {
                name: "Latest XP Crate",
                value: snapshot.latestCrate
                    ? `**${snapshot.latestCrate.name}** • +${snapshot.latestCrate.xp.toLocaleString()} XP • ${rel(snapshot.latestCrate.claimedAt)}`
                    : "No crate opened yet",
                inline: false
            }, { name: "Next Crate", value: snapshot.nextCrateAt && snapshot.nextCrateAt > Date.now() ? rel(snapshot.nextCrateAt) : "Ready now", inline: true }, { name: `Boss Hearts (${snapshot.bossHearts.length})`, value: snapshot.bossHearts.slice(0, 10).join(", ") || "None", inline: true }, {
                name: "Arena Player Card",
                value: snapshot.checkpoint && snapshot.preferences.showCheckpointRating
                    ? `**${snapshot.checkpoint.rating}/100** ${snapshot.checkpoint.tier} / Self-reported${snapshot.checkpoint.url ? `\n[Open card](${snapshot.checkpoint.url})` : ""}`
                    : snapshot.checkpoint ? "Hidden by player" : "Not created",
                inline: true
            });
            break;
        }
        case "activity":
            embed.addFields({ name: "Voice", value: `Tracked: **${snapshot.voiceTime}**\nNow: ${snapshot.inVoice ? `**${snapshot.voiceMultiplier}x** live` : "Offline"}`, inline: true }, { name: "Streaks", value: `Daily: **${snapshot.dailyStreak}**\nLast XP: ${snapshot.lastXpAt ? rel(snapshot.lastXpAt) : "Never"}`, inline: true }, { name: "Raids", value: `Raids **${snapshot.pmcRaids}** • Wins **${snapshot.pmcRaidWins}**\nBoss kills **${snapshot.pmcBossKills}** • PMC XP **${snapshot.pmcXp.toLocaleString()}**`, inline: false }, { name: "Games", value: `Sessions **${snapshot.games.played}** • W/L **${snapshot.games.wins}/${snapshot.games.losses}**\nNet **${snapshot.games.net >= 0 ? "+" : ""}${snapshot.games.net.toLocaleString()}** FN Token$`, inline: false }, {
                name: "This Week",
                value: snapshot.progression
                    ? `XP **${snapshot.progression.weekly.xp.toLocaleString()}** • Messages **${snapshot.progression.weekly.messages.toLocaleString()}**\nVoice **${snapshot.progression.weekly.voiceMinutes.toLocaleString()} min** • Events **${snapshot.progression.weekly.communityEvents.toLocaleString()}**`
                    : "No activity recorded yet",
                inline: false
            }, {
                name: "Season",
                value: snapshot.progression?.seasonal.seasonId
                    ? `**${snapshot.progression.seasonal.seasonId}** • ${snapshot.progression.seasonal.xp.toLocaleString()} XP • ${snapshot.progression.seasonal.achievementPoints.toLocaleString()} AP`
                    : "No active season",
                inline: true
            });
            break;
        case "preferences":
            embed.setDescription("Only you can change these. Changes apply instantly.").addFields({ name: "2x Voice XP DM", value: snapshot.preferences.doubleXpDm ? "✅ On" : "❌ Off", inline: true }, { name: "Show Arena Rating", value: snapshot.preferences.showCheckpointRating ? "✅ On" : "❌ Off", inline: true });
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
            ].join("\n")).addFields({
                name: "Rating Breakdown",
                value: snapshot.supportStats.ratingBreakdown.map((count, index) => `${"⭐".repeat(5 - index)} **${count.toLocaleString()}**`).join("\n"),
                inline: false
            }, {
                name: "Recent Reviews",
                value: snapshot.supportStats.recentReviews.length
                    ? snapshot.supportStats.recentReviews.map(review => `${"★".repeat(review.rating)}${"☆".repeat(5 - review.rating)} "${review.comment || "No written review"}"`).join("\n").slice(0, 1024)
                    : "No reviews yet.",
                inline: false
            });
            break;
        default:
            break;
    }
    return embed.toJSON();
}
exports.ACHIEVEMENTS_PER_PAGE = 25;
function mergeFeaturedAchievements(current, pageIds, selected) {
    const pageSet = new Set(pageIds);
    if (new Set(selected).size !== selected.length || selected.some(id => !pageSet.has(id)))
        return null;
    const selectedSet = new Set(selected);
    const merged = [...current.filter(id => !pageSet.has(id) || selectedSet.has(id)),
        ...selected.filter(id => !current.includes(id))];
    return merged.length <= profileIdentity_1.MAX_FEATURED_ACHIEVEMENTS ? merged : null;
}
function buildProfileComponents(snapshot, page, viewerId, achievementPage = 0) {
    const rows = [
        new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.StringSelectMenuBuilder()
            .setCustomId(`${exports.PROFILE_IDS.page}:${snapshot.userId}`)
            .setPlaceholder("Profile section")
            .addOptions(Object.entries(exports.PROFILE_PAGES)
            .filter(([key]) => key !== "support" || Boolean(snapshot.supportStats))
            .map(([key, value]) => ({
            label: value.label, value: key, emoji: value.emoji, description: value.description, default: key === page
        })))).toJSON()
    ];
    if (page === "preferences" && viewerId === snapshot.userId) {
        rows.push(new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.ButtonBuilder().setCustomId(`${exports.PROFILE_IDS.pref}:doubleXpDm:${snapshot.userId}`).setLabel(`2x DM: ${snapshot.preferences.doubleXpDm ? "On" : "Off"}`)
            .setStyle(snapshot.preferences.doubleXpDm ? discord_js_1.ButtonStyle.Success : discord_js_1.ButtonStyle.Secondary), new discord_js_1.ButtonBuilder().setCustomId(`${exports.PROFILE_IDS.pref}:showCheckpointRating:${snapshot.userId}`).setLabel(`Arena rating: ${snapshot.preferences.showCheckpointRating ? "Shown" : "Hidden"}`)
            .setStyle(snapshot.preferences.showCheckpointRating ? discord_js_1.ButtonStyle.Success : discord_js_1.ButtonStyle.Secondary)).toJSON());
    }
    if (page === "achievements" && viewerId === snapshot.userId && snapshot.achievementShowcase?.available.length) {
        const available = snapshot.achievementShowcase.available;
        const pageCount = Math.ceil(available.length / exports.ACHIEVEMENTS_PER_PAGE);
        const currentPage = Math.max(0, Math.min(Math.floor(achievementPage), pageCount - 1));
        const pageItems = available.slice(currentPage * exports.ACHIEVEMENTS_PER_PAGE, (currentPage + 1) * exports.ACHIEVEMENTS_PER_PAGE);
        rows.push(new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.StringSelectMenuBuilder()
            .setCustomId(`${exports.PROFILE_IDS.featureAchievements}:${snapshot.userId}:${currentPage}`)
            .setPlaceholder(`Feature up to 10 achievements (${currentPage + 1}/${pageCount})`)
            .setMinValues(0)
            .setMaxValues(Math.min(profileIdentity_1.MAX_FEATURED_ACHIEVEMENTS, pageItems.length))
            .addOptions(pageItems.map(item => ({
            label: item.title.slice(0, 100),
            value: item.id,
            default: snapshot.identity?.showcase.achievementIds.includes(item.id) || false
        })))).toJSON());
        if (pageCount > 1) {
            rows.push(new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.ButtonBuilder().setCustomId(`${exports.PROFILE_IDS.achievementPage}:${snapshot.userId}:${currentPage - 1}`)
                .setLabel("Previous achievements").setStyle(discord_js_1.ButtonStyle.Secondary).setDisabled(currentPage === 0), new discord_js_1.ButtonBuilder().setCustomId(`${exports.PROFILE_IDS.achievementPage}:${snapshot.userId}:${currentPage + 1}`)
                .setLabel("Next achievements").setStyle(discord_js_1.ButtonStyle.Secondary).setDisabled(currentPage === pageCount - 1)).toJSON());
        }
    }
    if ((page === "overview" || page === "collections" || page === "progression") && snapshot.cosmeticShopEnabled) {
        rows.push(new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.ButtonBuilder().setCustomId(exports.PROFILE_IDS.shop).setLabel("Cosmetic Shop").setEmoji("🛍️").setStyle(discord_js_1.ButtonStyle.Primary)).toJSON());
    }
    if (page === "overview" && viewerId === snapshot.userId) {
        rows.push(new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.ButtonBuilder().setCustomId(exports.PROFILE_IDS.editIdentity).setLabel("Edit Profile Bio").setEmoji("✏️").setStyle(discord_js_1.ButtonStyle.Secondary)).toJSON());
    }
    return rows;
}
const KIND_LABEL = {
    theme: "Themes", background: "Backgrounds", border: "Borders", badge: "Badges",
    title: "Titles", nameplate: "Nameplates", emoji: "Emojis", effect: "Effects",
    decoration: "Decorations", card: "Cards"
};
/** Ephemeral shop view for the clicking member; purchases are cosmetic only. */
function buildShopPayload(state, fnTokens, kind, multiplier) {
    const items = cosmetics_1.COSMETICS.filter(item => item.kind === kind);
    const embed = new discord_js_1.EmbedBuilder()
        .setColor(getThemeColor(state))
        .setTitle(`🛍️ FNTCORD Cosmetic Shop • ${KIND_LABEL[kind]}`)
        .setDescription([
        "Cosmetic only — no XP, raid, or game advantage.",
        `Wallet: **${fnTokens.toLocaleString()} FN Token$**`,
        kind === "badge" ? `Showcase up to **${cosmetics_1.MAX_SHOWCASE_BADGES}** badges on your profile.`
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
            const price = (0, cosmetics_1.getCosmeticPrice)(item, multiplier);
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
    const rows = [
        new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.StringSelectMenuBuilder()
            .setCustomId(`${exports.PROFILE_IDS.shopKind}:category`)
            .setPlaceholder(KIND_LABEL[kind])
            .addOptions(Object.keys(KIND_LABEL).map(key => ({
            label: KIND_LABEL[key],
            value: key,
            default: key === kind
        })))).toJSON()
    ];
    if (buyable.length) {
        rows.push(new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.StringSelectMenuBuilder()
            .setCustomId(`${exports.PROFILE_IDS.buy}:${kind}`).setPlaceholder("Buy a cosmetic")
            .addOptions(buyable.map(item => ({
            label: `${item.emoji ? `${item.emoji} ` : ""}${item.name} — ${(0, cosmetics_1.getCosmeticPrice)(item, multiplier).toLocaleString()}`.slice(0, 100),
            value: item.id, description: item.description.slice(0, 100)
        })))).toJSON());
    }
    if (owned.length) {
        const ownedPages = [];
        for (let index = 0; index < owned.length; index += 25)
            ownedPages.push(owned.slice(index, index + 25));
        for (const [page, items] of ownedPages.slice(0, 2).entries()) {
            rows.push(new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.StringSelectMenuBuilder()
                .setCustomId(`${exports.PROFILE_IDS.equip}:${kind}:${page}`)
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
function buildIdentityModal(identity) {
    return new discord_js_1.ModalBuilder()
        .setCustomId(exports.PROFILE_IDS.identityModal)
        .setTitle("Customize Your FNT Profile")
        .addComponents(new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.TextInputBuilder()
        .setCustomId(exports.PROFILE_IDS.bioInput)
        .setLabel("Profile biography")
        .setStyle(discord_js_1.TextInputStyle.Paragraph)
        .setRequired(false)
        .setMaxLength(profileIdentity_1.MAX_PROFILE_BIO_LENGTH)
        .setValue(identity?.bio || "")));
}
