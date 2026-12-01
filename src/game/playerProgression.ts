export const PLAYER_PROGRESSION_VERSION = 1;

export type WeeklyProgress = {
    period: string;
    xp: number;
    messages: number;
    voiceMinutes: number;
    communityEvents: number;
};

export type SeasonalProgress = {
    seasonId: string | null;
    xp: number;
    achievementPoints: number;
    communityScore: number;
    claimedMilestoneIds: string[];
};

export type PlayerProgressionState = {
    schemaVersion: typeof PLAYER_PROGRESSION_VERSION;
    reputation: number;
    communityScore: number;
    achievementPoints: number;
    weekly: WeeklyProgress;
    seasonal: SeasonalProgress;
    milestoneIds: string[];
};

function nonNegativeInteger(value: unknown): number {
    return typeof value === "number" && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
}

export function getWeeklyPeriod(now = Date.now()): string {
    const date = new Date(now);
    const day = date.getUTCDay() || 7;
    date.setUTCDate(date.getUTCDate() - day + 1);
    return date.toISOString().slice(0, 10);
}

function defaultWeekly(now = Date.now()): WeeklyProgress {
    return { period: getWeeklyPeriod(now), xp: 0, messages: 0, voiceMinutes: 0, communityEvents: 0 };
}

export function defaultPlayerProgression(now = Date.now()): PlayerProgressionState {
    return {
        schemaVersion: PLAYER_PROGRESSION_VERSION,
        reputation: 0,
        communityScore: 0,
        achievementPoints: 0,
        weekly: defaultWeekly(now),
        seasonal: { seasonId: null, xp: 0, achievementPoints: 0, communityScore: 0, claimedMilestoneIds: [] },
        milestoneIds: []
    };
}

export function normalizePlayerProgression(raw: unknown, now = Date.now()): PlayerProgressionState {
    const source = raw && typeof raw === "object" ? raw as Partial<PlayerProgressionState> : {};
    const weekly = source.weekly && typeof source.weekly === "object" ? source.weekly : defaultWeekly(now);
    const seasonal: Partial<SeasonalProgress> = source.seasonal && typeof source.seasonal === "object"
        ? source.seasonal
        : {};
    const currentPeriod = getWeeklyPeriod(now);
    return {
        schemaVersion: PLAYER_PROGRESSION_VERSION,
        reputation: nonNegativeInteger(source.reputation),
        communityScore: nonNegativeInteger(source.communityScore),
        achievementPoints: nonNegativeInteger(source.achievementPoints),
        weekly: weekly.period === currentPeriod ? {
            period: currentPeriod,
            xp: nonNegativeInteger(weekly.xp),
            messages: nonNegativeInteger(weekly.messages),
            voiceMinutes: nonNegativeInteger(weekly.voiceMinutes),
            communityEvents: nonNegativeInteger(weekly.communityEvents)
        } : defaultWeekly(now),
        seasonal: {
            seasonId: typeof seasonal.seasonId === "string" && seasonal.seasonId ? seasonal.seasonId : null,
            xp: nonNegativeInteger(seasonal.xp),
            achievementPoints: nonNegativeInteger(seasonal.achievementPoints),
            communityScore: nonNegativeInteger(seasonal.communityScore),
            claimedMilestoneIds: Array.isArray(seasonal.claimedMilestoneIds)
                ? [...new Set(seasonal.claimedMilestoneIds.filter((id): id is string => typeof id === "string"))].slice(0, 100)
                : []
        },
        milestoneIds: Array.isArray(source.milestoneIds)
            ? [...new Set(source.milestoneIds.filter((id): id is string => typeof id === "string"))].slice(0, 500)
            : []
    };
}

export function recordEngagementProgress(
    state: PlayerProgressionState,
    xp: number,
    voiceMinutes: number,
    now = Date.now()
): void {
    const normalized = normalizePlayerProgression(state, now);
    state.schemaVersion = PLAYER_PROGRESSION_VERSION;
    state.weekly = normalized.weekly;
    state.weekly.xp += Math.max(0, Math.floor(xp));
    if (voiceMinutes > 0) state.weekly.voiceMinutes += Math.max(0, Math.floor(voiceMinutes));
    else if (xp > 0) state.weekly.messages += 1;
    state.seasonal.xp += Math.max(0, Math.floor(xp));
}

export function awardAchievementPoints(state: PlayerProgressionState, points: number): void {
    const safePoints = Math.max(0, Math.floor(points));
    state.achievementPoints += safePoints;
    state.seasonal.achievementPoints += safePoints;
}
