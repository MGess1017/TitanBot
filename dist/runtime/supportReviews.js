"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.SupportReviews = exports.SUPPORT_RANKS = exports.SUPPORT_REVIEW_VERSION = void 0;
exports.supportReputationFor = supportReputationFor;
const node_fs_1 = __importDefault(require("node:fs"));
const node_crypto_1 = require("node:crypto");
const jsonPersistence_1 = require("./jsonPersistence");
exports.SUPPORT_REVIEW_VERSION = 1;
const SNOWFLAKE = /^\d{17,21}$/;
exports.SUPPORT_RANKS = [
    { name: "Support Recruit", minimumTickets: 0, minimumRating: 0, minimumReputation: 0, maximumResponseMs: Number.POSITIVE_INFINITY },
    { name: "Support Helper", minimumTickets: 5, minimumRating: 3.5, minimumReputation: 100, maximumResponseMs: 30 * 60000 },
    { name: "Support Specialist", minimumTickets: 25, minimumRating: 4, minimumReputation: 1000, maximumResponseMs: 20 * 60000 },
    { name: "Senior Specialist", minimumTickets: 75, minimumRating: 4.3, minimumReputation: 3500, maximumResponseMs: 15 * 60000 },
    { name: "Titan Advisor", minimumTickets: 200, minimumRating: 4.5, minimumReputation: 10000, maximumResponseMs: 10 * 60000 },
    { name: "Titan Guardian", minimumTickets: 500, minimumRating: 4.7, minimumReputation: 30000, maximumResponseMs: 7 * 60000 },
    { name: "Mythic Guardian", minimumTickets: 1000, minimumRating: 4.85, minimumReputation: 75000, maximumResponseMs: 5 * 60000 }
];
function weekKey(at) {
    const date = new Date(at);
    const day = date.getUTCDay() || 7;
    date.setUTCDate(date.getUTCDate() - day + 1);
    return date.toISOString().slice(0, 10);
}
function monthKey(at) {
    return new Date(at).toISOString().slice(0, 7);
}
function seasonalKey(at) {
    const date = new Date(at);
    return `${date.getUTCFullYear()}-Q${Math.floor(date.getUTCMonth() / 3) + 1}`;
}
function validReview(row) {
    return Boolean(row && typeof row.id === "string" && SNOWFLAKE.test(row.guildId)
        && SNOWFLAKE.test(row.ownerId) && SNOWFLAKE.test(row.handlerId)
        && Number.isSafeInteger(row.ticketId) && row.ticketId > 0
        && typeof row.category === "string" && Number.isInteger(row.rating) && row.rating >= 1 && row.rating <= 5
        && typeof row.comment === "string" && row.comment.length <= 500 && Number.isSafeInteger(row.at));
}
function validPerformance(row) {
    return Boolean(row && SNOWFLAKE.test(row.guildId) && SNOWFLAKE.test(row.handlerId)
        && Number.isSafeInteger(row.ticketId) && row.ticketId > 0
        && typeof row.category === "string" && typeof row.outcome === "string"
        && Number.isSafeInteger(row.openedAt) && Number.isSafeInteger(row.resolvedAt)
        && (row.firstResponseAt === null || Number.isSafeInteger(row.firstResponseAt)));
}
function validate(raw) {
    const data = raw;
    if (!data || data.version !== exports.SUPPORT_REVIEW_VERSION || !Array.isArray(data.reviews)
        || !Array.isArray(data.performance) || !data.reviews.every(validReview) || !data.performance.every(validPerformance)
        || new Set(data.reviews.map(row => `${row.guildId}:${row.ticketId}`)).size !== data.reviews.length
        || new Set(data.performance.map(row => `${row.guildId}:${row.ticketId}`)).size !== data.performance.length) {
        throw new Error("Invalid support review history. Refusing to reset support data.");
    }
    return data;
}
function supportReputationFor(performance, review) {
    let points = 10;
    if (performance.firstResponseAt && performance.firstResponseAt - performance.openedAt <= 5 * 60000)
        points += 25;
    if (performance.firstResponseAt && performance.firstResponseAt - performance.openedAt <= 10 * 60000)
        points += 10;
    if (review) {
        points += review.rating * 10;
        if (review.rating === 5)
            points += 40;
        if (review.rating >= 4 && review.comment.trim())
            points += 10;
    }
    return points;
}
class SupportReviews {
    constructor(file) {
        this.file = file;
        try {
            this.data = validate(JSON.parse(node_fs_1.default.readFileSync(file, "utf8")));
        }
        catch (error) {
            if (error instanceof Error && "code" in error && error.code === "ENOENT") {
                if ([".bak", ".bak.1", ".bak.2"].some(suffix => node_fs_1.default.existsSync(`${file}${suffix}`))) {
                    throw new Error("Support review primary is missing. Restore authoritative history before accepting reviews.");
                }
                this.data = { version: exports.SUPPORT_REVIEW_VERSION, reviews: [], performance: [] };
            }
            else
                throw error;
        }
    }
    performanceFor(guildId, ticketId) {
        return structuredClone(this.data.performance.find(row => row.guildId === guildId && row.ticketId === ticketId) || null);
    }
    recordPerformance(input) {
        if (this.performanceFor(input.guildId, input.ticketId))
            throw new Error("This ticket performance was already recorded.");
        const row = { ...input, outcome: input.outcome || "resolved" };
        const next = { ...this.data, performance: [...this.data.performance, row] };
        this.save(next);
        return structuredClone(row);
    }
    submit(input) {
        if (!Number.isInteger(input.rating) || input.rating < 1 || input.rating > 5)
            throw new Error("Choose a rating from 1 to 5.");
        if (input.comment.length > 500)
            throw new Error("Reviews are limited to 500 characters.");
        if (!this.data.performance.some(row => row.guildId === input.guildId && row.ticketId === input.ticketId
            && row.handlerId === input.handlerId && row.openedAt <= Date.now())) {
            throw new Error("This ticket is not eligible for a support review.");
        }
        if (this.data.reviews.some(row => row.guildId === input.guildId && row.ticketId === input.ticketId)) {
            throw new Error("This ticket already has a review.");
        }
        const row = { ...input, comment: input.comment.trim(), id: (0, node_crypto_1.randomUUID)(), at: Date.now() };
        this.save({ ...this.data, reviews: [...this.data.reviews, row] });
        return structuredClone(row);
    }
    rollbackReview(guildId, ticketId) {
        const next = this.data.reviews.filter(review => review.guildId !== guildId || review.ticketId !== ticketId);
        if (next.length === this.data.reviews.length)
            return;
        this.save({ ...this.data, reviews: next });
    }
    stats(guildId, handlerId, now = Date.now(), seasonOnly = false) {
        const eligibleTicketIds = new Set(this.data.performance
            .filter(row => row.guildId === guildId && row.handlerId === handlerId
            && (!seasonOnly || seasonalKey(row.resolvedAt) === seasonalKey(now)))
            .map(row => row.ticketId));
        const performance = this.data.performance.filter(row => row.guildId === guildId && row.handlerId === handlerId
            && (!seasonOnly || seasonalKey(row.resolvedAt) === seasonalKey(now)));
        const reviews = this.data.reviews.filter(row => row.guildId === guildId && row.handlerId === handlerId
            && eligibleTicketIds.has(row.ticketId));
        const sortedReviews = reviews.slice().sort((a, b) => b.at - a.at);
        const ratingBreakdown = [0, 0, 0, 0, 0];
        for (const review of reviews)
            ratingBreakdown[5 - review.rating] += 1;
        const averageRating = reviews.length
            ? reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length
            : null;
        const responseTimes = performance
            .filter(row => row.firstResponseAt !== null)
            .map(row => row.firstResponseAt - row.openedAt)
            .filter(value => value >= 0);
        const responseTimeMs = responseTimes.length
            ? Math.round(responseTimes.reduce((sum, value) => sum + value, 0) / responseTimes.length)
            : null;
        let fiveStarStreak = 0;
        for (const review of sortedReviews) {
            if (review.rating !== 5)
                break;
            fiveStarStreak += 1;
        }
        const currentWeek = weekKey(now);
        const currentMonth = monthKey(now);
        const currentSeason = seasonalKey(now);
        const reputationLifetime = performance.reduce((sum, row) => sum + supportReputationFor(row, reviews.find(review => review.ticketId === row.ticketId)), 0);
        const reputationWeekly = performance.filter(row => weekKey(row.resolvedAt) === currentWeek)
            .reduce((sum, row) => sum + supportReputationFor(row, reviews.find(review => review.ticketId === row.ticketId)), 0);
        const reputationMonthly = performance.filter(row => monthKey(row.resolvedAt) === currentMonth)
            .reduce((sum, row) => sum + supportReputationFor(row, reviews.find(review => review.ticketId === row.ticketId)), 0);
        const reputationSeasonal = performance.filter(row => seasonalKey(row.resolvedAt) === currentSeason)
            .reduce((sum, row) => sum + supportReputationFor(row, reviews.find(review => review.ticketId === row.ticketId)), 0);
        const monthlyReviews = new Map();
        for (const review of reviews) {
            const key = monthKey(review.at);
            monthlyReviews.set(key, [...(monthlyReviews.get(key) || []), review]);
        }
        const perfectMonths = [...monthlyReviews.values()]
            .filter(month => month.length >= 10 && month.every(review => review.rating === 5))
            .length;
        const rank = exports.SUPPORT_RANKS.filter(candidate => performance.length >= candidate.minimumTickets
            && (averageRating ?? 0) >= candidate.minimumRating
            && reputationLifetime >= candidate.minimumReputation
            && (responseTimeMs ?? Number.POSITIVE_INFINITY) <= candidate.maximumResponseMs)[Math.max(0, exports.SUPPORT_RANKS.filter(candidate => performance.length >= candidate.minimumTickets
            && (averageRating ?? 0) >= candidate.minimumRating
            && reputationLifetime >= candidate.minimumReputation
            && (responseTimeMs ?? Number.POSITIVE_INFINITY) <= candidate.maximumResponseMs).length - 1)]?.name || exports.SUPPORT_RANKS[0].name;
        return {
            handlerId,
            ticketsResolved: performance.length,
            averageRating,
            approval: reviews.length ? Math.round(reviews.filter(review => review.rating >= 4).length / reviews.length * 100) : 0,
            responseTimeMs,
            fiveStarStreak,
            ratingBreakdown,
            fiveStarReviews: ratingBreakdown[0],
            reputation: {
                lifetime: reputationLifetime,
                weekly: reputationWeekly,
                monthly: reputationMonthly,
                seasonal: reputationSeasonal
            },
            rank,
            perfectMonths,
            recentReviews: structuredClone(sortedReviews.slice(0, 5))
        };
    }
    leaderboard(guildId, metric, seasonOnly = false, now = Date.now()) {
        const handlerIds = [...new Set(this.data.performance.filter(row => row.guildId === guildId
                && (!seasonOnly || seasonalKey(row.resolvedAt) === seasonalKey(now))).map(row => row.handlerId))];
        return handlerIds.map(handlerId => this.stats(guildId, handlerId, now, seasonOnly))
            .sort((a, b) => {
            if (metric === "rating")
                return (b.averageRating ?? -1) - (a.averageRating ?? -1) || b.ticketsResolved - a.ticketsResolved;
            if (metric === "tickets")
                return b.ticketsResolved - a.ticketsResolved;
            if (metric === "reputation")
                return (seasonOnly ? b.reputation.seasonal : b.reputation.lifetime) - (seasonOnly ? a.reputation.seasonal : a.reputation.lifetime);
            if (metric === "response")
                return (a.responseTimeMs ?? Number.POSITIVE_INFINITY) - (b.responseTimeMs ?? Number.POSITIVE_INFINITY);
            return b.fiveStarReviews - a.fiveStarReviews;
        });
    }
    save(data) {
        validate(data);
        (0, jsonPersistence_1.writeJsonSnapshotSync)(this.file, data);
        this.data = data;
    }
}
exports.SupportReviews = SupportReviews;
