import type { UserState } from "../utils";

export type PmcEndgameSummary = {
    level: number;
    prestige: number;
    raids: number;
    extractions: number;
    bossKills: number;
    mapMastery: number;
    collectibles: number;
    collectionTarget: number;
};

export type PmcCommendation = {
    id: string;
    name: string;
    description: string;
    earned: boolean;
};

export function getPmcCommendations(summary: PmcEndgameSummary): PmcCommendation[] {
    return [
        { id: "prestige-pathfinder", name: "Prestige Pathfinder", description: "Complete the first PMC prestige.", earned: summary.prestige >= 1 },
        { id: "centurion", name: "Extraction Centurion", description: "Extract successfully 100 times.", earned: summary.extractions >= 100 },
        { id: "boss-historian", name: "Boss Historian", description: "Record 25 boss takedowns.", earned: summary.bossKills >= 25 },
        { id: "territory-authority", name: "Territory Authority", description: "Complete every map mastery track.", earned: summary.mapMastery >= 11 },
        { id: "vault-curator", name: "Vault Curator", description: "Complete the raid collectible registry.", earned: summary.collectionTarget > 0 && summary.collectibles >= summary.collectionTarget },
        { id: "level-immortal", name: "Immortal Operator", description: "Reach PMC level 50,000.", earned: summary.level >= 50_000 }
    ];
}

export function getPmcSeasonalChallenges(state: Pick<UserState, "progression">): Array<{
    id: string;
    label: string;
    progress: number;
    target: number;
    complete: boolean;
    cosmeticOnly: boolean;
}> {
    const seasonal = state.progression.seasonal;
    return [
        { id: "season-xp", label: "Seasonal operator XP", progress: seasonal.xp, target: 25_000, complete: seasonal.xp >= 25_000, cosmeticOnly: true },
        { id: "season-achievement", label: "Achievement campaign", progress: seasonal.achievementPoints, target: 500, complete: seasonal.achievementPoints >= 500, cosmeticOnly: true },
        { id: "season-community", label: "Community operations", progress: seasonal.communityScore, target: 100, complete: seasonal.communityScore >= 100, cosmeticOnly: true }
    ];
}

export function comparePmcProfiles(left: PmcEndgameSummary, right: PmcEndgameSummary): {
    level: number;
    prestige: number;
    raids: number;
    extractions: number;
    bossKills: number;
    mapMastery: number;
    collectibles: number;
} {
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
