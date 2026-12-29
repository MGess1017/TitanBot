export const MODERATOR_ACCESS_POINT_THRESHOLD = 1_000;

export type ModerationCaseAction =
    | "warning" | "timeout" | "kick" | "ban" | "tempban" | "unban" | "rejoin" | "purge";
export type ModerationCaseStatus = "active" | "reversed" | "uncertain" | "noted";
export type ModerationAppealDecision = "approved" | "denied";
export type ModerationAppealStatus = "pending" | ModerationAppealDecision;

export type ModerationCase = {
    id: number;
    guildId: string;
    targetId: string;
    actorId: string;
    actorMode: "administrator" | "access-points" | "system";
    actorAccessPoints: number;
    action: ModerationCaseAction;
    reason: string;
    status: ModerationCaseStatus;
    createdAt: number;
    updatedAt: number;
    durationMs: number | null;
    requestId: string | null;
    quotaReservationId: string | null;
    relatedCaseId: number | null;
    appealTicketId: number | null;
    evidence: string | null;
};

export type ModerationAppeal = {
    id: string;
    guildId: string;
    caseId: number;
    appellantId: string;
    ticketId: number;
    reason: string;
    evidence: string | null;
    status: ModerationAppealStatus;
    submittedAt: number;
    reviewedAt: number | null;
    reviewedById: string | null;
    resolution: string | null;
};

export type ModerationCaseState = {
    nextCaseId: number;
    cases?: ModerationCase[];
    appeals?: ModerationAppeal[];
};

export type CreateModerationCaseInput = Omit<ModerationCase, "id" | "createdAt" | "updatedAt" | "status"> & {
    id?: number;
    status?: ModerationCaseStatus;
    now?: number;
};

function safeId(value: unknown): string {
    return typeof value === "string" ? value.slice(0, 32) : "";
}

function safeText(value: unknown, max: number): string {
    return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export function normalizeModerationCase(value: unknown): ModerationCase | null {
    if (!value || typeof value !== "object") return null;
    const source = value as Partial<ModerationCase>;
    if (!Number.isSafeInteger(source.id) || !Number.isSafeInteger(source.createdAt)
        || !safeId(source.guildId) || !safeId(source.targetId) || !safeId(source.actorId)) return null;
    const actions: ModerationCaseAction[] = ["warning", "timeout", "kick", "ban", "tempban", "unban", "rejoin", "purge"];
    const statuses: ModerationCaseStatus[] = ["active", "reversed", "uncertain", "noted"];
    if (!actions.includes(source.action as ModerationCaseAction)) return null;
    if (!statuses.includes(source.status as ModerationCaseStatus)) return null;
    return {
        id: Number(source.id),
        guildId: safeId(source.guildId),
        targetId: safeId(source.targetId),
        actorId: safeId(source.actorId),
        actorMode: source.actorMode === "access-points" || source.actorMode === "system"
            ? source.actorMode : "administrator",
        actorAccessPoints: Math.max(0, Math.floor(Number(source.actorAccessPoints) || 0)),
        action: source.action as ModerationCaseAction,
        reason: safeText(source.reason, 1_000) || "No reason provided",
        status: source.status as ModerationCaseStatus,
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

export function normalizeModerationAppeal(value: unknown): ModerationAppeal | null {
    if (!value || typeof value !== "object") return null;
    const source = value as Partial<ModerationAppeal>;
    if (!safeId(source.id) || !safeId(source.guildId) || !safeId(source.appellantId)
        || !Number.isSafeInteger(source.caseId) || !Number.isSafeInteger(source.ticketId)
        || !Number.isSafeInteger(source.submittedAt)) return null;
    const status = ["pending", "approved", "denied"].includes(source.status || "")
        ? source.status as ModerationAppealStatus : "pending";
    return {
        id: safeId(source.id),
        guildId: safeId(source.guildId),
        caseId: Number(source.caseId),
        appellantId: safeId(source.appellantId),
        ticketId: Number(source.ticketId),
        reason: safeText(source.reason, 1_000) || "Appeal submitted",
        evidence: source.evidence ? safeText(source.evidence, 500) : null,
        status,
        submittedAt: Number(source.submittedAt),
        reviewedAt: Number.isSafeInteger(source.reviewedAt) ? Number(source.reviewedAt) : null,
        reviewedById: source.reviewedById ? safeId(source.reviewedById) : null,
        resolution: source.resolution ? safeText(source.resolution, 1_000) : null
    };
}

export function ensureModerationCaseState(state: ModerationCaseState): Required<Pick<ModerationCaseState, "cases" | "appeals">> & ModerationCaseState {
    state.nextCaseId = Number.isSafeInteger(state.nextCaseId) && Number(state.nextCaseId) > 0
        ? Number(state.nextCaseId) : 1;
    state.cases = (Array.isArray(state.cases) ? state.cases : [])
        .map(normalizeModerationCase).filter((entry): entry is ModerationCase => Boolean(entry)).slice(-10_000);
    state.appeals = (Array.isArray(state.appeals) ? state.appeals : [])
        .map(normalizeModerationAppeal).filter((entry): entry is ModerationAppeal => Boolean(entry)).slice(-2_000);
    const highestCase = state.cases.reduce((highest, entry) => Math.max(highest, entry.id), 0);
    state.nextCaseId = Math.max(state.nextCaseId, highestCase + 1);
    return state as Required<Pick<ModerationCaseState, "cases" | "appeals">> & ModerationCaseState;
}

export function createModerationCase(state: ModerationCaseState, input: CreateModerationCaseInput): ModerationCase {
    const normalized = ensureModerationCaseState(state);
    const now = input.now ?? Date.now();
    const entry: ModerationCase = {
        ...input,
        id: Number.isSafeInteger(input.id) ? Number(input.id) : normalized.nextCaseId++,
        reason: safeText(input.reason, 1_000) || "No reason provided",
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

export function findModerationCase(state: ModerationCaseState, caseId: number): ModerationCase | null {
    return ensureModerationCaseState(state).cases.find(entry => entry.id === caseId) || null;
}

export function listModerationCases(
    state: ModerationCaseState,
    filters: { guildId?: string; targetId?: string; actorId?: string; action?: ModerationCaseAction } = {}
): ModerationCase[] {
    return ensureModerationCaseState(state).cases
        .filter(entry => (!filters.guildId || entry.guildId === filters.guildId)
            && (!filters.targetId || entry.targetId === filters.targetId)
            && (!filters.actorId || entry.actorId === filters.actorId)
            && (!filters.action || entry.action === filters.action))
        .sort((left, right) => right.createdAt - left.createdAt);
}

export function findModerationRejoinPrior(
    state: ModerationCaseState,
    guildId: string,
    targetId: string,
    now = Date.now()
): ModerationCase | null {
    return listModerationCases(state, { guildId, targetId })
        .find(entry => (entry.action === "ban" || entry.action === "tempban" || entry.action === "kick")
            && now - entry.createdAt <= 30 * 86_400_000) || null;
}

export function createModerationAppeal(
    state: ModerationCaseState,
    input: Omit<ModerationAppeal, "id" | "status" | "submittedAt" | "reviewedAt" | "reviewedById" | "resolution"> & {
        id: string;
        now?: number;
    }
): ModerationAppeal {
    const normalized = ensureModerationCaseState(state);
    const entry = normalized.cases.find(item => item.guildId === input.guildId && item.id === input.caseId);
    if (!entry) throw new Error(`Case #${input.caseId} does not exist.`);
    if (entry.targetId !== input.appellantId) throw new Error("You can only appeal your own moderation case.");
    if (normalized.appeals.some(item => item.guildId === input.guildId && item.caseId === input.caseId
        && item.status === "pending")) {
        throw new Error(`Case #${input.caseId} already has a pending appeal.`);
    }
    if (!["warning", "timeout", "kick", "ban", "tempban"].includes(entry.action)) {
        throw new Error(`Case #${input.caseId} is not an appealable moderation action.`);
    }
    const now = input.now ?? Date.now();
    const appeal: ModerationAppeal = {
        id: input.id,
        guildId: input.guildId,
        caseId: input.caseId,
        appellantId: input.appellantId,
        ticketId: input.ticketId,
        reason: safeText(input.reason, 1_000) || "Appeal submitted",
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

export function parseModerationAppealOutcome(reason: string): ModerationAppealDecision | null {
    const normalized = reason.trim().toLowerCase();
    if (/^(approved|approve|granted|grant|overturned|overturn)\b/.test(normalized)) return "approved";
    if (/^(denied|deny|rejected|reject|upheld|uphold|no change)\b/.test(normalized)) return "denied";
    return null;
}

export function resolveModerationAppealByTicket(
    state: ModerationCaseState,
    guildId: string,
    ticketId: number,
    reviewerId: string,
    reason: string,
    now = Date.now()
): ModerationAppeal | null {
    const normalized = ensureModerationCaseState(state);
    const appeal = normalized.appeals.find(entry =>
        entry.guildId === guildId && entry.ticketId === ticketId && entry.status === "pending"
    ) || null;
    if (!appeal) return null;
    const decision = parseModerationAppealOutcome(reason);
    if (!decision) return null;
    appeal.status = decision;
    appeal.reviewedAt = now;
    appeal.reviewedById = reviewerId;
    appeal.resolution = reason.slice(0, 1_000);
    if (decision === "approved") {
        const entry = normalized.cases.find(item => item.id === appeal.caseId && item.guildId === guildId);
        if (entry) {
            entry.status = "reversed";
            entry.updatedAt = now;
        }
    }
    return appeal;
}
