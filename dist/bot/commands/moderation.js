"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.moderationSlashCommands = void 0;
// Moderation slash commands.
const discord_js_1 = require("discord.js");
const utils_1 = require("../../utils");
const ops_1 = require("../core/ops");
const store_1 = require("../moderation/store");
const guards_1 = require("../core/guards");
const quotas_1 = require("../moderation/quotas");
const registry_1 = require("./registry");
const fnCredit_1 = require("../core/fnCredit");
/** Moderation commands. */
exports.moderationSlashCommands = {
    addpoints: async (interaction) => {
        const adminError = (0, guards_1.requireAdministrator)(interaction);
        if (adminError)
            return adminError;
        const user = interaction.options.getUser("user", true);
        const amount = interaction.options.getInteger("amount", true);
        const addPointsDedupeError = (0, ops_1.rejectIfDuplicateCommand)(interaction, `addpoints:user:${user.id}:amount:${amount}`);
        if (addPointsDedupeError)
            return addPointsDedupeError;
        const total = (0, utils_1.addPoints)(user.id, amount);
        await (0, store_1.sendModLog)(interaction.guildId, "Access Points Added", [
            { name: "Admin", value: `<@${interaction.user.id}>`, inline: true },
            { name: "Target", value: `<@${user.id}>`, inline: true },
            { name: "Amount", value: `${amount}`, inline: true },
            { name: "New Total", value: `${total}`, inline: true }
        ]);
        return `${user.username} now has ${total} Access Points.`;
    },
    timeout: async (interaction) => {
        const adminError = (0, guards_1.requireAdministrator)(interaction);
        if (adminError)
            return adminError;
        const target = interaction.options.getUser("user", true);
        const timeoutDedupeError = (0, ops_1.rejectIfDuplicateCommand)(interaction, `timeout:user:${target.id}`);
        if (timeoutDedupeError)
            return timeoutDedupeError;
        const guild = interaction.guild;
        const member = guild ? await guild.members.fetch(target.id).catch(() => null) : null;
        if (!member)
            return "Unable to find that member in this server.";
        const botMember = guild?.members.me ?? (guild ? await guild.members.fetchMe().catch(() => null) : null);
        if (!botMember?.permissions.has(discord_js_1.PermissionFlagsBits.ModerateMembers)) {
            return "The bot is missing the Moderate Members permission required to apply a timeout.";
        }
        if (!member.moderatable) {
            return "The bot cannot timeout this member. Check that the target is below the bot's highest role and is not the server owner.";
        }
        const timedOut = await member.timeout(5 * 60 * 1000, "Timeout by administrator action").then(() => true).catch(error => {
            console.warn(`[moderation] Timeout failed for ${target.id} in guild ${guild?.id || "unknown"}:`, error);
            return false;
        });
        if (!timedOut)
            return "Discord rejected the timeout. Check the bot's Moderate Members permission and role hierarchy.";
        await (0, store_1.sendModLog)(interaction.guildId, "Timeout", [
            { name: "Moderator", value: `<@${interaction.user.id}>`, inline: true },
            { name: "Target", value: `<@${target.id}>`, inline: true },
            { name: "Duration", value: "5m", inline: true },
            { name: "Reason", value: "Timeout by administrator action" }
        ]);
        (0, fnCredit_1.recordFnCreditAction)(interaction.guildId, target.id, interaction.user.id, "timeout", "Timeout by administrator action (5m)");
        const moderationCase = (0, store_1.recordModerationCase)(interaction.guildId, {
            targetId: target.id,
            actorId: interaction.user.id,
            actorMode: "administrator",
            actorAccessPoints: (0, utils_1.getPoints)(interaction.user.id),
            action: "timeout",
            reason: "Timeout by administrator action",
            durationMs: 5 * 60 * 1000,
            requestId: interaction.id,
            quotaReservationId: null,
            relatedCaseId: null,
            appealTicketId: null,
            evidence: null
        });
        return `${target.username} has been timed out for 5 minutes. Moderation Case #${moderationCase.id}.`;
    },
    kick: async (interaction) => {
        const adminError = (0, guards_1.requireAdministrator)(interaction);
        if (adminError)
            return adminError;
        const target = interaction.options.getUser("user", true);
        const kickDedupeError = (0, ops_1.rejectIfDuplicateCommand)(interaction, `kick:user:${target.id}`);
        if (kickDedupeError)
            return kickDedupeError;
        const authorized = await (0, quotas_1.authorizeModerationAction)(interaction, target.id, "kick");
        if ("error" in authorized)
            return authorized.error;
        const result = await (0, quotas_1.executeModerationQuotaAction)({
            guildId: authorized.guild.id, action: "kick", userId: interaction.user.id, targetId: target.id,
            requestId: interaction.id, ownerId: authorized.guild.ownerId, reason: "Kick by administrator action"
        }, () => authorized.member.kick("Kick by administrator action"));
        if (!result.ok && !result.discordSucceeded)
            return result.message;
        (0, ops_1.rememberModerationLog)("kick", interaction.guildId, target.id);
        if (result.ok || result.discordSucceeded) {
            (0, fnCredit_1.recordFnCreditAction)(interaction.guildId, target.id, interaction.user.id, "kick", "Kick by administrator action");
            const moderationCase = (0, store_1.recordModerationCase)(interaction.guildId, {
                targetId: target.id,
                actorId: interaction.user.id,
                actorMode: "administrator",
                actorAccessPoints: (0, utils_1.getPoints)(interaction.user.id),
                action: "kick",
                reason: "Kick by administrator action",
                status: result.ok || result.discordSucceeded ? "active" : "uncertain",
                durationMs: null,
                requestId: interaction.id,
                quotaReservationId: result.reservationId || null,
                relatedCaseId: null,
                appealTicketId: null,
                evidence: null
            });
            await (0, store_1.sendModLog)(interaction.guildId, `Kick Case #${moderationCase.id}`, [
                { name: "Moderator", value: `<@${interaction.user.id}>`, inline: true },
                { name: "Target", value: `<@${target.id}>`, inline: true },
                { name: "Case", value: `#${moderationCase.id}`, inline: true },
                { name: "Reason", value: "Kick by administrator action" }
            ]);
            return result.ok
                ? `${target.username} has been kicked. Moderation Case #${moderationCase.id}.`
                : `${result.message} Moderation Case #${moderationCase.id} records the uncertain outcome.`;
        }
        return result.message;
    },
    ban: async (interaction) => {
        const target = interaction.options.getUser("user", true);
        const reason = interaction.options.getString("reason", true).trim();
        if (!reason || reason.length > 500)
            return "Provide a ban reason between 1 and 500 characters.";
        const banDedupeError = (0, ops_1.rejectIfDuplicateCommand)(interaction, `ban:user:${target.id}`);
        if (banDedupeError)
            return banDedupeError;
        const authorized = await (0, quotas_1.authorizeModerationAction)(interaction, target.id, "ban");
        if ("error" in authorized)
            return authorized.error;
        const result = await (0, quotas_1.executeModerationQuotaAction)({
            guildId: authorized.guild.id, action: "ban", userId: interaction.user.id, targetId: target.id,
            requestId: interaction.id, ownerId: authorized.guild.ownerId, reason
        }, () => authorized.member.ban({ reason: `${reason} • Case action by ${interaction.user.id}` }));
        if (!result.ok && !result.discordSucceeded)
            return result.message;
        (0, ops_1.rememberModerationLog)("ban", interaction.guildId, target.id);
        if (result.ok || result.discordSucceeded) {
            (0, fnCredit_1.recordFnCreditAction)(interaction.guildId, target.id, interaction.user.id, "ban", reason);
            const moderationCase = (0, store_1.recordModerationCase)(interaction.guildId, {
                targetId: target.id,
                actorId: interaction.user.id,
                actorMode: authorized.actorMode,
                actorAccessPoints: authorized.actorAccessPoints,
                action: "ban",
                reason,
                status: result.ok ? "active" : "uncertain",
                durationMs: null,
                requestId: interaction.id,
                quotaReservationId: result.reservationId || null,
                relatedCaseId: null,
                appealTicketId: null,
                evidence: null
            });
            await (0, store_1.sendModLog)(interaction.guildId, `Ban Case #${moderationCase.id}`, [
                { name: "Moderator", value: `<@${interaction.user.id}>`, inline: true },
                { name: "Target", value: `<@${target.id}>`, inline: true },
                { name: "Authority", value: `${authorized.actorMode === "access-points" ? `${authorized.actorAccessPoints.toLocaleString()} Access Points` : "Administrator"}`, inline: true },
                { name: "Case", value: `#${moderationCase.id}`, inline: true },
                { name: "Reason", value: reason }
            ]);
            return result.ok
                ? `${target.username} has been banned. Moderation Case #${moderationCase.id}.`
                : `${result.message} Moderation Case #${moderationCase.id} records the uncertain outcome.`;
        }
        return result.message;
    },
    unban: async (interaction) => {
        const adminError = (0, guards_1.requireAdministrator)(interaction);
        if (adminError)
            return adminError;
        const userId = interaction.options.getString("user_id", true).trim();
        const reason = interaction.options.getString("reason")?.trim() || "Unban by administrator action";
        if (!/^\d{17,20}$/.test(userId))
            return "Provide a valid Discord user ID.";
        if (!interaction.guild)
            return "This command can only be used in a server.";
        const unbanDedupeError = (0, ops_1.rejectIfDuplicateCommand)(interaction, `unban:user:${userId}`);
        if (unbanDedupeError)
            return unbanDedupeError;
        try {
            await interaction.guild.members.unban(userId, reason);
        }
        catch {
            return "Unable to unban that user. They may not be banned or I lack Ban Members permission.";
        }
        await (0, store_1.sendModLog)(interaction.guildId, "Unban", [
            { name: "Moderator", value: `<@${interaction.user.id}>`, inline: true },
            { name: "Target", value: `<@${userId}> (${userId})`, inline: true },
            { name: "Reason", value: reason }
        ]);
        (0, fnCredit_1.recordFnCreditAction)(interaction.guildId, userId, interaction.user.id, "unban", reason);
        const reversed = (0, store_1.reverseLatestModerationCase)(interaction.guildId, userId, "ban");
        const moderationCase = (0, store_1.recordModerationCase)(interaction.guildId, {
            targetId: userId,
            actorId: interaction.user.id,
            actorMode: "administrator",
            actorAccessPoints: (0, utils_1.getPoints)(interaction.user.id),
            action: "unban",
            reason,
            relatedCaseId: reversed?.id || null,
            durationMs: null,
            requestId: interaction.id,
            quotaReservationId: null,
            appealTicketId: null,
            evidence: null
        });
        return `User ${userId} has been unbanned. Moderation Case #${moderationCase.id}.`;
    },
    setmodlog: async (interaction) => {
        const adminError = (0, guards_1.requireAdministrator)(interaction);
        if (adminError)
            return adminError;
        return await registry_1.moderationCommandHandlers.setmodlog(interaction);
    },
    setlockdown: async (interaction) => {
        const adminError = (0, guards_1.requireAdministrator)(interaction);
        if (adminError)
            return adminError;
        return await registry_1.moderationCommandHandlers.setlockdown(interaction);
    },
    lockdownnotice: async (interaction) => {
        const adminError = (0, guards_1.requireAdministrator)(interaction);
        if (adminError)
            return adminError;
        return await registry_1.moderationCommandHandlers.lockdownnotice(interaction);
    },
    modconfig: async (interaction) => {
        const adminError = (0, guards_1.requireAdministrator)(interaction);
        if (adminError)
            return adminError;
        const base = await registry_1.moderationCommandHandlers.modconfig(interaction);
        const cases = (0, store_1.getModerationCases)(interaction.guildId);
        const appeals = cases.filter(entry => entry.appealTicketId !== null).length;
        return `${base}\n📁 Unified moderation cases: ${cases.length}\n📨 Linked appeals: ${appeals}`;
    },
    warn: async (interaction) => {
        const adminError = (0, guards_1.requireAdministrator)(interaction);
        if (adminError)
            return adminError;
        const result = await registry_1.moderationCommandHandlers.warn(interaction);
        const target = interaction.options.getUser("user", true);
        if (result.startsWith("⚠️ Warned")) {
            const reason = interaction.options.getString("reason", true);
            (0, fnCredit_1.recordFnCreditAction)(interaction.guildId, target.id, interaction.user.id, "warning", reason);
            const caseMatch = result.match(/Case #(\d+)/);
            const moderationCase = (0, store_1.recordModerationCase)(interaction.guildId, {
                id: caseMatch ? Number(caseMatch[1]) : undefined,
                targetId: target.id,
                actorId: interaction.user.id,
                actorMode: "administrator",
                actorAccessPoints: (0, utils_1.getPoints)(interaction.user.id),
                action: "warning",
                reason,
                durationMs: null,
                requestId: interaction.id,
                quotaReservationId: null,
                relatedCaseId: null,
                appealTicketId: null,
                evidence: null
            });
            return `${result} Moderation Case #${moderationCase.id}.`;
        }
        return result;
    },
    warnings: async (interaction) => {
        const adminError = (0, guards_1.requireAdministrator)(interaction);
        if (adminError)
            return adminError;
        const target = interaction.options.getUser("user", true);
        const cases = (0, store_1.getModerationCases)(interaction.guildId, target.id);
        if (!cases.length)
            return await registry_1.moderationCommandHandlers.warnings(interaction);
        return [
            `📋 Moderation history for ${target.username}`,
            ...cases.slice(0, 12).map(entry => `Case #${entry.id} • ${entry.action.toUpperCase()} • ${entry.status} • <t:${Math.floor(entry.createdAt / 1000)}:R> • <@${entry.actorId}>${entry.actorMode === "access-points" ? ` • ${entry.actorAccessPoints.toLocaleString()} AP` : ""}\n${entry.reason}`)
        ].join("\n\n").slice(0, 3900);
    },
    clearwarnings: async (interaction) => {
        const adminError = (0, guards_1.requireAdministrator)(interaction);
        if (adminError)
            return adminError;
        return await registry_1.moderationCommandHandlers.clearwarnings(interaction);
    },
    tempban: async (interaction) => {
        const adminError = (0, guards_1.requireAdministrator)(interaction);
        if (adminError)
            return adminError;
        const result = await registry_1.moderationCommandHandlers.tempban(interaction);
        const target = interaction.options.getUser("user", true);
        if (result.startsWith("⛔")) {
            const reason = `Tempban ${interaction.options.getString("duration", true)}: ${interaction.options.getString("reason") || "No reason provided"}`;
            (0, fnCredit_1.recordFnCreditAction)(interaction.guildId, target.id, interaction.user.id, "tempban", reason);
            const moderationCase = (0, store_1.recordModerationCase)(interaction.guildId, {
                targetId: target.id,
                actorId: interaction.user.id,
                actorMode: "administrator",
                actorAccessPoints: (0, utils_1.getPoints)(interaction.user.id),
                action: "tempban",
                reason,
                durationMs: null,
                requestId: interaction.id,
                quotaReservationId: null,
                relatedCaseId: null,
                appealTicketId: null,
                evidence: null
            });
            return `${result} Moderation Case #${moderationCase.id}.`;
        }
        return result;
    },
    purge: async (interaction) => {
        const adminError = (0, guards_1.requireAdministrator)(interaction);
        if (adminError)
            return adminError;
        return await registry_1.moderationCommandHandlers.purge(interaction);
    },
    announce: async (interaction) => {
        const adminError = (0, guards_1.requireAdministrator)(interaction);
        if (adminError)
            return adminError;
        return await registry_1.moderationCommandHandlers.announce(interaction);
    }
};
