// Ticket permission checks and assignment.
import { ChannelType, ChatInputCommandInteraction, GuildMember, PermissionFlagsBits, type APIInteractionGuildMember } from "discord.js";
import { rejectIfDuplicateCommand } from "../core/ops";
import { appendAuditEvent } from "../core/audit";
import { assignTicketToUser, ensureTrackedTicketByChannelId, sendTicketLog, unclaimTicketByChannel } from "./records";
import { buildTicketCommandEmbedPayload, updateTicketOpsPanelMessage } from "./opsPanel";
import { requireGuild } from "../core/guards";
import { ticketActions } from "../../services/ticketExperience";
import { isOfficialTicketHandler } from "./support";

export function canManageTicketActions(member: GuildMember | APIInteractionGuildMember): boolean {
    const administrator = typeof member.permissions === "string"
        ? (BigInt(member.permissions) & PermissionFlagsBits.Administrator) !== 0n
        : member.permissions.has(PermissionFlagsBits.Administrator);
    return administrator || isOfficialTicketHandler(member);
}

export function resolveTicketTargetChannelId(interaction: ChatInputCommandInteraction): { channelId: string | null; error: string | null } {
    const selectedChannel = interaction.options.getChannel("ticket_channel");
    const typedChannelId = (interaction.options.getString("ticket_channel_id") || "").trim();

    if (typedChannelId && !/^\d{17,21}$/.test(typedChannelId)) {
        return { channelId: null, error: "ticket_channel_id must be a valid Discord channel ID." };
    }

    const channelId = typedChannelId || selectedChannel?.id || interaction.channelId || null;
    if (!channelId) {
        return { channelId: null, error: "This command must be used in a ticket channel or include ticket_channel/ticket_channel_id." };
    }

    return { channelId, error: null };
}

export async function handleTicketAssignCommand(interaction: ChatInputCommandInteraction, usedAlias = false): Promise<string> {
    const target = resolveTicketTargetChannelId(interaction);
    if (!target.channelId || target.error) return target.error || "Choose a ticket channel.";
    return ticketActions.run(target.channelId, () => performTicketAssignCommand(interaction, usedAlias));
}

export async function handleTicketUnclaimCommand(interaction: ChatInputCommandInteraction): Promise<string> {
    const target = resolveTicketTargetChannelId(interaction);
    if (!target.channelId || target.error) return target.error || "Choose a ticket channel.";
    const member = interaction.member as GuildMember | null;
    if (!interaction.guild || !member || !canManageTicketActions(member)) return "Only administrators or official Ticket Handlers can unclaim tickets.";
    return ticketActions.run(target.channelId, async () => {
        const ticket = await ensureTrackedTicketByChannelId(interaction.guild!, target.channelId!, interaction.user.id);
        if (!ticket) return "This channel is not a tracked ticket.";
        if (!["open", "claimed"].includes(ticket.status)) return "Only active tickets can be unclaimed.";
        const updated = unclaimTicketByChannel(ticket.channelId, interaction.user.id, true);
        if (!updated) return "This ticket could not be returned to the queue.";
        await updateTicketOpsPanelMessage(interaction.guild!, updated);
        appendAuditEvent("ticket_unclaim", {
            guildId: interaction.guildId,
            ticketId: updated.id,
            actorId: interaction.user.id,
            channelId: updated.channelId
        });
        return `Ticket #${updated.id} is unassigned and available for claim.`;
    });
}

async function performTicketAssignCommand(interaction: ChatInputCommandInteraction, usedAlias = false): Promise<string> {
    const guildError = requireGuild(interaction);
    if (guildError) return guildError;

    const member = interaction.member as GuildMember | null;
    if (!member || !canManageTicketActions(member)) {
        return "Only admins or the handler role can assign tickets.";
    }

    const target = resolveTicketTargetChannelId(interaction);
    if (target.error || !target.channelId) {
        return target.error || "Unable to resolve the target ticket channel.";
    }

    const ticket = await ensureTrackedTicketByChannelId(interaction.guild!, target.channelId, interaction.user.id);
    if (!ticket) {
        return "This channel is not a tracked ticket. Use ticket_channel or ticket_channel_id. If needed, run /tickets to list active tracked channels.";
    }

    const assignee = interaction.options.getUser("user", true);
    const assignDedupeError = rejectIfDuplicateCommand(interaction, `ticketassign:${target.channelId}:assignee:${assignee.id}`);
    if (assignDedupeError) return assignDedupeError;
    const assigneeMember = interaction.guild ? await interaction.guild.members.fetch(assignee.id).catch(() => null) : null;
    if (!assigneeMember) return "Unable to find that member in this server.";
    if (!isOfficialTicketHandler(assigneeMember)) return "Assignee must have the configured official ticket handler role.";

    const assigned = assignTicketToUser(target.channelId, assignee.id, true);
    if (!assigned) return "Unable to assign this ticket right now.";
    await updateTicketOpsPanelMessage(interaction.guild!, assigned);

    const assignChannel = interaction.guild
        ? (interaction.guild.channels.cache.get(target.channelId) || await interaction.guild.channels.fetch(target.channelId).catch(() => null))
        : null;
    if (assignChannel && assignChannel.type === ChannelType.GuildText) {
        await assignChannel.send({
            content: `<@${assignee.id}> you have been assigned to Ticket #${assigned.id}.`,
            allowedMentions: { parse: ["users"] }
        }).catch(() => undefined);
    }

    await sendTicketLog(interaction.guildId!, `Ticket #${assigned.id} Assigned`, [
        { name: "Assigned By", value: `<@${interaction.user.id}>`, inline: true },
        { name: "Assigned To", value: `<@${assignee.id}>`, inline: true },
        { name: "Channel", value: `<#${assigned.channelId}>`, inline: true },
        { name: "Workflow Status", value: assigned.workflowStatus, inline: true }
    ]);
    appendAuditEvent("ticket_assign", {
        guildId: interaction.guildId,
        ticketId: assigned.id,
        assignedById: interaction.user.id,
        assignedToId: assignee.id,
        channelId: assigned.channelId,
        ...(usedAlias ? { usedAlias: true } : {})
    });

    return buildTicketCommandEmbedPayload(
        "🎫 Ticket Assignment Updated",
        `Ticket assignment has been updated and the assignee has been tagged in channel.`,
        assigned,
        [
            { name: "Assigned By", value: `<@${interaction.user.id}>`, inline: true },
            { name: "Assigned To", value: `<@${assignee.id}>`, inline: true },
            { name: "Alias Used", value: usedAlias ? "Yes (`/ticketassgin`)" : "No (`/ticketassign`)", inline: true },
            { name: "Next Step", value: "Use `/ticketstatus` to move workflow to `responded`, `waiting_user`, or `escalated`." }
        ]
    );
}
