"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PromotionStore = exports.PROMOTION_RANKS = exports.PROMOTION_GOLDEN_TICKET_ODDS = exports.PROMOTION_PASS_SCORE = void 0;
const node_crypto_1 = require("node:crypto");
const jsonPersistence_1 = require("../runtime/jsonPersistence");
const promotionQuestions_1 = require("./promotionQuestions");
exports.PROMOTION_PASS_SCORE = 25;
exports.PROMOTION_GOLDEN_TICKET_ODDS = 100;
exports.PROMOTION_RANKS = ["Owner", "Admiral", "Shaman", "Grunt", "Initiate"];
function isRecord(value) {
    return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
function parseAttempt(raw) {
    if (!isRecord(raw)
        || typeof raw.id !== "string"
        || typeof raw.guildId !== "string"
        || typeof raw.candidateId !== "string"
        || typeof raw.requestedById !== "string"
        || !Number.isInteger(raw.versionId)
        || !Array.isArray(raw.answers)
        || raw.answers.length !== 30)
        return null;
    const status = ["active", "failed", "pending", "approved", "denied"].includes(String(raw.status))
        ? raw.status : "failed";
    const rank = exports.PROMOTION_RANKS.includes(raw.rank) && raw.rank !== "Owner"
        ? raw.rank : null;
    const questionOrder = Array.isArray(raw.questionOrder)
        && raw.questionOrder.length === 30
        && new Set(raw.questionOrder).size === 30
        && raw.questionOrder.every(value => Number.isInteger(value) && Number(value) >= 0 && Number(value) < 30)
        ? raw.questionOrder.map(Number)
        : Array.from({ length: 30 }, (_, index) => index);
    const optionOrders = Array.isArray(raw.optionOrders)
        && raw.optionOrders.length === 30
        && raw.optionOrders.every(order => Array.isArray(order) && order.length === 4
            && new Set(order).size === 4 && order.every(value => Number.isInteger(value) && Number(value) >= 0 && Number(value) < 4))
        ? raw.optionOrders.map(order => order.map(Number))
        : Array.from({ length: 30 }, () => [0, 1, 2, 3]);
    return {
        id: raw.id, guildId: raw.guildId, candidateId: raw.candidateId, requestedById: raw.requestedById,
        versionId: Number(raw.versionId),
        questionOrder,
        optionOrders,
        answers: raw.answers.map(answer => Number.isInteger(answer) && Number(answer) >= 0 && Number(answer) <= 3 ? Number(answer) : null),
        page: Math.max(0, Math.min(7, Number.isInteger(raw.page) ? Number(raw.page) : 0)),
        status,
        score: Number.isInteger(raw.score) ? Number(raw.score) : null,
        qualified: raw.qualified === true,
        rank,
        reviewReason: typeof raw.reviewReason === "string" ? raw.reviewReason.slice(0, 500) : "",
        reviewedById: typeof raw.reviewedById === "string" ? raw.reviewedById : null,
        createdAt: Number(raw.createdAt) || Date.now(),
        completedAt: Number(raw.completedAt) || null,
        reviewedAt: Number(raw.reviewedAt) || null,
        inviteDeliveryFailed: raw.inviteDeliveryFailed === true,
        decisionDeliveryFailed: raw.decisionDeliveryFailed === true,
        goldenTicket: raw.goldenTicket === true
    };
}
function parseSnapshot(raw) {
    if (!isRecord(raw) || raw.schemaVersion !== 1 || !Array.isArray(raw.attempts))
        return null;
    return { schemaVersion: 1, attempts: raw.attempts.map(parseAttempt).filter((item) => Boolean(item)) };
}
class PromotionStore {
    constructor(filePath) {
        this.filePath = filePath;
        this.snapshot = (0, jsonPersistence_1.readJsonSnapshot)(filePath, parseSnapshot, { schemaVersion: 1, attempts: [] });
    }
    save() {
        (0, jsonPersistence_1.queueJsonWrite)(this.filePath, this.snapshot);
    }
    start(guildId, candidateId, requestedById, now = Date.now(), random = node_crypto_1.randomInt) {
        const existing = this.snapshot.attempts.find(attempt => attempt.guildId === guildId && attempt.candidateId === candidateId
            && (attempt.status === "active" || attempt.status === "pending" || attempt.status === "approved"));
        if (existing) {
            if (existing.status === "active")
                throw new Error("That candidate already has an active test.");
            if (existing.status === "pending")
                throw new Error("That candidate already passed and is awaiting owner review.");
            throw new Error("That candidate has already been promoted.");
        }
        const attemptedVersions = new Set(this.snapshot.attempts
            .filter(attempt => attempt.guildId === guildId && attempt.candidateId === candidateId)
            .filter(attempt => !attempt.goldenTicket)
            .map(attempt => attempt.versionId));
        const goldenTicket = random(exports.PROMOTION_GOLDEN_TICKET_ODDS) === 0;
        const availableVersion = goldenTicket
            ? null
            : promotionQuestions_1.PROMOTION_VERSIONS.find(version => !attemptedVersions.has(version.id));
        if (!goldenTicket && !availableVersion)
            throw new Error("That candidate has completed all seven promotion test versions.");
        const attempt = {
            id: (0, node_crypto_1.randomUUID)(), guildId, candidateId, requestedById,
            versionId: availableVersion?.id || 0,
            questionOrder: shuffle(Array.from({ length: 30 }, (_, index) => index)),
            optionOrders: Array.from({ length: 30 }, () => shuffle([0, 1, 2, 3])),
            answers: Array.from({ length: 30 }, () => null),
            page: 0, status: goldenTicket ? "pending" : "active", score: goldenTicket ? 30 : null,
            qualified: goldenTicket, rank: null,
            reviewReason: goldenTicket ? "Golden Ticket awarded; Owner discretion required." : "",
            reviewedById: null, createdAt: now, completedAt: goldenTicket ? now : null, reviewedAt: null,
            inviteDeliveryFailed: false, decisionDeliveryFailed: false, goldenTicket
        };
        this.snapshot.attempts.push(attempt);
        this.save();
        return structuredClone(attempt);
    }
    get(id) {
        const attempt = this.snapshot.attempts.find(item => item.id === id);
        return attempt ? structuredClone(attempt) : null;
    }
    markInviteDelivery(id, failed) {
        const attempt = this.snapshot.attempts.find(item => item.id === id);
        if (!attempt || (attempt.status !== "active" && !(attempt.goldenTicket && attempt.status === "pending")))
            return;
        attempt.inviteDeliveryFailed = failed;
        this.save();
    }
    markDecisionDelivery(id, failed) {
        const attempt = this.snapshot.attempts.find(item => item.id === id);
        if (!attempt || (attempt.status !== "approved" && attempt.status !== "denied"))
            return;
        attempt.decisionDeliveryFailed = failed;
        this.save();
    }
    list(guildId) {
        return this.snapshot.attempts.filter(attempt => attempt.guildId === guildId)
            .sort((a, b) => b.createdAt - a.createdAt).map(attempt => structuredClone(attempt));
    }
    answer(id, candidateId, questionIndex, answerIndex) {
        const attempt = this.snapshot.attempts.find(item => item.id === id);
        if (!attempt || attempt.candidateId !== candidateId || attempt.status !== "active") {
            throw new Error("This promotion test is no longer active.");
        }
        if (!Number.isInteger(questionIndex) || questionIndex < 0 || questionIndex >= attempt.answers.length
            || !Number.isInteger(answerIndex) || answerIndex < 0 || answerIndex > 3) {
            throw new Error("That test response is invalid.");
        }
        attempt.answers[questionIndex] = answerIndex;
        this.save();
        return structuredClone(attempt);
    }
    setPage(id, candidateId, page) {
        const attempt = this.snapshot.attempts.find(item => item.id === id);
        if (!attempt || attempt.candidateId !== candidateId || attempt.status !== "active") {
            throw new Error("This promotion test is no longer active.");
        }
        attempt.page = Math.max(0, Math.min(7, Math.floor(page)));
        this.save();
        return structuredClone(attempt);
    }
    submit(id, candidateId, now = Date.now()) {
        const attempt = this.snapshot.attempts.find(item => item.id === id);
        if (!attempt || attempt.candidateId !== candidateId || attempt.status !== "active") {
            throw new Error("This promotion test is no longer active.");
        }
        if (attempt.answers.some(answer => answer === null))
            throw new Error("Answer all 30 questions before submitting.");
        const result = (0, promotionQuestions_1.scorePromotionAnswers)(attempt.versionId, attempt.answers);
        attempt.score = result.score;
        attempt.qualified = result.qualified;
        attempt.completedAt = now;
        attempt.status = result.qualified ? "pending" : "failed";
        this.save();
        return structuredClone(attempt);
    }
    decide(id, reviewerId, approved, rank, reason) {
        const attempt = this.snapshot.attempts.find(item => item.id === id);
        if (!attempt || attempt.status !== "pending" || !attempt.qualified)
            throw new Error("That test is not awaiting promotion review.");
        if (approved && (!rank || !exports.PROMOTION_RANKS.includes(rank)))
            throw new Error("Choose a valid non-owner promotion rank.");
        attempt.status = approved ? "approved" : "denied";
        attempt.rank = approved ? rank : null;
        attempt.reviewReason = reason.trim().slice(0, 500);
        attempt.reviewedById = reviewerId;
        attempt.reviewedAt = Date.now();
        this.save();
        return structuredClone(attempt);
    }
}
exports.PromotionStore = PromotionStore;
function shuffle(values, random = node_crypto_1.randomInt) {
    const result = [...values];
    for (let index = result.length - 1; index > 0; index--) {
        const target = random(index + 1);
        [result[index], result[target]] = [result[target], result[index]];
    }
    return result;
}
