"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.parseModerationAppealOutcome = void 0;
exports.saveModerationStore = saveModerationStore;
exports.ensureGuildModeration = ensureGuildModeration;
exports.getGuildPanelMessageId = getGuildPanelMessageId;
exports.setGuildPanelMessageId = setGuildPanelMessageId;
exports.getGuildUserReports = getGuildUserReports;
exports.recordModerationCase = recordModerationCase;
exports.getModerationCase = getModerationCase;
exports.getModerationCases = getModerationCases;
exports.reverseLatestModerationCase = reverseLatestModerationCase;
exports.parseAppealCaseId = parseAppealCaseId;
exports.validateModerationAppeal = validateModerationAppeal;
exports.submitModerationAppeal = submitModerationAppeal;
exports.resolveModerationAppealTicket = resolveModerationAppealTicket;
exports.hasPendingModerationAppeal = hasPendingModerationAppeal;
exports.getModerationRejoinPrior = getModerationRejoinPrior;
exports.recordModerationRejoin = recordModerationRejoin;
exports.parseUserIdFromReportTarget = parseUserIdFromReportTarget;
exports.submitFormalUserReport = submitFormalUserReport;
exports.resolveFormalUserReport = resolveFormalUserReport;
exports.parseDurationMs = parseDurationMs;
exports.sendModLog = sendModLog;
// Moderation storage, member reports, and mod logs.
const discord_js_1 = require("discord.js");
const config_1 = require("../core/config");
const client_1 = require("../core/client");
const audit_1 = require("../core/audit");
const storage_1 = require("../core/storage");
const embeds_1 = require("../ui/embeds");
const moderationCases_1 = require("../../features/moderationCases");
const node_crypto_1 = require("node:crypto");
var moderationCases_2 = require("../../features/moderationCases");
Object.defineProperty(exports, "parseModerationAppealOutcome", { enumerable: true, get: function () { return moderationCases_2.parseModerationAppealOutcome; } });
function readModerationStore() {
    return (0, storage_1.readJsonWithBackup)(config_1.MOD_DATA_FILE, raw => {
        const candidate = raw;
        if (candidate && candidate.guilds && typeof candidate.guilds === "object") {
            return { guilds: candidate.guilds };
        }
        return null;
    }, { guilds: {} });
}
const moderationStore = readModerationStore();
function saveModerationStore() {
    (0, storage_1.writeJsonAtomic)(config_1.MOD_DATA_FILE, moderationStore);
}
function ensureGuildModeration(guildId) {
    if (!moderationStore.guilds[guildId]) {
        moderationStore.guilds[guildId] = {
            modLogChannelId: config_1.MOD_LOG_CHANNEL_ID || null,
            lockdownChannelId: null,
            nextCaseId: 1,
            nextReportId: 1,
            reports: [],
            warnings: {},
            cases: [],
            appeals: [],
            panelMessageIds: {}
        };
        saveModerationStore();
    }
    const g = moderationStore.guilds[guildId];
    if (!g.modLogChannelId)
        g.modLogChannelId = config_1.MOD_LOG_CHANNEL_ID || null;
    if (g.lockdownChannelId === undefined)
        g.lockdownChannelId = null;
    if (g.nextCaseId === undefined || g.nextCaseId < 1)
        g.nextCaseId = 1;
    if (g.nextReportId === undefined || g.nextReportId < 1)
        g.nextReportId = 1;
    if (!Array.isArray(g.reports))
        g.reports = [];
    if (!g.warnings || typeof g.warnings !== "object")
        g.warnings = {};
    (0, moderationCases_1.ensureModerationCaseState)(g);
    for (const [targetId, warnings] of Object.entries(g.warnings)) {
        for (const warning of warnings) {
            if ((g.cases || []).some(entry => entry.id === warning.caseId))
                continue;
            (0, moderationCases_1.createModerationCase)(g, {
                id: warning.caseId,
                guildId,
                targetId,
                actorId: warning.moderatorId,
                actorMode: "administrator",
                actorAccessPoints: 0,
                action: "warning",
                reason: warning.reason,
                status: "active",
                durationMs: null,
                requestId: null,
                quotaReservationId: null,
                relatedCaseId: null,
                appealTicketId: null,
                evidence: "Migrated from legacy warning history.",
                now: warning.timestamp
            });
        }
    }
    if (!g.panelMessageIds || typeof g.panelMessageIds !== "object")
        g.panelMessageIds = {};
    moderationStore.guilds[guildId] = g;
    saveModerationStore();
    return moderationStore.guilds[guildId];
}
function getGuildPanelMessageId(guildId, panel) {
    const cfg = ensureGuildModeration(guildId);
    const value = cfg.panelMessageIds?.[panel];
    return value ? String(value) : null;
}
function setGuildPanelMessageId(guildId, panel, messageId) {
    const cfg = ensureGuildModeration(guildId);
    if (!cfg.panelMessageIds)
        cfg.panelMessageIds = {};
    cfg.panelMessageIds[panel] = messageId;
    saveModerationStore();
}
function getGuildUserReports(guildId) {
    return ensureGuildModeration(guildId).reports || [];
}
function recordModerationCase(guildId, input) {
    const state = ensureGuildModeration(guildId);
    const entry = (0, moderationCases_1.createModerationCase)(state, { ...input, guildId });
    saveModerationStore();
    (0, audit_1.appendAuditEvent)("moderation_case_created", {
        guildId,
        caseId: entry.id,
        targetId: entry.targetId,
        actorId: entry.actorId,
        actorMode: entry.actorMode,
        actorAccessPoints: entry.actorAccessPoints,
        action: entry.action,
        status: entry.status,
        quotaReservationId: entry.quotaReservationId
    });
    return structuredClone(entry);
}
function getModerationCase(guildId, caseId) {
    const entry = (0, moderationCases_1.findModerationCase)(ensureGuildModeration(guildId), caseId);
    return entry && entry.guildId === guildId ? structuredClone(entry) : null;
}
function getModerationCases(guildId, targetId, action) {
    return (0, moderationCases_1.listModerationCases)(ensureGuildModeration(guildId), { guildId, targetId, action })
        .map(entry => structuredClone(entry));
}
function reverseLatestModerationCase(guildId, targetId, action) {
    const state = ensureGuildModeration(guildId);
    const entry = (0, moderationCases_1.listModerationCases)(state, { guildId, targetId })
        .find(item => item.action === action && item.status !== "reversed") || null;
    if (!entry)
        return null;
    entry.status = "reversed";
    entry.updatedAt = Date.now();
    saveModerationStore();
    return structuredClone(entry);
}
function parseAppealCaseId(...values) {
    for (const value of values) {
        const match = value.match(/\bcase\s*#?\s*(\d{1,12})\b/i);
        if (match) {
            const caseId = Number(match[1]);
            if (caseId > 0 && Number.isSafeInteger(caseId))
                return caseId;
        }
    }
    return null;
}
function validateModerationAppeal(guildId, appellantId, caseId) {
    const state = ensureGuildModeration(guildId);
    const entry = (0, moderationCases_1.findModerationCase)(state, caseId);
    if (!entry || entry.guildId !== guildId)
        return { ok: false, error: `Case #${caseId} does not exist.` };
    if (entry.targetId !== appellantId)
        return { ok: false, error: "You can only appeal your own moderation case." };
    if (!["warning", "timeout", "kick", "ban", "tempban"].includes(entry.action)) {
        return { ok: false, error: `Case #${caseId} is not appealable.` };
    }
    if ((state.appeals || []).some(appeal => appeal.guildId === guildId && appeal.caseId === caseId && appeal.status === "pending")) {
        return { ok: false, error: `Case #${caseId} already has a pending appeal.` };
    }
    return { ok: true, entry: structuredClone(entry) };
}
function submitModerationAppeal(input) {
    const state = ensureGuildModeration(input.guildId);
    const appeal = (0, moderationCases_1.createModerationAppeal)(state, {
        id: (0, node_crypto_1.randomUUID)(),
        guildId: input.guildId,
        caseId: input.caseId,
        appellantId: input.appellantId,
        ticketId: input.ticketId,
        reason: input.reason,
        evidence: input.evidence
    });
    saveModerationStore();
    (0, audit_1.appendAuditEvent)("moderation_appeal_submitted", {
        guildId: input.guildId,
        appealId: appeal.id,
        caseId: input.caseId,
        appellantId: input.appellantId,
        ticketId: input.ticketId
    });
    return structuredClone(appeal);
}
function resolveModerationAppealTicket(guildId, ticketId, reviewerId, reason) {
    const state = ensureGuildModeration(guildId);
    const appeal = (0, moderationCases_1.resolveModerationAppealByTicket)(state, guildId, ticketId, reviewerId, reason);
    if (!appeal)
        return null;
    saveModerationStore();
    (0, audit_1.appendAuditEvent)("moderation_appeal_resolved", {
        guildId,
        appealId: appeal.id,
        caseId: appeal.caseId,
        ticketId,
        reviewerId,
        decision: appeal.status,
        reason
    });
    return structuredClone(appeal);
}
function hasPendingModerationAppeal(guildId, ticketId) {
    const state = ensureGuildModeration(guildId);
    return (state.appeals || []).some(appeal => appeal.guildId === guildId && appeal.ticketId === ticketId && appeal.status === "pending");
}
function getModerationRejoinPrior(guildId, targetId, now = Date.now()) {
    return (0, moderationCases_1.findModerationRejoinPrior)(ensureGuildModeration(guildId), guildId, targetId, now);
}
function recordModerationRejoin(guildId, targetId, now = Date.now()) {
    const prior = getModerationRejoinPrior(guildId, targetId, now);
    if (!prior)
        return null;
    const state = ensureGuildModeration(guildId);
    const duplicate = (state.cases || []).some(entry => entry.guildId === guildId
        && entry.targetId === targetId
        && entry.action === "rejoin"
        && entry.relatedCaseId === prior.id
        && now - entry.createdAt < 24 * 60 * 60 * 1000);
    if (duplicate)
        return null;
    return recordModerationCase(guildId, {
        targetId,
        actorId: "system",
        actorMode: "system",
        actorAccessPoints: 0,
        action: "rejoin",
        reason: `Member rejoined within 30 days of Case #${prior.id} (${prior.action.toUpperCase()}). Review for possible ban/kick evasion; do not punish automatically.`,
        status: "noted",
        durationMs: null,
        requestId: null,
        quotaReservationId: null,
        relatedCaseId: prior.id,
        appealTicketId: null,
        evidence: null,
        now
    });
}
function createGuildUserReport(input) {
    const cfg = ensureGuildModeration(input.guildId);
    const entry = {
        id: cfg.nextReportId || 1,
        reporterId: input.reporterId,
        targetUserId: input.targetUserId,
        targetTag: input.targetTag,
        summary: input.summary.slice(0, 180),
        details: input.details.slice(0, 900),
        evidence: input.evidence ? input.evidence.slice(0, 500) : null,
        status: "open",
        createdAt: Date.now(),
        resolvedAt: null,
        resolvedById: null,
        resolutionNote: null
    };
    cfg.nextReportId = (cfg.nextReportId || 1) + 1;
    if (!cfg.reports)
        cfg.reports = [];
    cfg.reports.push(entry);
    saveModerationStore();
    return entry;
}
async function sendFormalUserReportLog(guild, entry) {
    const channel = guild.channels.cache.get(config_1.REPORT_LOG_CHANNEL_ID) || await guild.channels.fetch(config_1.REPORT_LOG_CHANNEL_ID).catch(() => null);
    if (!channel || channel.type !== discord_js_1.ChannelType.GuildText)
        return;
    const embed = (0, embeds_1.brandLiveEmbed)(new discord_js_1.EmbedBuilder()
        .setColor(0xb91c1c)
        .setTitle(`Report #${entry.id} Filed`)
        .addFields({ name: "Target", value: `<@${entry.targetUserId}> (${entry.targetTag})`, inline: false }, { name: "Reporter", value: `<@${entry.reporterId}>`, inline: true }, { name: "Status", value: entry.status.toUpperCase(), inline: true }, { name: "Summary", value: entry.summary || "No summary provided.", inline: false }, { name: "Details", value: entry.details || "No details provided.", inline: false }, { name: "Evidence", value: entry.evidence || "Not provided", inline: false })
        .setTimestamp(new Date(entry.createdAt)), "FN Admin Report Ledger", `${guild.name} report log`);
    await channel.send({ embeds: [embed.toJSON()], allowedMentions: { parse: [] } }).catch(() => undefined);
}
function parseUserIdFromReportTarget(raw) {
    const trimmed = raw.trim();
    const mentionMatch = trimmed.match(/^<@!?(\d{17,21})>$/);
    if (mentionMatch)
        return mentionMatch[1];
    if (/^\d{17,21}$/.test(trimmed))
        return trimmed;
    return null;
}
async function submitFormalUserReport(input) {
    const entry = createGuildUserReport({
        guildId: input.guild.id,
        reporterId: input.reporterId,
        targetUserId: input.targetUser.id,
        targetTag: input.targetUser.tag || input.targetUser.username,
        summary: input.summary,
        details: input.details,
        evidence: input.evidence
    });
    await sendFormalUserReportLog(input.guild, entry);
    await sendModLog(input.guild.id, `Formal Report Filed #${entry.id}`, [
        { name: "Reporter", value: `<@${entry.reporterId}>`, inline: true },
        { name: "Target", value: `<@${entry.targetUserId}>`, inline: true },
        { name: "Status", value: entry.status.toUpperCase(), inline: true },
        { name: "Summary", value: entry.summary || "No summary provided.", inline: false },
        { name: "Evidence", value: entry.evidence || "Not provided", inline: false }
    ]);
    const totalReportsForTarget = getGuildUserReports(input.guild.id)
        .filter(report => report.targetUserId === input.targetUser.id)
        .length;
    const flagged = totalReportsForTarget >= 10;
    (0, audit_1.appendAuditEvent)("report_intake_submitted", {
        guildId: input.guild.id,
        reportId: entry.id,
        reporterId: input.reporterId,
        targetUserId: input.targetUser.id,
        summary: entry.summary,
        evidenceProvided: Boolean(input.evidence),
        totalReportsForTarget,
        flagged
    });
    return { entry, totalReportsForTarget, flagged };
}
async function sendFormalUserReportResolutionLog(guild, entry) {
    const channel = guild.channels.cache.get(config_1.REPORT_LOG_CHANNEL_ID) || await guild.channels.fetch(config_1.REPORT_LOG_CHANNEL_ID).catch(() => null);
    if (!channel || channel.type !== discord_js_1.ChannelType.GuildText)
        return;
    const embed = (0, embeds_1.brandLiveEmbed)(new discord_js_1.EmbedBuilder()
        .setColor(0x16a34a)
        .setTitle(`Report #${entry.id} Resolved`)
        .addFields({ name: "Target", value: `<@${entry.targetUserId}> (${entry.targetTag})`, inline: false }, { name: "Reporter", value: `<@${entry.reporterId}>`, inline: true }, { name: "Resolved By", value: entry.resolvedById ? `<@${entry.resolvedById}>` : "Unknown", inline: true }, { name: "Disposition", value: entry.resolutionNote || "No note provided.", inline: false }, { name: "Summary", value: entry.summary || "No summary provided.", inline: false })
        .setTimestamp(new Date(entry.resolvedAt || Date.now())), "FN Admin Report Ledger", `${guild.name} report resolution`);
    await channel.send({ embeds: [embed.toJSON()], allowedMentions: { parse: [] } }).catch(() => undefined);
}
async function resolveFormalUserReport(input) {
    const cfg = ensureGuildModeration(input.guild.id);
    const reports = cfg.reports || [];
    const openForTarget = reports
        .filter(report => report.targetUserId === input.targetUserId && report.status === "open")
        .sort((a, b) => b.createdAt - a.createdAt);
    if (!openForTarget.length) {
        return { ok: false, error: "No open reports exist for that user." };
    }
    let entry;
    if (input.reportId && input.reportId > 0) {
        entry = openForTarget.find(report => report.id === input.reportId);
        if (!entry) {
            return { ok: false, error: "That report ID is not an open report for this user." };
        }
    }
    else {
        entry = openForTarget[0];
    }
    entry.status = "resolved";
    entry.resolvedAt = Date.now();
    entry.resolvedById = input.actorId;
    entry.resolutionNote = `[${input.action}] ${input.reason}`.slice(0, 300);
    saveModerationStore();
    await sendFormalUserReportResolutionLog(input.guild, entry);
    await sendModLog(input.guild.id, `Formal Report Resolved #${entry.id}`, [
        { name: "Resolved By", value: `<@${input.actorId}>`, inline: true },
        { name: "Target", value: `<@${entry.targetUserId}>`, inline: true },
        { name: "Disposition", value: input.action, inline: true },
        { name: "Reason", value: input.reason || "No reason provided.", inline: false },
        { name: "Remaining Open Reports On User", value: `${(cfg.reports || []).filter(report => report.targetUserId === input.targetUserId && report.status === "open").length}`, inline: true }
    ]);
    const remainingOpenForTarget = (cfg.reports || []).filter(report => report.targetUserId === input.targetUserId && report.status === "open").length;
    (0, audit_1.appendAuditEvent)("report_resolve", {
        guildId: input.guild.id,
        reportId: entry.id,
        resolverId: input.actorId,
        targetUserId: input.targetUserId,
        action: input.action,
        reason: input.reason,
        remainingOpenForTarget
    });
    return { ok: true, entry, remainingOpenForTarget };
}
function parseDurationMs(raw) {
    const match = raw.trim().toLowerCase().match(/^(\d+)(s|m|h|d)$/);
    if (!match)
        return null;
    const value = Number.parseInt(match[1], 10);
    const unit = match[2];
    if (value < 1)
        return null;
    if (unit === "s")
        return value * 1000;
    if (unit === "m")
        return value * 60 * 1000;
    if (unit === "h")
        return value * 60 * 60 * 1000;
    return value * 24 * 60 * 60 * 1000;
}
async function sendModLog(guildId, title, fields) {
    const state = ensureGuildModeration(guildId);
    const targetChannelId = state.modLogChannelId || config_1.MOD_LOG_CHANNEL_ID;
    if (!targetChannelId)
        return;
    const guild = client_1.client.guilds.cache.get(guildId);
    if (!guild)
        return;
    const channel = guild.channels.cache.get(targetChannelId) || await guild.channels.fetch(targetChannelId).catch(() => null);
    if (!channel || !channel.isTextBased())
        return;
    const embed = (0, embeds_1.brandLiveEmbed)(new discord_js_1.EmbedBuilder()
        .setColor(0xff6b6b)
        .setTitle(`🛡️ ${title}`)
        .setTimestamp(new Date())
        .addFields(fields), "FN Moderation Desk", "Moderation live feed");
    await channel.send({ embeds: [embed] }).catch(() => undefined);
}
