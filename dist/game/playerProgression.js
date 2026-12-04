"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PLAYER_PROGRESSION_VERSION = void 0;
exports.getWeeklyPeriod = getWeeklyPeriod;
exports.defaultPlayerProgression = defaultPlayerProgression;
exports.normalizePlayerProgression = normalizePlayerProgression;
exports.recordEngagementProgress = recordEngagementProgress;
exports.recordCommandProgress = recordCommandProgress;
exports.recordCommunityProgress = recordCommunityProgress;
exports.awardAchievementPoints = awardAchievementPoints;
exports.PLAYER_PROGRESSION_VERSION = 1;
function nonNegativeInteger(value) {
    return typeof value === "number" && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
}
function getWeeklyPeriod(now = Date.now()) {
    const date = new Date(now);
    const day = date.getUTCDay() || 7;
    date.setUTCDate(date.getUTCDate() - day + 1);
    return date.toISOString().slice(0, 10);
}
function defaultWeekly(now = Date.now()) {
    return { period: getWeeklyPeriod(now), xp: 0, messages: 0, voiceMinutes: 0, communityEvents: 0 };
}
function defaultPlayerProgression(now = Date.now()) {
    return {
        schemaVersion: exports.PLAYER_PROGRESSION_VERSION,
        reputation: 0,
        communityScore: 0,
        achievementPoints: 0,
        weekly: defaultWeekly(now),
        seasonal: { seasonId: null, xp: 0, achievementPoints: 0, communityScore: 0, claimedMilestoneIds: [] },
        milestoneIds: [],
        lifetime: { engagementXp: 0, messages: 0, commands: 0, events: 0, helpedMembers: 0 },
        support: {
            resolved: 0, ratingCount: 0, ratingSum: 0, fiveStarReviews: 0, fiveStarStreak: 0,
            fastResponses: 0, reputation: 0, perfectMonths: 0, categoryCounts: {}
        }
    };
}
function normalizePlayerProgression(raw, now = Date.now()) {
    const source = raw && typeof raw === "object" ? raw : {};
    const weekly = source.weekly && typeof source.weekly === "object" ? source.weekly : defaultWeekly(now);
    const seasonal = source.seasonal && typeof source.seasonal === "object"
        ? source.seasonal
        : {};
    const currentPeriod = getWeeklyPeriod(now);
    return {
        schemaVersion: exports.PLAYER_PROGRESSION_VERSION,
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
                ? [...new Set(seasonal.claimedMilestoneIds.filter((id) => typeof id === "string"))].slice(0, 100)
                : []
        },
        milestoneIds: Array.isArray(source.milestoneIds)
            ? [...new Set(source.milestoneIds.filter((id) => typeof id === "string"))].slice(0, 500)
            : [],
        lifetime: {
            engagementXp: source.lifetime && typeof source.lifetime.engagementXp === "number"
                ? nonNegativeInteger(source.lifetime.engagementXp)
                : 0,
            messages: nonNegativeInteger(source.lifetime?.messages),
            commands: nonNegativeInteger(source.lifetime?.commands),
            events: nonNegativeInteger(source.lifetime?.events),
            helpedMembers: nonNegativeInteger(source.lifetime?.helpedMembers)
        },
        support: {
            resolved: nonNegativeInteger(source.support?.resolved),
            ratingCount: nonNegativeInteger(source.support?.ratingCount),
            ratingSum: nonNegativeInteger(source.support?.ratingSum),
            fiveStarReviews: nonNegativeInteger(source.support?.fiveStarReviews),
            fiveStarStreak: nonNegativeInteger(source.support?.fiveStarStreak),
            fastResponses: nonNegativeInteger(source.support?.fastResponses),
            reputation: nonNegativeInteger(source.support?.reputation),
            perfectMonths: nonNegativeInteger(source.support?.perfectMonths),
            categoryCounts: source.support?.categoryCounts && typeof source.support.categoryCounts === "object"
                ? Object.fromEntries(Object.entries(source.support.categoryCounts)
                    .filter(([key, value]) => /^[a-z0-9_-]{1,30}$/.test(key) && typeof value === "number" && Number.isFinite(value))
                    .map(([key, value]) => [key, Math.max(0, Math.floor(value))]))
                : {}
        }
    };
}
function recordEngagementProgress(state, xp, voiceMinutes, now = Date.now()) {
    const normalized = normalizePlayerProgression(state, now);
    state.schemaVersion = exports.PLAYER_PROGRESSION_VERSION;
    state.weekly = normalized.weekly;
    state.weekly.xp += Math.max(0, Math.floor(xp));
    state.lifetime.engagementXp += Math.max(0, Math.floor(xp));
    if (voiceMinutes > 0)
        state.weekly.voiceMinutes += Math.max(0, Math.floor(voiceMinutes));
    else if (xp > 0) {
        state.weekly.messages += 1;
        state.lifetime.messages += 1;
    }
    state.seasonal.xp += Math.max(0, Math.floor(xp));
}
function recordCommandProgress(state) {
    state.lifetime.commands += 1;
}
function recordCommunityProgress(state, event) {
    const events = Math.max(0, Math.floor(event.events || 0));
    const helpedMembers = Math.max(0, Math.floor(event.helpedMembers || 0));
    state.weekly.communityEvents += events;
    state.lifetime.events += events;
    state.lifetime.helpedMembers += helpedMembers;
    state.reputation += Math.max(0, Math.floor(event.reputation || 0));
    state.communityScore += Math.max(0, Math.floor(event.communityScore || 0));
    state.seasonal.communityScore += Math.max(0, Math.floor(event.communityScore || 0));
}
function awardAchievementPoints(state, points) {
    const safePoints = Math.max(0, Math.floor(points));
    state.achievementPoints += safePoints;
    state.seasonal.achievementPoints += safePoints;
}
