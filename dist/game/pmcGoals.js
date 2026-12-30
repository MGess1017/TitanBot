"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getPmcCommendations = getPmcCommendations;
exports.getPmcSeasonalChallenges = getPmcSeasonalChallenges;
exports.comparePmcProfiles = comparePmcProfiles;
function getPmcCommendations(summary) {
    return [
        { id: "prestige-pathfinder", name: "Prestige Pathfinder", description: "Complete the first PMC prestige.", earned: summary.prestige >= 1 },
        { id: "centurion", name: "Extraction Centurion", description: "Extract successfully 100 times.", earned: summary.extractions >= 100 },
        { id: "boss-historian", name: "Boss Historian", description: "Record 25 boss takedowns.", earned: summary.bossKills >= 25 },
        { id: "territory-authority", name: "Territory Authority", description: "Complete every map mastery track.", earned: summary.mapMastery >= 11 },
        { id: "vault-curator", name: "Vault Curator", description: "Complete the raid collectible registry.", earned: summary.collectionTarget > 0 && summary.collectibles >= summary.collectionTarget },
        { id: "level-immortal", name: "Immortal Operator", description: "Reach PMC level 50,000.", earned: summary.level >= 50000 }
    ];
}
function getPmcSeasonalChallenges(state) {
    const seasonal = state.progression.seasonal;
    return [
        { id: "season-xp", label: "Seasonal operator XP", progress: seasonal.xp, target: 25000, complete: seasonal.xp >= 25000, cosmeticOnly: true },
        { id: "season-achievement", label: "Achievement campaign", progress: seasonal.achievementPoints, target: 500, complete: seasonal.achievementPoints >= 500, cosmeticOnly: true },
        { id: "season-community", label: "Community operations", progress: seasonal.communityScore, target: 100, complete: seasonal.communityScore >= 100, cosmeticOnly: true }
    ];
}
function comparePmcProfiles(left, right) {
    return {
        level: left.level - right.level,
        prestige: left.prestige - right.prestige,
        raids: left.raids - right.raids,
        extractions: left.extractions - right.extractions,
        bossKills: left.bossKills - right.bossKills,
        mapMastery: left.mapMastery - right.mapMastery,
        collectibles: left.collectibles - right.collectibles
    };
}
