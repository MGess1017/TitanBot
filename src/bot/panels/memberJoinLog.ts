import { AttachmentBuilder, ChannelType, type GuildMember } from "discord.js";
import { MEMBER_JOIN_LOG_CHANNEL_ID, MEMBER_JOIN_LOG_FILE } from "../core/config";
import { MemberJoinLogStore, buildMemberJoinLogEmbed, memberJoinAttachmentPath } from "../../features/memberJoinLog";
import { appendAuditEvent } from "../core/audit";

export const memberJoinLogStore = new MemberJoinLogStore(MEMBER_JOIN_LOG_FILE);

export async function logMemberJoin(member: GuildMember): Promise<void> {
    const result = memberJoinLogStore.record(member);
    if (!result.created && result.record.messageId) return;

    const channel = member.guild.channels.cache.get(MEMBER_JOIN_LOG_CHANNEL_ID)
        || await member.guild.channels.fetch(MEMBER_JOIN_LOG_CHANNEL_ID).catch(() => null);
    if (!channel || channel.type !== ChannelType.GuildText) {
        console.warn(`[member-log] Join log channel ${MEMBER_JOIN_LOG_CHANNEL_ID} is missing or is not a text channel.`);
        appendAuditEvent("member_join_log_deferred", {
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
        embeds: [buildMemberJoinLogEmbed(result.record, now)],
        files: [new AttachmentBuilder(memberJoinAttachmentPath(), { name: "fnt-vault-entry.gif" })],
        allowedMentions: { parse: [] }
    }).catch(error => {
        console.error(`[member-log] Could not post join receipt ${result.record.id}:`, error);
        appendAuditEvent("member_join_log_post_failed", {
            guildId: member.guild.id,
            userId: member.id,
            receiptId: result.record.id,
            joinedAt: result.record.joinedAt,
            reason: error instanceof Error ? error.message : String(error)
        });
        return null;
    });
    if (!sent) return;

    const marked = memberJoinLogStore.markPosted(result.record.id, sent.id);
    if (!marked) {
        console.error(`[member-log] Message ${sent.id} posted, but receipt ${result.record.id} could not be marked.`);
    }
    appendAuditEvent("member_join_logged", {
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
