"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getFnCreditStore = getFnCreditStore;
exports.recordFnCreditAction = recordFnCreditAction;
exports.buildGuildFnCreditReport = buildGuildFnCreditReport;
const node_crypto_1 = require("node:crypto");
const fnCredit_1 = require("../../features/fnCredit");
const config_1 = require("./config");
const utils_1 = require("../../utils");
const store_1 = require("../moderation/store");
const support_1 = require("../tickets/support");
let store;
function getFnCreditStore() {
    return store ?? (store = new fnCredit_1.FnCreditStore(config_1.FN_CREDIT_DATA_FILE));
}
function recordFnCreditAction(guildId, userId, actorId, kind, reason) {
    getFnCreditStore().record({
        id: (0, node_crypto_1.randomUUID)(), guildId, userId, actorId, kind,
        reason: reason.trim().slice(0, 500), at: Date.now()
    });
}
async function buildGuildFnCreditReport(guild, user) {
    const member = await guild.members.fetch(user.id).catch(() => null);
    if (!member)
        throw new Error("That user is not currently in this server.");
    const state = (0, utils_1.ensureUser)(user.id);
    const moderation = (0, store_1.ensureGuildModeration)(guild.id);
    const reports = (0, store_1.getGuildUserReports)(guild.id).filter(report => report.targetUserId === user.id);
    const actions = getFnCreditStore().forUser(guild.id, user.id);
    const adverseActionCount = actions.filter(action => action.kind !== "unban").length;
    const support = (0, support_1.getSupportReviews)().stats(guild.id, user.id);
    return (0, fnCredit_1.buildFnCreditEmbed)({
        userId: user.id,
        username: member.displayName || user.tag,
        joinedAt: member.joinedTimestamp,
        xp: state.xp,
        achievements: state.achievementIds.length,
        dailyStreak: state.dailyStreak,
        voiceMinutes: state.voiceMinutes,
        warningCount: moderation.warnings[user.id]?.length || 0,
        openReports: reports.filter(report => report.status === "open").length,
        resolvedReports: reports.filter(report => report.status === "resolved").length,
        actionCount: adverseActionCount,
        supportRating: support.averageRating,
        supportTickets: support.ticketsResolved,
        recentActions: actions
    });
}
