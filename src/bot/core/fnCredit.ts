import { randomUUID } from "node:crypto";
import { FnCreditStore, buildFnCreditEmbed, type FnCreditActionKind } from "../../features/fnCredit";
import { FN_CREDIT_DATA_FILE } from "./config";
import { ensureUser } from "../../utils";
import { ensureGuildModeration, getGuildUserReports } from "../moderation/store";
import { getSupportReviews } from "../tickets/support";
import type { Guild, User } from "discord.js";

let store: FnCreditStore | undefined;
export function getFnCreditStore(): FnCreditStore {
    return store ??= new FnCreditStore(FN_CREDIT_DATA_FILE);
}

export function recordFnCreditAction(
    guildId: string,
    userId: string,
    actorId: string,
    kind: FnCreditActionKind,
    reason: string
): void {
    getFnCreditStore().record({
        id: randomUUID(), guildId, userId, actorId, kind,
        reason: reason.trim().slice(0, 500), at: Date.now()
    });
}

export async function buildGuildFnCreditReport(guild: Guild, user: User) {
    const member = await guild.members.fetch(user.id).catch(() => null);
    if (!member) throw new Error("That user is not currently in this server.");
    const state = ensureUser(user.id);
    const moderation = ensureGuildModeration(guild.id);
    const reports = getGuildUserReports(guild.id).filter(report => report.targetUserId === user.id);
    const actions = getFnCreditStore().forUser(guild.id, user.id);
    const adverseActionCount = actions.filter(action => action.kind !== "unban").length;
    const support = getSupportReviews().stats(guild.id, user.id);
    return buildFnCreditEmbed({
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
