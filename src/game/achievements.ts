import type { RewardBundle } from "./universalInventory";

export type ProgressAchievement = {
    id: string;
    title: string;
    description: string;
    threshold: number;
    points?: number;
    hidden?: boolean;
    rarity?: "common" | "uncommon" | "rare" | "epic" | "legendary" | "mythic";
    category?: AchievementCategory | "xp" | "voice" | "reputation";
};

export type AchievementCategory =
    | "activity" | "social" | "raid" | "combat" | "collection" | "economy"
    | "community" | "seasonal" | "event" | "staff" | "hidden" | "legendary" | "mythic";
export type AchievementTier = "bronze" | "silver" | "gold" | "platinum" | "diamond" | "titan" | "mythic";
export type AchievementMetric =
    | "messages" | "commands" | "helpedMembers" | "events" | "casinoPlayed" | "casinoWins"
    | "raids" | "raidWins" | "bossKills" | "uniqueBosses"
    | "cosmetics" | "badges" | "cards" | "emojis" | "inventoryItems"
    | "fnTokens" | "reputation" | "communityScore" | "dailyStreak" | "prestige"
    | "seasonalXp" | "guildContribution" | "supportResolved" | "supportAverage"
    | "supportFiveStars" | "supportFastResponses" | "supportReputation"
    | "supportRaidTickets" | "supportGuildTickets" | "supportPerfectMonths";

export type ExtendedAchievement = Omit<ProgressAchievement, "category"> & {
    metric: AchievementMetric;
    category: AchievementCategory;
    tier: AchievementTier;
    reward: RewardBundle;
};

export const XP_ACHIEVEMENTS: ProgressAchievement[] = [
    { id: "xp_100", title: "First Signal", description: "Earn 100 engagement XP.", threshold: 100 },
    { id: "xp_500", title: "Comms Cadet", description: "Earn 500 engagement XP.", threshold: 500 },
    { id: "xp_1000", title: "Regular Transmitter", description: "Earn 1,000 engagement XP.", threshold: 1_000 },
    { id: "xp_5000", title: "Signal Specialist", description: "Earn 5,000 engagement XP.", threshold: 5_000 },
    { id: "xp_10000", title: "Field Voice", description: "Earn 10,000 engagement XP.", threshold: 10_000 },
    { id: "xp_25000", title: "Rising Operator", description: "Earn 25,000 engagement XP.", threshold: 25_000 },
    { id: "xp_50000", title: "Known Operator", description: "Earn 50,000 engagement XP.", threshold: 50_000 },
    { id: "xp_100000", title: "Field Veteran", description: "Earn 100,000 engagement XP.", threshold: 100_000 },
    { id: "xp_150000", title: "Trusted Scout", description: "Earn 150,000 engagement XP.", threshold: 150_000 },
    { id: "xp_250000", title: "Elite Recruit", description: "Earn 250,000 engagement XP.", threshold: 250_000 },
    { id: "xp_360000", title: "Recruit I", description: "Earn 360,000 engagement XP.", threshold: 360_000 },
    { id: "xp_500000", title: "Vanguard", description: "Earn 500,000 engagement XP.", threshold: 500_000 },
    { id: "xp_750000", title: "Ranger", description: "Earn 750,000 engagement XP.", threshold: 750_000 },
    { id: "xp_1000000", title: "One Million", description: "Earn 1,000,000 engagement XP.", threshold: 1_000_000 },
    { id: "xp_1500000", title: "Striker", description: "Earn 1,500,000 engagement XP.", threshold: 1_500_000 },
    { id: "xp_2000000", title: "Sentinel", description: "Earn 2,000,000 engagement XP.", threshold: 2_000_000 },
    { id: "xp_2520000", title: "Titan Commander", description: "Earn 2,520,000 engagement XP.", threshold: 2_520_000 },
    { id: "xp_3000000", title: "First Contact", description: "Earn 3,000,000 engagement XP.", threshold: 3_000_000 },
    { id: "xp_5000000", title: "Apex Operator", description: "Earn 5,000,000 engagement XP.", threshold: 5_000_000 },
    { id: "xp_7000000", title: "Warden", description: "Earn 7,000,000 engagement XP.", threshold: 7_000_000 },
    { id: "xp_11000000", title: "Mythic", description: "Earn 11,000,000 engagement XP.", threshold: 11_000_000 },
    { id: "xp_15000000", title: "Ascendant", description: "Earn 15,000,000 engagement XP.", threshold: 15_000_000 },
    { id: "xp_19000000", title: "Pathfinder", description: "Earn 19,000,000 engagement XP.", threshold: 19_000_000 },
    { id: "xp_23000000", title: "Overlord", description: "Earn 23,000,000 engagement XP.", threshold: 23_000_000 },
    { id: "xp_27000000", title: "Rift Walker", description: "Earn 27,000,000 engagement XP.", threshold: 27_000_000 },
    { id: "xp_31000000", title: "Void Legionnaire", description: "Earn 31,000,000 engagement XP.", threshold: 31_000_000 },
    { id: "xp_35000000", title: "Eclipse Champion", description: "Earn 35,000,000 engagement XP.", threshold: 35_000_000 },
    { id: "xp_39000000", title: "Starbreaker", description: "Earn 39,000,000 engagement XP.", threshold: 39_000_000 },
    { id: "xp_44000000", title: "Legendary Titan", description: "Earn 44,000,000 engagement XP.", threshold: 44_000_000 },
    { id: "xp_50000000", title: "FNT Immortal", description: "Reach 50,000,000 engagement XP.", threshold: 50_000_000 },
    { id: "xp_75000000", title: "Cosmic Regent", description: "Reach 75,000,000 engagement XP.", threshold: 75_000_000 },
    { id: "xp_100000000", title: "Rift Emperor", description: "Reach 100,000,000 engagement XP.", threshold: 100_000_000 },
    { id: "xp_150000000", title: "Quantum Sovereign", description: "Reach 150,000,000 engagement XP.", threshold: 150_000_000 },
    { id: "xp_200000000", title: "Event Horizon", description: "Reach 200,000,000 engagement XP.", threshold: 200_000_000 },
    { id: "xp_250000000", title: "Astral Architect", description: "Reach 250,000,000 engagement XP.", threshold: 250_000_000 },
    { id: "xp_300000000", title: "Omni Sovereign", description: "Reach 300,000,000 engagement XP.", threshold: 300_000_000 },
    { id: "xp_350000000", title: "Paradox Warden", description: "Reach 350,000,000 engagement XP.", threshold: 350_000_000 },
    { id: "xp_400000000", title: "Multiversal Monarch", description: "Reach 400,000,000 engagement XP.", threshold: 400_000_000 },
    { id: "xp_450000000", title: "Eternal Ascendant", description: "Reach 450,000,000 engagement XP.", threshold: 450_000_000 },
    { id: "xp_500000000", title: "Titan Beyond", description: "Reach the 500,000,000 XP progression cap.", threshold: 500_000_000 }
];

export const VOICE_ACHIEVEMENTS: ProgressAchievement[] = [
    { id: "voice_5m", title: "Open Channel", description: "Spend 5 minutes connected to voice.", threshold: 5 },
    { id: "voice_10m", title: "On the Air", description: "Spend 10 minutes connected to voice.", threshold: 10 },
    { id: "voice_15m", title: "Mic Check", description: "Spend 15 minutes connected to voice.", threshold: 15 },
    { id: "voice_30m", title: "Clear Signal", description: "Spend 30 minutes connected to voice.", threshold: 30 },
    { id: "voice_45m", title: "Comms Apprentice", description: "Spend 45 minutes connected to voice.", threshold: 45 },
    { id: "voice_1h", title: "First Briefing", description: "Spend 1 hour connected to voice.", threshold: 60 },
    { id: "voice_2h", title: "Active Listener", description: "Spend 2 hours connected to voice.", threshold: 120 },
    { id: "voice_3h", title: "Squadmate", description: "Spend 3 hours connected to voice.", threshold: 180 },
    { id: "voice_4h", title: "Team Frequency", description: "Spend 4 hours connected to voice.", threshold: 240 },
    { id: "voice_6h", title: "Comms Regular", description: "Spend 6 hours connected to voice.", threshold: 360 },
    { id: "voice_8h", title: "Steady Signal", description: "Spend 8 hours connected to voice.", threshold: 480 },
    { id: "voice_12h", title: "Night Watch", description: "Spend 12 hours connected to voice.", threshold: 720 },
    { id: "voice_18h", title: "Long Conversation", description: "Spend 18 hours connected to voice.", threshold: 1_080 },
    { id: "voice_25h", title: "Radio Operator", description: "Spend 25 hours connected to voice.", threshold: 1_500 },
    { id: "voice_35h", title: "Comms Specialist", description: "Spend 35 hours connected to voice.", threshold: 2_100 },
    { id: "voice_50h", title: "Squad Leader", description: "Spend 50 hours connected to voice.", threshold: 3_000 },
    { id: "voice_75h", title: "Channel Guardian", description: "Spend 75 hours connected to voice.", threshold: 4_500 },
    { id: "voice_100h", title: "Signal Commander", description: "Spend 100 hours connected to voice.", threshold: 6_000 },
    { id: "voice_125h", title: "Trusted Frequency", description: "Spend 125 hours connected to voice.", threshold: 7_500 },
    { id: "voice_150h", title: "Comms Captain", description: "Spend 150 hours connected to voice.", threshold: 9_000 },
    { id: "voice_175h", title: "Dedicated Dispatcher", description: "Spend 175 hours connected to voice.", threshold: 10_500 },
    { id: "voice_200h", title: "Voice Veteran", description: "Spend 200 hours connected to voice.", threshold: 12_000 },
    { id: "voice_300h", title: "Enduring Signal", description: "Spend 300 hours connected to voice.", threshold: 18_000 },
    { id: "voice_400h", title: "Voice Vanguard", description: "Spend 400 hours connected to voice.", threshold: 24_000 },
    { id: "voice_25000m", title: "Always On Comms", description: "Spend 25,000 minutes connected to voice.", threshold: 25_000 },
    { id: "voice_500h", title: "Half-Thousand Hours", description: "Spend 500 hours connected to voice.", threshold: 30_000 },
    { id: "voice_600h", title: "Frequency Keeper", description: "Spend 600 hours connected to voice.", threshold: 36_000 },
    { id: "voice_750h", title: "Comms Legend", description: "Spend 750 hours connected to voice.", threshold: 45_000 },
    { id: "voice_1000h", title: "Thousand-Hour Signal", description: "Spend 1,000 hours connected to voice.", threshold: 60_000 },
    { id: "voice_1250h", title: "Voice Pathfinder", description: "Spend 1,250 hours connected to voice.", threshold: 75_000 },
    { id: "voice_1500h", title: "Eternal Frequency", description: "Spend 1,500 hours connected to voice.", threshold: 90_000 },
    { id: "voice_2000h", title: "Signal Titan", description: "Spend 2,000 hours connected to voice.", threshold: 120_000 },
    { id: "voice_2500h", title: "Squad Stalwart", description: "Spend 2,500 hours connected to voice.", threshold: 150_000 },
    { id: "voice_3000h", title: "Channel Champion", description: "Spend 3,000 hours connected to voice.", threshold: 180_000 },
    { id: "voice_4000h", title: "Comms Immortal", description: "Spend 4,000 hours connected to voice.", threshold: 240_000 },
    { id: "voice_5000h", title: "Voice Colossus", description: "Spend 5,000 hours connected to voice.", threshold: 300_000 },
    { id: "voice_7500h", title: "Boundless Signal", description: "Spend 7,500 hours connected to voice.", threshold: 450_000 },
    { id: "voice_10000h", title: "Ten-Thousand-Hour Titan", description: "Spend 10,000 hours connected to voice.", threshold: 600_000 },
    { id: "voice_15000h", title: "Everlasting Comms", description: "Spend 15,000 hours connected to voice.", threshold: 900_000 },
    { id: "voice_20000h", title: "Voice Beyond Time", description: "Spend 20,000 hours connected to voice.", threshold: 1_200_000 }
];

export function getNewProgressAchievements(xp: number, voiceMinutes: number, earnedIds: string[]): ProgressAchievement[] {
    const earned = new Set(earnedIds);
    return [
        ...XP_ACHIEVEMENTS.filter(achievement => xp >= achievement.threshold && !earned.has(achievement.id)),
        ...VOICE_ACHIEVEMENTS.filter(achievement => voiceMinutes >= achievement.threshold && !earned.has(achievement.id))
    ];
}

const reward = (bundle: RewardBundle = {}): RewardBundle => bundle;

export const MESSAGE_ACHIEVEMENTS: ExtendedAchievement[] = [
    { id: "activity_first_message", title: "First Message", description: "Send your first tracked server message.", threshold: 1, metric: "messages", category: "activity", tier: "bronze", points: 10, reward: reward() },
    { id: "activity_5_messages", title: "Getting Started", description: "Send 5 tracked messages.", threshold: 5, metric: "messages", category: "activity", tier: "bronze", points: 10, reward: reward() },
    { id: "activity_10_messages", title: "Conversation Starter", description: "Send 10 tracked messages.", threshold: 10, metric: "messages", category: "activity", tier: "bronze", points: 10, reward: reward() },
    { id: "activity_25_messages", title: "Friendly Signal", description: "Send 25 tracked messages.", threshold: 25, metric: "messages", category: "activity", tier: "bronze", points: 10, reward: reward() },
    { id: "activity_50_messages", title: "Chat Regular", description: "Send 50 tracked messages.", threshold: 50, metric: "messages", category: "activity", tier: "bronze", points: 15, reward: reward() },
    { id: "activity_100_messages", title: "On the Comms", description: "Send 100 tracked server messages.", threshold: 100, metric: "messages", category: "activity", tier: "silver", points: 25, reward: reward({ cosmeticIds: ["emoji_fnt_signal"] }) },
    { id: "activity_250_messages", title: "Active Contributor", description: "Send 250 tracked messages.", threshold: 250, metric: "messages", category: "activity", tier: "silver", points: 30, reward: reward() },
    { id: "activity_500_messages", title: "Community Chatter", description: "Send 500 tracked messages.", threshold: 500, metric: "messages", category: "activity", tier: "silver", points: 40, reward: reward() },
    { id: "activity_1000_messages", title: "Always Active", description: "Send 1,000 tracked server messages.", threshold: 1_000, metric: "messages", category: "activity", tier: "gold", points: 75, reward: reward({ cosmeticIds: ["badge_radio"] }) },
    { id: "activity_2500_messages", title: "Familiar Name", description: "Send 2,500 tracked messages.", threshold: 2_500, metric: "messages", category: "activity", tier: "gold", points: 100, reward: reward() },
    { id: "activity_5000_messages", title: "Community Voice", description: "Send 5,000 tracked messages.", threshold: 5_000, metric: "messages", category: "activity", tier: "gold", points: 150, reward: reward() },
    { id: "activity_7500_messages", title: "Message Maestro", description: "Send 7,500 tracked messages.", threshold: 7_500, metric: "messages", category: "activity", tier: "platinum", points: 200, reward: reward() },
    { id: "activity_10000_messages", title: "Voice of the Server", description: "Send 10,000 tracked server messages.", threshold: 10_000, metric: "messages", category: "activity", tier: "diamond", points: 250, reward: reward({ cosmeticIds: ["title_fnt_vanguard"] }) },
    { id: "activity_15000_messages", title: "Channel Ambassador", description: "Send 15,000 tracked messages.", threshold: 15_000, metric: "messages", category: "activity", tier: "diamond", points: 300, reward: reward() },
    { id: "activity_25000_messages", title: "Conversation Veteran", description: "Send 25,000 tracked messages.", threshold: 25_000, metric: "messages", category: "activity", tier: "diamond", points: 350, reward: reward() },
    { id: "activity_50000_messages", title: "Community Pillar", description: "Send 50,000 tracked messages.", threshold: 50_000, metric: "messages", category: "activity", tier: "titan", points: 500, reward: reward() },
    { id: "activity_75000_messages", title: "Ever Present", description: "Send 75,000 tracked messages.", threshold: 75_000, metric: "messages", category: "activity", tier: "titan", points: 600, reward: reward() },
    { id: "activity_100000_messages", title: "Hundred Thousand Messages", description: "Send 100,000 tracked messages.", threshold: 100_000, metric: "messages", category: "activity", tier: "titan", points: 750, reward: reward() },
    { id: "activity_250000_messages", title: "Chat Legend", description: "Send 250,000 tracked messages.", threshold: 250_000, metric: "messages", category: "activity", tier: "mythic", points: 1_000, reward: reward() },
    { id: "activity_500000_messages", title: "Endless Conversation", description: "Send 500,000 tracked messages.", threshold: 500_000, metric: "messages", category: "activity", tier: "mythic", points: 1_500, reward: reward() },
    { id: "activity_1000000_messages", title: "Million Message Titan", description: "Send 1,000,000 tracked messages.", threshold: 1_000_000, metric: "messages", category: "activity", tier: "mythic", points: 2_500, reward: reward() }
];

export const CASINO_ACHIEVEMENTS: ExtendedAchievement[] = [
    { id: "casino_play_1", title: "First Table", description: "Play one casino game.", threshold: 1, metric: "casinoPlayed", category: "activity", tier: "bronze", points: 10, reward: reward() },
    { id: "casino_play_25", title: "Table Regular", description: "Play 25 casino games.", threshold: 25, metric: "casinoPlayed", category: "activity", tier: "silver", points: 25, reward: reward() },
    { id: "casino_play_100", title: "Casino Explorer", description: "Play 100 casino games.", threshold: 100, metric: "casinoPlayed", category: "activity", tier: "gold", points: 75, reward: reward() },
    { id: "casino_play_500", title: "Casino Veteran", description: "Play 500 casino games.", threshold: 500, metric: "casinoPlayed", category: "activity", tier: "diamond", points: 200, reward: reward() },
    { id: "casino_win_1", title: "First Casino Win", description: "Win a casino game.", threshold: 1, metric: "casinoWins", category: "activity", tier: "bronze", points: 10, reward: reward() },
    { id: "casino_win_25", title: "Lucky Table", description: "Win 25 casino games.", threshold: 25, metric: "casinoWins", category: "activity", tier: "silver", points: 25, reward: reward() },
    { id: "casino_win_100", title: "Casino Champion", description: "Win 100 casino games.", threshold: 100, metric: "casinoWins", category: "activity", tier: "gold", points: 75, reward: reward() }
];

export const EXTENDED_ACHIEVEMENTS: ExtendedAchievement[] = [
    ...MESSAGE_ACHIEVEMENTS,
    ...CASINO_ACHIEVEMENTS,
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
    { id: "economy_wallet_1m", title: "Seven Figures", description: "Hold 1,000,000 FN Token$.", threshold: 1_000_000, metric: "fnTokens", category: "economy", tier: "diamond", points: 200, reward: reward({ cosmeticIds: ["badge_crown"] }) },
    { id: "streak_30", title: "Never Miss a Day", description: "Maintain a 30-day claim streak.", threshold: 30, metric: "dailyStreak", category: "activity", tier: "titan", points: 350, reward: reward({ cosmeticIds: ["theme_fnt_gradient_sunset"] }) },
    { id: "prestige_5", title: "Prestige Icon", description: "Reach prestige rank V.", threshold: 5, metric: "prestige", category: "legendary", tier: "titan", points: 500, reward: reward({ cosmeticIds: ["card_fnt_prestige"] }) },
    { id: "hidden_developer", title: "Behind the Signal", description: "Discover a developer easter egg.", threshold: 1, metric: "commands", category: "hidden", tier: "mythic", points: 250, hidden: true, reward: reward({ cosmeticIds: ["badge_gem"] }) },
    { id: "support_first_resolution", title: "First Resolution", description: "Resolve your first official support ticket.", threshold: 1, metric: "supportResolved", category: "staff", tier: "bronze", points: 25, reward: reward({ cosmeticIds: ["badge_support_recruit"] }) },
    { id: "support_10_resolutions", title: "Support Helper", description: "Resolve 10 official support tickets.", threshold: 10, metric: "supportResolved", category: "staff", tier: "silver", points: 75, reward: reward({ cosmeticIds: ["title_support_helper"] }) },
    { id: "support_100_resolutions", title: "Support Specialist", description: "Resolve 100 official support tickets.", threshold: 100, metric: "supportResolved", category: "staff", tier: "gold", points: 250, reward: reward({ cosmeticIds: ["border_support_gold"] }) },
    { id: "support_500_resolutions", title: "Titan Advisor", description: "Resolve 500 official support tickets.", threshold: 500, metric: "supportResolved", category: "staff", tier: "titan", points: 750, reward: reward({ cosmeticIds: ["card_support_titan"] }) },
    { id: "support_1000_resolutions", title: "Mythic Supporter", description: "Resolve 1,000 official support tickets.", threshold: 1_000, metric: "supportResolved", category: "staff", tier: "mythic", points: 1_500, reward: reward({ cosmeticIds: ["theme_support_mythic"] }) },
    { id: "support_five_star_hero", title: "Five-Star Hero", description: "Receive 25 five-star support reviews.", threshold: 25, metric: "supportFiveStars", category: "staff", tier: "platinum", points: 300, reward: reward({ cosmeticIds: ["badge_support_star"] }) },
    { id: "support_lightning", title: "Lightning Responder", description: "Respond to 50 tickets in five minutes or less.", threshold: 50, metric: "supportFastResponses", category: "staff", tier: "diamond", points: 400, reward: reward({ cosmeticIds: ["effect_support_lightning"] }) },
    { id: "support_community_favorite", title: "Community Favorite", description: "Maintain a 4.8 support rating.", threshold: 4.8, metric: "supportAverage", category: "community", tier: "diamond", points: 400, reward: reward({ cosmeticIds: ["badge_support_guardian"] }) },
    { id: "support_reputation_10000", title: "Perfect Service Record", description: "Earn 10,000 support reputation.", threshold: 10_000, metric: "supportReputation", category: "staff", tier: "titan", points: 1_000, reward: reward({ cosmeticIds: ["border_support_titan"] }) },
    { id: "support_raid_specialist", title: "Raid Specialist", description: "Resolve 25 raid support tickets.", threshold: 25, metric: "supportRaidTickets", category: "staff", tier: "platinum", points: 300, reward: reward({ cosmeticIds: ["badge_support_star"] }) },
    { id: "support_guild_specialist", title: "Guild Specialist", description: "Resolve 25 guild support tickets.", threshold: 25, metric: "supportGuildTickets", category: "staff", tier: "platinum", points: 300, reward: reward({ cosmeticIds: ["badge_support_guardian"] }) },
    { id: "support_perfect_month", title: "Perfect Month", description: "Complete a month with at least ten all-five-star reviews.", threshold: 1, metric: "supportPerfectMonths", category: "staff", tier: "titan", points: 500, reward: reward({ cosmeticIds: ["theme_support_mythic"] }) }
];

export type AchievementMetrics = Record<AchievementMetric, number>;

export function getNewExtendedAchievements(
    metrics: AchievementMetrics,
    earnedIds: string[]
): ExtendedAchievement[] {
    const earned = new Set(earnedIds);
    return EXTENDED_ACHIEVEMENTS.filter(achievement =>
        !achievement.hidden && !earned.has(achievement.id) && metrics[achievement.metric] >= achievement.threshold
    );
}

export const ACHIEVEMENT_BY_ID = new Map(EXTENDED_ACHIEVEMENTS.map(item => [item.id, item]));
export const ALL_ACHIEVEMENTS: ProgressAchievement[] = [
    ...XP_ACHIEVEMENTS,
    ...VOICE_ACHIEVEMENTS,
    ...EXTENDED_ACHIEVEMENTS
];
export const ALL_ACHIEVEMENT_BY_ID = new Map(ALL_ACHIEVEMENTS.map(item => [item.id, item]));

export function getAchievementPointValue(achievement: ProgressAchievement): number {
    return achievement.points ?? (
        achievement.rarity === "mythic" ? 500
            : achievement.rarity === "legendary" ? 250
            : achievement.rarity === "epic" ? 100
            : achievement.rarity === "rare" ? 40
            : achievement.rarity === "uncommon" ? 20
            : 10
    );
}