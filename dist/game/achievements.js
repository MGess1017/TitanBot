"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ALL_ACHIEVEMENT_BY_ID = exports.ALL_ACHIEVEMENTS = exports.ACHIEVEMENT_BY_ID = exports.EXTENDED_ACHIEVEMENTS = exports.VOICE_ACHIEVEMENTS = exports.XP_ACHIEVEMENTS = void 0;
exports.getNewProgressAchievements = getNewProgressAchievements;
exports.getNewExtendedAchievements = getNewExtendedAchievements;
exports.getAchievementPointValue = getAchievementPointValue;
exports.XP_ACHIEVEMENTS = [
    { id: "xp_100", title: "First Signal", description: "Earn 100 engagement XP.", threshold: 100 },
    { id: "xp_500", title: "Comms Cadet", description: "Earn 500 engagement XP.", threshold: 500 },
    { id: "xp_1000", title: "Regular Transmitter", description: "Earn 1,000 engagement XP.", threshold: 1000 },
    { id: "xp_5000", title: "Signal Specialist", description: "Earn 5,000 engagement XP.", threshold: 5000 },
    { id: "xp_10000", title: "Field Voice", description: "Earn 10,000 engagement XP.", threshold: 10000 },
    { id: "xp_25000", title: "Rising Operator", description: "Earn 25,000 engagement XP.", threshold: 25000 },
    { id: "xp_50000", title: "Known Operator", description: "Earn 50,000 engagement XP.", threshold: 50000 },
    { id: "xp_100000", title: "Field Veteran", description: "Earn 100,000 engagement XP.", threshold: 100000 },
    { id: "xp_150000", title: "Trusted Scout", description: "Earn 150,000 engagement XP.", threshold: 150000 },
    { id: "xp_250000", title: "Elite Recruit", description: "Earn 250,000 engagement XP.", threshold: 250000 },
    { id: "xp_360000", title: "Recruit I", description: "Earn 360,000 engagement XP.", threshold: 360000 },
    { id: "xp_500000", title: "Vanguard", description: "Earn 500,000 engagement XP.", threshold: 500000 },
    { id: "xp_750000", title: "Ranger", description: "Earn 750,000 engagement XP.", threshold: 750000 },
    { id: "xp_1000000", title: "One Million", description: "Earn 1,000,000 engagement XP.", threshold: 1000000 },
    { id: "xp_1500000", title: "Striker", description: "Earn 1,500,000 engagement XP.", threshold: 1500000 },
    { id: "xp_2000000", title: "Sentinel", description: "Earn 2,000,000 engagement XP.", threshold: 2000000 },
    { id: "xp_2520000", title: "Titan Commander", description: "Earn 2,520,000 engagement XP.", threshold: 2520000 },
    { id: "xp_3000000", title: "First Contact", description: "Earn 3,000,000 engagement XP.", threshold: 3000000 },
    { id: "xp_5000000", title: "Apex Operator", description: "Earn 5,000,000 engagement XP.", threshold: 5000000 },
    { id: "xp_7000000", title: "Warden", description: "Earn 7,000,000 engagement XP.", threshold: 7000000 },
    { id: "xp_11000000", title: "Mythic", description: "Earn 11,000,000 engagement XP.", threshold: 11000000 },
    { id: "xp_15000000", title: "Ascendant", description: "Earn 15,000,000 engagement XP.", threshold: 15000000 },
    { id: "xp_19000000", title: "Pathfinder", description: "Earn 19,000,000 engagement XP.", threshold: 19000000 },
    { id: "xp_23000000", title: "Overlord", description: "Earn 23,000,000 engagement XP.", threshold: 23000000 },
    { id: "xp_27000000", title: "Rift Walker", description: "Earn 27,000,000 engagement XP.", threshold: 27000000 },
    { id: "xp_31000000", title: "Void Legionnaire", description: "Earn 31,000,000 engagement XP.", threshold: 31000000 },
    { id: "xp_35000000", title: "Eclipse Champion", description: "Earn 35,000,000 engagement XP.", threshold: 35000000 },
    { id: "xp_39000000", title: "Starbreaker", description: "Earn 39,000,000 engagement XP.", threshold: 39000000 },
    { id: "xp_44000000", title: "Legendary Titan", description: "Earn 44,000,000 engagement XP.", threshold: 44000000 },
    { id: "xp_50000000", title: "FNT Immortal", description: "Reach 50,000,000 engagement XP.", threshold: 50000000 },
    { id: "xp_75000000", title: "Cosmic Regent", description: "Reach 75,000,000 engagement XP.", threshold: 75000000 },
    { id: "xp_100000000", title: "Rift Emperor", description: "Reach 100,000,000 engagement XP.", threshold: 100000000 },
    { id: "xp_150000000", title: "Quantum Sovereign", description: "Reach 150,000,000 engagement XP.", threshold: 150000000 },
    { id: "xp_200000000", title: "Event Horizon", description: "Reach 200,000,000 engagement XP.", threshold: 200000000 },
    { id: "xp_250000000", title: "Astral Architect", description: "Reach 250,000,000 engagement XP.", threshold: 250000000 },
    { id: "xp_300000000", title: "Omni Sovereign", description: "Reach 300,000,000 engagement XP.", threshold: 300000000 },
    { id: "xp_350000000", title: "Paradox Warden", description: "Reach 350,000,000 engagement XP.", threshold: 350000000 },
    { id: "xp_400000000", title: "Multiversal Monarch", description: "Reach 400,000,000 engagement XP.", threshold: 400000000 },
    { id: "xp_450000000", title: "Eternal Ascendant", description: "Reach 450,000,000 engagement XP.", threshold: 450000000 },
    { id: "xp_500000000", title: "Titan Beyond", description: "Reach the 500,000,000 XP progression cap.", threshold: 500000000 }
];
exports.VOICE_ACHIEVEMENTS = [
    { id: "voice_15m", title: "Mic Check", description: "Spend 15 minutes connected to voice.", threshold: 15 },
    { id: "voice_1h", title: "First Briefing", description: "Spend 1 hour connected to voice.", threshold: 60 },
    { id: "voice_3h", title: "Squadmate", description: "Spend 3 hours connected to voice.", threshold: 180 },
    { id: "voice_6h", title: "Comms Regular", description: "Spend 6 hours connected to voice.", threshold: 360 },
    { id: "voice_12h", title: "Night Watch", description: "Spend 12 hours connected to voice.", threshold: 720 },
    { id: "voice_25h", title: "Radio Operator", description: "Spend 25 hours connected to voice.", threshold: 1500 },
    { id: "voice_50h", title: "Squad Leader", description: "Spend 50 hours connected to voice.", threshold: 3000 },
    { id: "voice_100h", title: "Signal Commander", description: "Spend 100 hours connected to voice.", threshold: 6000 },
    { id: "voice_200h", title: "Voice Veteran", description: "Spend 200 hours connected to voice.", threshold: 12000 },
    { id: "voice_25000m", title: "Always On Comms", description: "Spend 25,000 minutes connected to voice.", threshold: 25000 }
];
function getNewProgressAchievements(xp, voiceMinutes, earnedIds) {
    const earned = new Set(earnedIds);
    return [
        ...exports.XP_ACHIEVEMENTS.filter(achievement => xp >= achievement.threshold && !earned.has(achievement.id)),
        ...exports.VOICE_ACHIEVEMENTS.filter(achievement => voiceMinutes >= achievement.threshold && !earned.has(achievement.id))
    ];
}
const reward = (bundle = {}) => bundle;
exports.EXTENDED_ACHIEVEMENTS = [
    { id: "activity_first_message", title: "First Message", description: "Send your first tracked server message.", threshold: 1, metric: "messages", category: "activity", tier: "bronze", points: 10, reward: reward() },
    { id: "activity_100_messages", title: "On the Comms", description: "Send 100 tracked server messages.", threshold: 100, metric: "messages", category: "activity", tier: "silver", points: 25, reward: reward({ cosmeticIds: ["emoji_fnt_signal"] }) },
    { id: "activity_1000_messages", title: "Always Active", description: "Send 1,000 tracked server messages.", threshold: 1000, metric: "messages", category: "activity", tier: "gold", points: 75, reward: reward({ cosmeticIds: ["badge_radio"] }) },
    { id: "activity_10000_messages", title: "Voice of the Server", description: "Send 10,000 tracked server messages.", threshold: 10000, metric: "messages", category: "activity", tier: "diamond", points: 250, reward: reward({ cosmeticIds: ["title_fnt_vanguard"] }) },
    { id: "social_help_10", title: "Helpful Operator", description: "Help 10 members.", threshold: 10, metric: "helpedMembers", category: "social", tier: "bronze", points: 20, reward: reward({ cosmeticIds: ["emoji_fnt_gg"] }) },
    { id: "social_help_50", title: "Community Mentor", description: "Help 50 members.", threshold: 50, metric: "helpedMembers", category: "social", tier: "gold", points: 100, reward: reward({ cosmeticIds: ["badge_radio"] }) },
    { id: "community_rep_100", title: "Respected", description: "Receive 100 reputation.", threshold: 100, metric: "reputation", category: "community", tier: "gold", points: 100, reward: reward({ cosmeticIds: ["border_fnt_neon"] }) },
    { id: "community_events_25", title: "Event Regular", description: "Participate in 25 events.", threshold: 25, metric: "events", category: "community", tier: "platinum", points: 150, reward: reward({ cosmeticIds: ["card_fnt_winter"] }) },
    { id: "raid_first", title: "First Extraction", description: "Complete your first raid.", threshold: 1, metric: "raids", category: "raid", tier: "bronze", points: 20, reward: reward({ cosmeticIds: ["badge_dogtag"] }) },
    { id: "raid_100", title: "Raid Centurion", description: "Complete 100 raids.", threshold: 100, metric: "raids", category: "raid", tier: "diamond", points: 250, reward: reward({ cosmeticIds: ["card_fnt_titan"] }) },
    { id: "raid_wins_10", title: "Extraction Expert", description: "Win 10 raids.", threshold: 10, metric: "raidWins", category: "raid", tier: "silver", points: 50, reward: reward({ items: [{ id: "cosmetic_token", quantity: 2 }] }) },
    { id: "raid_boss_5", title: "Boss Breaker", description: "Defeat five raid bosses.", threshold: 5, metric: "bossKills", category: "combat", tier: "gold", points: 100, reward: reward({ cosmeticIds: ["badge_skull"] }) },
    { id: "raid_boss_collection", title: "Boss Archive", description: "Defeat every tracked raid boss.", threshold: 12, metric: "uniqueBosses", category: "legendary", tier: "titan", points: 500, reward: reward({ cosmeticIds: ["title_boss_hunter", "border_fnt_gold"] }) },
    { id: "collection_cosmetics_10", title: "Curator", description: "Unlock 10 cosmetics.", threshold: 10, metric: "cosmetics", category: "collection", tier: "silver", points: 50, reward: reward({ cosmeticIds: ["emoji_fnt_trophy"] }) },
    { id: "collection_cosmetics_100", title: "Vault Keeper", description: "Unlock 100 cosmetics.", threshold: 100, metric: "cosmetics", category: "collection", tier: "mythic", points: 500, reward: reward({ cosmeticIds: ["theme_fnt_animated_rift"] }) },
    { id: "collection_badges_10", title: "Badge Case", description: "Collect 10 badges.", threshold: 10, metric: "badges", category: "collection", tier: "gold", points: 100, reward: reward({ cosmeticIds: ["decoration_fnt_chevrons"] }) },
    { id: "collection_cards_5", title: "Card Dealer", description: "Collect five player cards.", threshold: 5, metric: "cards", category: "collection", tier: "gold", points: 100, reward: reward({ cosmeticIds: ["border_fnt_event"] }) },
    { id: "collection_emojis_5", title: "Emoji Pack", description: "Collect five profile emojis.", threshold: 5, metric: "emojis", category: "collection", tier: "silver", points: 50, reward: reward({ cosmeticIds: ["emoji_fnt_rift"] }) },
    { id: "economy_wallet_1m", title: "Seven Figures", description: "Hold 1,000,000 FN Token$.", threshold: 1000000, metric: "fnTokens", category: "economy", tier: "diamond", points: 200, reward: reward({ cosmeticIds: ["badge_crown"] }) },
    { id: "streak_30", title: "Never Miss a Day", description: "Maintain a 30-day claim streak.", threshold: 30, metric: "dailyStreak", category: "activity", tier: "titan", points: 350, reward: reward({ cosmeticIds: ["theme_fnt_gradient_sunset"] }) },
    { id: "prestige_5", title: "Prestige Icon", description: "Reach prestige rank V.", threshold: 5, metric: "prestige", category: "legendary", tier: "titan", points: 500, reward: reward({ cosmeticIds: ["card_fnt_prestige"] }) },
    { id: "hidden_developer", title: "Behind the Signal", description: "Discover a developer easter egg.", threshold: 1, metric: "commands", category: "hidden", tier: "mythic", points: 250, hidden: true, reward: reward({ cosmeticIds: ["badge_gem"] }) },
    { id: "support_first_resolution", title: "First Resolution", description: "Resolve your first official support ticket.", threshold: 1, metric: "supportResolved", category: "staff", tier: "bronze", points: 25, reward: reward({ cosmeticIds: ["badge_support_recruit"] }) },
    { id: "support_10_resolutions", title: "Support Helper", description: "Resolve 10 official support tickets.", threshold: 10, metric: "supportResolved", category: "staff", tier: "silver", points: 75, reward: reward({ cosmeticIds: ["title_support_helper"] }) },
    { id: "support_100_resolutions", title: "Support Specialist", description: "Resolve 100 official support tickets.", threshold: 100, metric: "supportResolved", category: "staff", tier: "gold", points: 250, reward: reward({ cosmeticIds: ["border_support_gold"] }) },
    { id: "support_500_resolutions", title: "Titan Advisor", description: "Resolve 500 official support tickets.", threshold: 500, metric: "supportResolved", category: "staff", tier: "titan", points: 750, reward: reward({ cosmeticIds: ["card_support_titan"] }) },
    { id: "support_1000_resolutions", title: "Mythic Supporter", description: "Resolve 1,000 official support tickets.", threshold: 1000, metric: "supportResolved", category: "staff", tier: "mythic", points: 1500, reward: reward({ cosmeticIds: ["theme_support_mythic"] }) },
    { id: "support_five_star_hero", title: "Five-Star Hero", description: "Receive 25 five-star support reviews.", threshold: 25, metric: "supportFiveStars", category: "staff", tier: "platinum", points: 300, reward: reward({ cosmeticIds: ["badge_support_star"] }) },
    { id: "support_lightning", title: "Lightning Responder", description: "Respond to 50 tickets in five minutes or less.", threshold: 50, metric: "supportFastResponses", category: "staff", tier: "diamond", points: 400, reward: reward({ cosmeticIds: ["effect_support_lightning"] }) },
    { id: "support_community_favorite", title: "Community Favorite", description: "Maintain a 4.8 support rating.", threshold: 4.8, metric: "supportAverage", category: "community", tier: "diamond", points: 400, reward: reward({ cosmeticIds: ["badge_support_guardian"] }) },
    { id: "support_reputation_10000", title: "Perfect Service Record", description: "Earn 10,000 support reputation.", threshold: 10000, metric: "supportReputation", category: "staff", tier: "titan", points: 1000, reward: reward({ cosmeticIds: ["border_support_titan"] }) },
    { id: "support_raid_specialist", title: "Raid Specialist", description: "Resolve 25 raid support tickets.", threshold: 25, metric: "supportRaidTickets", category: "staff", tier: "platinum", points: 300, reward: reward({ cosmeticIds: ["badge_support_star"] }) },
    { id: "support_guild_specialist", title: "Guild Specialist", description: "Resolve 25 guild support tickets.", threshold: 25, metric: "supportGuildTickets", category: "staff", tier: "platinum", points: 300, reward: reward({ cosmeticIds: ["badge_support_guardian"] }) },
    { id: "support_perfect_month", title: "Perfect Month", description: "Complete a month with at least ten all-five-star reviews.", threshold: 1, metric: "supportPerfectMonths", category: "staff", tier: "titan", points: 500, reward: reward({ cosmeticIds: ["theme_support_mythic"] }) }
];
function getNewExtendedAchievements(metrics, earnedIds) {
    const earned = new Set(earnedIds);
    return exports.EXTENDED_ACHIEVEMENTS.filter(achievement => !achievement.hidden && !earned.has(achievement.id) && metrics[achievement.metric] >= achievement.threshold);
}
exports.ACHIEVEMENT_BY_ID = new Map(exports.EXTENDED_ACHIEVEMENTS.map(item => [item.id, item]));
exports.ALL_ACHIEVEMENTS = [
    ...exports.XP_ACHIEVEMENTS,
    ...exports.VOICE_ACHIEVEMENTS,
    ...exports.EXTENDED_ACHIEVEMENTS
];
exports.ALL_ACHIEVEMENT_BY_ID = new Map(exports.ALL_ACHIEVEMENTS.map(item => [item.id, item]));
function getAchievementPointValue(achievement) {
    return achievement.points ?? (achievement.rarity === "mythic" ? 500
        : achievement.rarity === "legendary" ? 250
            : achievement.rarity === "epic" ? 100
                : achievement.rarity === "rare" ? 40
                    : achievement.rarity === "uncommon" ? 20
                        : 10);
}
