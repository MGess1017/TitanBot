import fs from "node:fs";
import { randomUUID } from "node:crypto";
import { writeJsonSnapshotSync } from "./jsonPersistence";

export const SUPPORT_REVIEW_VERSION = 1;
const SNOWFLAKE = /^\d{17,21}$/;

export type SupportReview = {
    id: string;
    guildId: string;
    ticketId: number;
    ownerId: string;
    handlerId: string;
    category: string;
    rating: number;
    comment: string;
    at: number;
};

export type SupportPerformance = {
    guildId: string;
    ticketId: number;
    handlerId: string;
    category: string;
    openedAt: number;
    firstResponseAt: number | null;
    resolvedAt: number;
    outcome: string;
};

export type SupportRank = {
    name: string;
    minimumTickets: number;
    minimumRating: number;
    minimumReputation: number;
    maximumResponseMs: number;
};

export const SUPPORT_RANKS: SupportRank[] = [
    { name: "Support Recruit", minimumTickets: 0, minimumRating: 0, minimumReputation: 0, maximumResponseMs: Number.POSITIVE_INFINITY },
    { name: "Support Helper", minimumTickets: 5, minimumRating: 3.5, minimumReputation: 100, maximumResponseMs: 30 * 60_000 },
    { name: "Support Specialist", minimumTickets: 25, minimumRating: 4, minimumReputation: 1_000, maximumResponseMs: 20 * 60_000 },
    { name: "Senior Specialist", minimumTickets: 75, minimumRating: 4.3, minimumReputation: 3_500, maximumResponseMs: 15 * 60_000 },
    { name: "Titan Advisor", minimumTickets: 200, minimumRating: 4.5, minimumReputation: 10_000, maximumResponseMs: 10 * 60_000 },
    { name: "Titan Guardian", minimumTickets: 500, minimumRating: 4.7, minimumReputation: 30_000, maximumResponseMs: 7 * 60_000 },
    { name: "Mythic Guardian", minimumTickets: 1_000, minimumRating: 4.85, minimumReputation: 75_000, maximumResponseMs: 5 * 60_000 }
];

type SupportStoreData = {
    version: typeof SUPPORT_REVIEW_VERSION;
    reviews: SupportReview[];
    performance: SupportPerformance[];
};

export type SupportHandlerStats = {
    handlerId: string;
    ticketsResolved: number;
    averageRating: number | null;
    approval: number;
    responseTimeMs: number | null;
    fiveStarStreak: number;
    ratingBreakdown: [number, number, number, number, number];
    fiveStarReviews: number;
    reputation: { lifetime: number; weekly: number; monthly: number; seasonal: number };
    rank: string;
    perfectMonths: number;
    recentReviews: SupportReview[];
};

function weekKey(at: number): string {
    const date = new Date(at);
    const day = date.getUTCDay() || 7;
    date.setUTCDate(date.getUTCDate() - day + 1);
    return date.toISOString().slice(0, 10);
}

function monthKey(at: number): string {
    return new Date(at).toISOString().slice(0, 7);
}

function seasonalKey(at: number): string {
    const date = new Date(at);
    return `${date.getUTCFullYear()}-Q${Math.floor(date.getUTCMonth() / 3) + 1}`;
}

function validReview(row: SupportReview): boolean {
    return Boolean(row && typeof row.id === "string" && SNOWFLAKE.test(row.guildId)
        && SNOWFLAKE.test(row.ownerId) && SNOWFLAKE.test(row.handlerId)
        && Number.isSafeInteger(row.ticketId) && row.ticketId > 0
        && typeof row.category === "string" && Number.isInteger(row.rating) && row.rating >= 1 && row.rating <= 5
        && typeof row.comment === "string" && row.comment.length <= 500 && Number.isSafeInteger(row.at));
}

function validPerformance(row: SupportPerformance): boolean {
    return Boolean(row && SNOWFLAKE.test(row.guildId) && SNOWFLAKE.test(row.handlerId)
        && Number.isSafeInteger(row.ticketId) && row.ticketId > 0
        && typeof row.category === "string" && typeof row.outcome === "string"
        && Number.isSafeInteger(row.openedAt) && Number.isSafeInteger(row.resolvedAt)
        && (row.firstResponseAt === null || Number.isSafeInteger(row.firstResponseAt)));
}

function validate(raw: unknown): SupportStoreData {
    const data = raw as SupportStoreData;
    if (!data || data.version !== SUPPORT_REVIEW_VERSION || !Array.isArray(data.reviews)
        || !Array.isArray(data.performance) || !data.reviews.every(validReview) || !data.performance.every(validPerformance)
        || new Set(data.reviews.map(row => `${row.guildId}:${row.ticketId}`)).size !== data.reviews.length
        || new Set(data.performance.map(row => `${row.guildId}:${row.ticketId}`)).size !== data.performance.length) {
        throw new Error("Invalid support review history. Refusing to reset support data.");
    }
    return data;
}

export function supportReputationFor(performance: SupportPerformance, review?: SupportReview): number {
    let points = 10;
    if (performance.firstResponseAt && performance.firstResponseAt - performance.openedAt <= 5 * 60_000) points += 25;
    if (performance.firstResponseAt && performance.firstResponseAt - performance.openedAt <= 10 * 60_000) points += 10;
    if (review) {
        points += review.rating * 10;
        if (review.rating === 5) points += 40;
        if (review.rating >= 4 && review.comment.trim()) points += 10;
    }
    return points;
}

export class SupportReviews {
    private data: SupportStoreData;

    constructor(private readonly file: string) {
        try {
            this.data = validate(JSON.parse(fs.readFileSync(file, "utf8")));
        } catch (error) {
            if (error instanceof Error && "code" in error && error.code === "ENOENT") {
                if ([".bak", ".bak.1", ".bak.2"].some(suffix => fs.existsSync(`${file}${suffix}`))) {
                    throw new Error("Support review primary is missing. Restore authoritative history before accepting reviews.");
                }
                this.data = { version: SUPPORT_REVIEW_VERSION, reviews: [], performance: [] };
            } else throw error;
        }
    }

    performanceFor(guildId: string, ticketId: number): SupportPerformance | null {
        return structuredClone(this.data.performance.find(row => row.guildId === guildId && row.ticketId === ticketId) || null);
    }

    recordPerformance(input: Omit<SupportPerformance, "outcome"> & { outcome?: string }): SupportPerformance {
        if (this.performanceFor(input.guildId, input.ticketId)) throw new Error("This ticket performance was already recorded.");
        const row: SupportPerformance = { ...input, outcome: input.outcome || "resolved" };
        const next = { ...this.data, performance: [...this.data.performance, row] };
        this.save(next);
        return structuredClone(row);
    }

    submit(input: Omit<SupportReview, "id" | "at">): SupportReview {
        if (!Number.isInteger(input.rating) || input.rating < 1 || input.rating > 5) throw new Error("Choose a rating from 1 to 5.");
        if (input.comment.length > 500) throw new Error("Reviews are limited to 500 characters.");
        if (!this.data.performance.some(row => row.guildId === input.guildId && row.ticketId === input.ticketId
            && row.handlerId === input.handlerId && row.openedAt <= Date.now())) {
            throw new Error("This ticket is not eligible for a support review.");
        }
        if (this.data.reviews.some(row => row.guildId === input.guildId && row.ticketId === input.ticketId)) {
            throw new Error("This ticket already has a review.");
        }
        const row: SupportReview = { ...input, comment: input.comment.trim(), id: randomUUID(), at: Date.now() };
        this.save({ ...this.data, reviews: [...this.data.reviews, row] });
        return structuredClone(row);
    }

    rollbackReview(guildId: string, ticketId: number): void {
        const next = this.data.reviews.filter(review =>
            review.guildId !== guildId || review.ticketId !== ticketId);
        if (next.length === this.data.reviews.length) return;
        this.save({ ...this.data, reviews: next });
    }

    stats(guildId: string, handlerId: string, now = Date.now(), seasonOnly = false): SupportHandlerStats {
        const eligibleTicketIds = new Set(this.data.performance
            .filter(row => row.guildId === guildId && row.handlerId === handlerId
                && (!seasonOnly || seasonalKey(row.resolvedAt) === seasonalKey(now)))
            .map(row => row.ticketId));
        const performance = this.data.performance.filter(row => row.guildId === guildId && row.handlerId === handlerId
            && (!seasonOnly || seasonalKey(row.resolvedAt) === seasonalKey(now)));
        const reviews = this.data.reviews.filter(row => row.guildId === guildId && row.handlerId === handlerId
            && eligibleTicketIds.has(row.ticketId));
        const sortedReviews = reviews.slice().sort((a, b) => b.at - a.at);
        const ratingBreakdown: SupportHandlerStats["ratingBreakdown"] = [0, 0, 0, 0, 0];
        for (const review of reviews) ratingBreakdown[5 - review.rating] += 1;
        const averageRating = reviews.length
            ? reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length
            : null;
        const responseTimes = performance
            .filter(row => row.firstResponseAt !== null)
            .map(row => row.firstResponseAt! - row.openedAt)
            .filter(value => value >= 0);
        const responseTimeMs = responseTimes.length
            ? Math.round(responseTimes.reduce((sum, value) => sum + value, 0) / responseTimes.length)
            : null;
        let fiveStarStreak = 0;
        for (const review of sortedReviews) {
            if (review.rating !== 5) break;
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
        const monthlyReviews = new Map<string, SupportReview[]>();
        for (const review of reviews) {
            const key = monthKey(review.at);
            monthlyReviews.set(key, [...(monthlyReviews.get(key) || []), review]);
        }
        const perfectMonths = [...monthlyReviews.values()]
            .filter(month => month.length >= 10 && month.every(review => review.rating === 5))
            .length;
        const rank = SUPPORT_RANKS.filter(candidate =>
            performance.length >= candidate.minimumTickets
            && (averageRating ?? 0) >= candidate.minimumRating
            && reputationLifetime >= candidate.minimumReputation
            && (responseTimeMs ?? Number.POSITIVE_INFINITY) <= candidate.maximumResponseMs
        )[Math.max(0, SUPPORT_RANKS.filter(candidate =>
            performance.length >= candidate.minimumTickets
            && (averageRating ?? 0) >= candidate.minimumRating
            && reputationLifetime >= candidate.minimumReputation
            && (responseTimeMs ?? Number.POSITIVE_INFINITY) <= candidate.maximumResponseMs
        ).length - 1)]?.name || SUPPORT_RANKS[0].name;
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

    leaderboard(guildId: string, metric: "rating" | "tickets" | "reputation" | "response" | "fiveStar", seasonOnly = false, now = Date.now()): SupportHandlerStats[] {
        const handlerIds = [...new Set(this.data.performance.filter(row => row.guildId === guildId
            && (!seasonOnly || seasonalKey(row.resolvedAt) === seasonalKey(now))).map(row => row.handlerId))];
        return handlerIds.map(handlerId => this.stats(guildId, handlerId, now, seasonOnly))
            .sort((a, b) => {
                if (metric === "rating") return (b.averageRating ?? -1) - (a.averageRating ?? -1) || b.ticketsResolved - a.ticketsResolved;
                if (metric === "tickets") return b.ticketsResolved - a.ticketsResolved;
                if (metric === "reputation") return (seasonOnly ? b.reputation.seasonal : b.reputation.lifetime) - (seasonOnly ? a.reputation.seasonal : a.reputation.lifetime);
                if (metric === "response") return (a.responseTimeMs ?? Number.POSITIVE_INFINITY) - (b.responseTimeMs ?? Number.POSITIVE_INFINITY);
                return b.fiveStarReviews - a.fiveStarReviews;
            });
    }

    private save(data: SupportStoreData): void {
        validate(data);
        writeJsonSnapshotSync(this.file, data);
        this.data = data;
    }
}

