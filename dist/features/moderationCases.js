"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MODERATOR_ACCESS_POINT_THRESHOLD = void 0;
exports.normalizeModerationCase = normalizeModerationCase;
exports.normalizeModerationAppeal = normalizeModerationAppeal;
exports.ensureModerationCaseState = ensureModerationCaseState;
exports.createModerationCase = createModerationCase;
exports.findModerationCase = findModerationCase;
exports.listModerationCases = listModerationCases;
exports.findModerationRejoinPrior = findModerationRejoinPrior;
exports.createModerationAppeal = createModerationAppeal;
exports.parseModerationAppealOutcome = parseModerationAppealOutcome;
exports.resolveModerationAppealByTicket = resolveModerationAppealByTicket;
exports.MODERATOR_ACCESS_POINT_THRESHOLD = 1000;
function safeId(value) {
    return typeof value === "string" ? value.slice(0, 32) : "";
}
function safeText(value, max) {
    return typeof value === "string" ? value.trim().slice(0, max) : "";
}
function normalizeModerationCase(value) {
    if (!value || typeof value !== "object")
        return null;
    const source = value;
    if (!Number.isSafeInteger(source.id) || !Number.isSafeInteger(source.createdAt)
        || !safeId(source.guildId) || !safeId(source.targetId) || !safeId(source.actorId))
        return null;
    const actions = ["warning", "timeout", "kick", "ban", "tempban", "unban", "rejoin", "purge"];
    const statuses = ["active", "reversed", "uncertain", "noted"];
    if (!actions.includes(source.action))
        return null;
    if (!statuses.includes(source.status))
        return null;
    return {
        id: Number(source.id),
        guildId: safeId(source.guildId),
        targetId: safeId(source.targetId),
        actorId: safeId(source.actorId),
        actorMode: source.actorMode === "access-points" || source.actorMode === "system"
            ? source.actorMode : "administrator",
        actorAccessPoints: Math.max(0, Math.floor(Number(source.actorAccessPoints) || 0)),
        action: source.action,
        reason: safeText(source.reason, 1000) || "No reason provided",
        status: source.status,
        createdAt: Number(source.createdAt),
        updatedAt: Number.isSafeInteger(source.updatedAt) ? Number(source.updatedAt) : Number(source.createdAt),
        durationMs: Number.isSafeInteger(source.durationMs) ? Math.max(0, Number(source.durationMs)) : null,
        requestId: source.requestId ? safeId(source.requestId) : null,
        quotaReservationId: source.quotaReservationId ? safeId(source.quotaReservationId) : null,
        relatedCaseId: Number.isSafeInteger(source.relatedCaseId) ? Number(source.relatedCaseId) : null,
        appealTicketId: Number.isSafeInteger(source.appealTicketId) ? Number(source.appealTicketId) : null,
        evidence: source.evidence ? safeText(source.evidence, 500) : null
    };
}
function normalizeModerationAppeal(value) {
    if (!value || typeof value !== "object")
        return null;
    const source = value;
    if (!safeId(source.id) || !safeId(source.guildId) || !safeId(source.appellantId)
        || !Number.isSafeInteger(source.caseId) || !Number.isSafeInteger(source.ticketId)
        || !Number.isSafeInteger(source.submittedAt))
        return null;
    const status = ["pending", "approved", "denied"].includes(source.status || "")
        ? source.status : "pending";
    return {
        id: safeId(source.id),
        guildId: safeId(source.guildId),
        caseId: Number(source.caseId),
        appellantId: safeId(source.appellantId),
        ticketId: Number(source.ticketId),
        reason: safeText(source.reason, 1000) || "Appeal submitted",
        evidence: source.evidence ? safeText(source.evidence, 500) : null,
        status,
        submittedAt: Number(source.submittedAt),
        reviewedAt: Number.isSafeInteger(source.reviewedAt) ? Number(source.reviewedAt) : null,
        reviewedById: source.reviewedById ? safeId(source.reviewedById) : null,
        resolution: source.resolution ? safeText(source.resolution, 1000) : null
    };
}
function ensureModerationCaseState(state) {
    state.nextCaseId = Number.isSafeInteger(state.nextCaseId) && Number(state.nextCaseId) > 0
        ? Number(state.nextCaseId) : 1;
    state.cases = (Array.isArray(state.cases) ? state.cases : [])
        .map(normalizeModerationCase).filter((entry) => Boolean(entry)).slice(-10000);
    state.appeals = (Array.isArray(state.appeals) ? state.appeals : [])
        .map(normalizeModerationAppeal).filter((entry) => Boolean(entry)).slice(-2000);
    const highestCase = state.cases.reduce((highest, entry) => Math.max(highest, entry.id), 0);
    state.nextCaseId = Math.max(state.nextCaseId, highestCase + 1);
    return state;
}
function createModerationCase(state, input) {
    const normalized = ensureModerationCaseState(state);
    const now = input.now ?? Date.now();
    const entry = {
        ...input,
        id: Number.isSafeInteger(input.id) ? Number(input.id) : normalized.nextCaseId++,
        reason: safeText(input.reason, 1000) || "No reason provided",
        evidence: input.evidence ? safeText(input.evidence, 500) : null,
        status: input.status || "active",
        createdAt: now,
        updatedAt: now,
        durationMs: Number.isSafeInteger(input.durationMs) ? Math.max(0, Number(input.durationMs)) : null,
        requestId: input.requestId ? safeId(input.requestId) : null,
        quotaReservationId: input.quotaReservationId ? safeId(input.quotaReservationId) : null,
        relatedCaseId: input.relatedCaseId ?? null,
        appealTicketId: input.appealTicketId ?? null,
        actorAccessPoints: Math.max(0, Math.floor(input.actorAccessPoints || 0))
    };
    normalized.nextCaseId = Math.max(normalized.nextCaseId, entry.id + 1);
    normalized.cases.push(entry);
    return entry;
}
function findModerationCase(state, caseId) {
    return ensureModerationCaseState(state).cases.find(entry => entry.id === caseId) || null;
}
function listModerationCases(state, filters = {}) {
    return ensureModerationCaseState(state).cases
        .filter(entry => (!filters.guildId || entry.guildId === filters.guildId)
        && (!filters.targetId || entry.targetId === filters.targetId)
        && (!filters.actorId || entry.actorId === filters.actorId)
        && (!filters.action || entry.action === filters.action))
        .sort((left, right) => right.createdAt - left.createdAt);
}
function findModerationRejoinPrior(state, guildId, targetId, now = Date.now()) {
    return listModerationCases(state, { guildId, targetId })
        .find(entry => (entry.action === "ban" || entry.action === "tempban" || entry.action === "kick")
        && now - entry.createdAt <= 30 * 86400000) || null;
}
function createModerationAppeal(state, input) {
    const normalized = ensureModerationCaseState(state);
    const entry = normalized.cases.find(item => item.guildId === input.guildId && item.id === input.caseId);
    if (!entry)
        throw new Error(`Case #${input.caseId} does not exist.`);
    if (entry.targetId !== input.appellantId)
        throw new Error("You can only appeal your own moderation case.");
    if (normalized.appeals.some(item => item.guildId === input.guildId && item.caseId === input.caseId
        && item.status === "pending")) {
        throw new Error(`Case #${input.caseId} already has a pending appeal.`);
    }
    if (!["warning", "timeout", "kick", "ban", "tempban"].includes(entry.action)) {
        throw new Error(`Case #${input.caseId} is not an appealable moderation action.`);
    }
    const now = input.now ?? Date.now();
    const appeal = {
        id: input.id,
        guildId: input.guildId,
        caseId: input.caseId,
        appellantId: input.appellantId,
        ticketId: input.ticketId,
        reason: safeText(input.reason, 1000) || "Appeal submitted",
        evidence: input.evidence ? safeText(input.evidence, 500) : null,
        status: "pending",
        submittedAt: now,
        reviewedAt: null,
        reviewedById: null,
        resolution: null
    };
    normalized.appeals.push(appeal);
    entry.appealTicketId = input.ticketId;
    entry.updatedAt = now;
    return appeal;
}
function parseModerationAppealOutcome(reason) {
    const normalized = reason.trim().toLowerCase();
    if (/^(approved|approve|granted|grant|overturned|overturn)\b/.test(normalized))
        return "approved";
    if (/^(denied|deny|rejected|reject|upheld|uphold|no change)\b/.test(normalized))
        return "denied";
    return null;
}
function resolveModerationAppealByTicket(state, guildId, ticketId, reviewerId, reason, now = Date.now()) {
    const normalized = ensureModerationCaseState(state);
    const appeal = normalized.appeals.find(entry => entry.guildId === guildId && entry.ticketId === ticketId && entry.status === "pending") || null;
    if (!appeal)
        return null;
    const decision = parseModerationAppealOutcome(reason);
    if (!decision)
        return null;
    appeal.status = decision;
    appeal.reviewedAt = now;
    appeal.reviewedById = reviewerId;
    appeal.resolution = reason.slice(0, 1000);
    if (decision === "approved") {
        const entry = normalized.cases.find(item => item.id === appeal.caseId && item.guildId === guildId);
        if (entry) {
            entry.status = "reversed";
            entry.updatedAt = now;
        }
    }
    return appeal;
}
