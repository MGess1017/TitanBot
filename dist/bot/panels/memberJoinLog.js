"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.memberJoinLogStore = void 0;
exports.logMemberJoin = logMemberJoin;
const discord_js_1 = require("discord.js");
const config_1 = require("../core/config");
const memberJoinLog_1 = require("../../features/memberJoinLog");
const audit_1 = require("../core/audit");
exports.memberJoinLogStore = new memberJoinLog_1.MemberJoinLogStore(config_1.MEMBER_JOIN_LOG_FILE);
async function logMemberJoin(member) {
    const result = exports.memberJoinLogStore.record(member);
    if (!result.created && result.record.messageId)
        return;
    const channel = member.guild.channels.cache.get(config_1.MEMBER_JOIN_LOG_CHANNEL_ID)
        || await member.guild.channels.fetch(config_1.MEMBER_JOIN_LOG_CHANNEL_ID).catch(() => null);
    if (!channel || channel.type !== discord_js_1.ChannelType.GuildText) {
        console.warn(`[member-log] Join log channel ${config_1.MEMBER_JOIN_LOG_CHANNEL_ID} is missing or is not a text channel.`);
        (0, audit_1.appendAuditEvent)("member_join_log_deferred", {
            guildId: member.guild.id,
            userId: member.id,
            receiptId: result.record.id,
            joinedAt: result.record.joinedAt,
            reason: "channel_unavailable"
        });
        return;
    }
    const now = Date.now();
    const sent = await channel.send({
        embeds: [(0, memberJoinLog_1.buildMemberJoinLogEmbed)(result.record, now)],
        files: [new discord_js_1.AttachmentBuilder((0, memberJoinLog_1.memberJoinAttachmentPath)(), { name: "fnt-vault-entry.gif" })],
        allowedMentions: { parse: [] }
    }).catch(error => {
        console.error(`[member-log] Could not post join receipt ${result.record.id}:`, error);
        (0, audit_1.appendAuditEvent)("member_join_log_post_failed", {
            guildId: member.guild.id,
            userId: member.id,
            receiptId: result.record.id,
            joinedAt: result.record.joinedAt,
            reason: error instanceof Error ? error.message : String(error)
        });
        return null;
    });
    if (!sent)
        return;
    const marked = exports.memberJoinLogStore.markPosted(result.record.id, sent.id);
    if (!marked) {
        console.error(`[member-log] Message ${sent.id} posted, but receipt ${result.record.id} could not be marked.`);
    }
    (0, audit_1.appendAuditEvent)("member_join_logged", {
        guildId: member.guild.id,
        userId: member.id,
        username: member.user.username,
        joinedAt: result.record.joinedAt,
        loggedAt: now,
        receiptId: result.record.id,
        messageId: sent.id,
        marked
    });
}
