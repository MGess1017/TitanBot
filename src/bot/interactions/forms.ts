// Interaction handlers: ticket, report, gear, and giveaway forms.
import {
    ActionRowBuilder, ChannelType, EmbedBuilder, GuildMember, MessageFlags, ModalBuilder,
    PermissionFlagsBits, TextInputBuilder, TextInputStyle, type Interaction
} from "discord.js";
import { buildTicketIntakeReason, classifyTicketCategory } from "../../services/ticketEnhancements";
import { ITEM_DEFS } from "../../game/catalog";
import {
    CRAFT_RECIPES, craftItem, dismantleGear, insureGear, repairGear, saveLoadout, upgradeGear
} from "../../game/gearEconomy";
import {
    buildGearLoadoutPickerPayload, buildGearPickerPayload, GEAR_ID_FALLBACK_PREFIX,
    GEAR_LOADOUT_CONTINUE_ID, GEAR_LOADOUT_PICKER_PREFIX, GEAR_PICKER_PREFIX, GEAR_UI_IDS
} from "../../game/payloads";
import { REPORT_LOG_CHANNEL_ID } from "../core/config";
import { client } from "../core/client";
import { createAndPostGiveaway, sendGiveawayLog } from "../giveaways/giveaways";
import { appendAuditEvent } from "../core/audit";
import {
    parseAppealCaseId, parseDurationMs, parseUserIdFromReportTarget, submitFormalUserReport,
    submitModerationAppeal, validateModerationAppeal
} from "../moderation/store";
import { findTicketById, saveTicketStore } from "../tickets/store";
import { getOfficialHandler, getSupportReviews } from "../tickets/support";
import { ensureUser, savePoints, syncProgressAchievements } from "../../utils";
import { buildGearActionModal, buildTicketCategoryPicker, buildTicketRetryRow } from "../ui/modals";
import { requireGuild } from "../core/guards";
import { GEAR_MODAL_PREFIX, GIVEAWAY_IDS, REPORT_IDS, TICKET_IDS } from "../ui/ids";
import { createTicketChannel } from "../tickets/channels";
import { isTicketTopic } from "../../services/ticketExperience";
import { getTicketDraft, saveTicketDraft } from "../tickets/drafts";

const gearLoadoutDrafts = new Map<string, { weapon?: string | null; armor?: string | null; ammo?: string | null }>();

/** Ticket, report, gear, and giveaway forms plus ticket satisfaction ratings. */
export async function handleFormInteraction(interaction: Interaction): Promise<boolean> {
    if (interaction.isChatInputCommand() && (interaction.commandName === "ticketintake"
        || (interaction.commandName === "ticket" && !interaction.options.getString("reason")))) {
        const guildError = requireGuild(interaction);
        if (guildError) {
            await interaction.reply({ content: guildError, flags: MessageFlags.Ephemeral }).catch(() => undefined);
            return true;
        }
        await interaction.reply({ ...buildTicketCategoryPicker(), flags: MessageFlags.Ephemeral });
        return true;
    }


    if (interaction.isButton() && Object.values(GEAR_UI_IDS).includes(interaction.customId as typeof GEAR_UI_IDS[keyof typeof GEAR_UI_IDS])) {
        const action = Object.entries(GEAR_UI_IDS).find(([, id]) => id === interaction.customId)?.[0];
        if (action === "loadout") {
            await interaction.reply({
                ...buildGearLoadoutPickerPayload({ inventory: ensureUser(interaction.user.id).inventory }),
                flags: MessageFlags.Ephemeral
            }).catch(() => undefined);
        } else if (action) {
            await interaction.reply({
                ...buildGearPickerPayload({ action: action as keyof typeof GEAR_UI_IDS, inventory: ensureUser(interaction.user.id).inventory }),
                flags: MessageFlags.Ephemeral
            }).catch(() => undefined);
        }
        return true;
    }

    if (interaction.isButton() && interaction.customId.startsWith(GEAR_ID_FALLBACK_PREFIX)) {
        await interaction.showModal(buildGearActionModal(interaction.customId.slice(GEAR_ID_FALLBACK_PREFIX.length))).catch(() => undefined);
        return true;
    }

    if (interaction.isButton() && interaction.customId === GEAR_LOADOUT_CONTINUE_ID) {
        await interaction.showModal(buildGearActionModal("loadout", gearLoadoutDrafts.get(interaction.user.id))).catch(() => undefined);
        return true;
    }

    if (interaction.isStringSelectMenu?.() && interaction.customId.startsWith(GEAR_LOADOUT_PICKER_PREFIX)) {
        const slot = interaction.customId.slice(GEAR_LOADOUT_PICKER_PREFIX.length);
        if (slot !== "weapon" && slot !== "armor") {
            await interaction.reply({ content: "That loadout selector is invalid.", flags: MessageFlags.Ephemeral });
            return true;
        }
        const user = ensureUser(interaction.user.id);
        const itemId = interaction.values[0];
        if (!(user.inventory[itemId] || 0) || ITEM_DEFS[itemId]?.kind !== slot) {
            await interaction.reply({ content: `That ${slot} is no longer owned. Reopen the loadout picker.`, flags: MessageFlags.Ephemeral });
            return true;
        }
        gearLoadoutDrafts.set(interaction.user.id, { ...(gearLoadoutDrafts.get(interaction.user.id) || {}), [slot]: itemId });
        const draft = gearLoadoutDrafts.get(interaction.user.id)!;
        await interaction.update({
            ...buildGearLoadoutPickerPayload({ inventory: user.inventory, selectedWeaponId: draft.weapon, selectedArmorId: draft.armor }),
            allowedMentions: { parse: [] }
        });
        return true;
    }

    if (interaction.isStringSelectMenu?.() && interaction.customId.startsWith(GEAR_PICKER_PREFIX)) {
        const action = interaction.customId.slice(GEAR_PICKER_PREFIX.length) as keyof typeof GEAR_UI_IDS;
        const itemId = interaction.values[0];
        const item = ITEM_DEFS[itemId];
        const user = ensureUser(interaction.user.id);
        if (!item || (action !== "craft" && !(user.inventory[itemId] || 0))) {
            await interaction.reply({ content: "That item is no longer in your inventory. Refresh the stash and choose again.", flags: MessageFlags.Ephemeral });
            return true;
        }
        const result = action === "repair" ? repairGear(user, itemId)
            : action === "insure" ? insureGear(user, itemId)
                : action === "upgrade" ? upgradeGear(user, itemId)
                    : action === "dismantle" ? dismantleGear(user, itemId)
                    : action === "craft" ? (() => {
                        const recipe = CRAFT_RECIPES.find(entry => entry.outputId === itemId);
                        return recipe ? craftItem(user, recipe) : { error: "That recipe is no longer available." };
                    })()
                        : { error: "That gear action is not supported by the owned-item picker." };
        savePoints();
        await interaction.reply({
            content: result.error || `**${item.name}** ${action} completed${result.cost ? ` for ${result.cost} FN Token$` : ""}.`,
            flags: MessageFlags.Ephemeral
        }).catch(() => undefined);
        return true;
    }

    if (interaction.isModalSubmit() && interaction.customId.startsWith(GEAR_MODAL_PREFIX)) {
        const action = interaction.customId.slice(GEAR_MODAL_PREFIX.length);
        const user = ensureUser(interaction.user.id);
        let result: { error?: string; changed?: number; cost?: number; recovered?: boolean } | null = null;
        if (action === "loadout") {
            result = saveLoadout(user, interaction.fields.getTextInputValue("name"), interaction.fields.getTextInputValue("weapon") || null, interaction.fields.getTextInputValue("armor") || null, interaction.fields.getTextInputValue("ammo") || null);
            if (!result.error) gearLoadoutDrafts.delete(interaction.user.id);
        } else if (action === "craft") {
            const recipe = CRAFT_RECIPES.find(entry => entry.outputId === interaction.fields.getTextInputValue("item").trim().toLowerCase());
            const recipeExamples = CRAFT_RECIPES.slice(0, 8).map(entry => entry.outputId).join(", ");
            result = recipe ? craftItem(user, recipe) : { error: `Unknown recipe output. Use one of: ${recipeExamples}.` };
        } else {
            const itemId = interaction.fields.getTextInputValue("item").trim().toLowerCase();
            result = action === "repair" ? repairGear(user, itemId) : action === "insure" ? insureGear(user, itemId) : action === "upgrade" ? upgradeGear(user, itemId) : dismantleGear(user, itemId);
        }
        savePoints();
        await interaction.reply({ content: result.error || `Gear ${action} completed${result.cost ? ` for ${result.cost} FN Token$` : ""}.`, flags: MessageFlags.Ephemeral }).catch(() => undefined);
        return true;
    }

    if (interaction.isModalSubmit() && (interaction.customId === TICKET_IDS.intakeModal
        || interaction.customId.startsWith(`${TICKET_IDS.intakeModal}:`))) {
        const guild = interaction.guild;
        if (!guild) {
            await interaction.reply({ content: "Ticket intake can only be used in a server.", flags: MessageFlags.Ephemeral }).catch(() => undefined);
            return true;
        }

        const summary = interaction.fields.getTextInputValue(TICKET_IDS.intakeSummary).trim();
        const selectedCategory = interaction.customId.split(":")[1];
        if (selectedCategory && !isTicketTopic(selectedCategory)) {
            await interaction.reply({ content: "This ticket form has an invalid topic. Open a new form from the support panel.", flags: MessageFlags.Ephemeral });
            return true;
        }
        const legacyCategory = !selectedCategory && interaction.fields.fields.has(TICKET_IDS.intakeCategory)
            ? interaction.fields.getTextInputValue(TICKET_IDS.intakeCategory).trim() : "";
        const category = selectedCategory || classifyTicketCategory(legacyCategory || "general");
        const details = interaction.fields.getTextInputValue(TICKET_IDS.intakeDetails).trim();
        // Forms opened before deployment can still include the removed platform field.
        const platform = interaction.fields.fields.has(TICKET_IDS.intakePlatform)
            ? interaction.fields.getTextInputValue(TICKET_IDS.intakePlatform).trim() : "";
        const evidence = interaction.fields.getTextInputValue(TICKET_IDS.intakeEvidence).trim();
        const draft = {
            category: isTicketTopic(category) ? category : "general" as const,
            summary, details, evidence, platform: platform || getTicketDraft(guild.id, interaction.user.id)?.platform,
            at: Date.now()
        };
        const retained = saveTicketDraft(guild.id, interaction.user.id, draft);
        const retry = retained ? [buildTicketRetryRow()] : [];
        const retentionWarning = retained ? "" : " Your draft could not be saved. Copy your details before retrying.";
        if (!summary || !details) {
            await interaction.reply({
                content: `Please include a short summary and tell us what happened.${retentionWarning}`,
                components: retry,
                flags: MessageFlags.Ephemeral
            });
            return true;
        }
        const intakeCategory = classifyTicketCategory(category);
        if (["report", "appeal", "billing"].includes(intakeCategory) && !evidence.trim()) {
            await interaction.reply({ content: `Please include a screenshot or message link for a ${intakeCategory} ticket, then submit again.${retentionWarning}`, components: retry, flags: MessageFlags.Ephemeral });
            return true;
        }
        const appealCaseId = intakeCategory === "appeal"
            ? parseAppealCaseId(summary, details, evidence)
            : null;
        if (intakeCategory === "appeal" && !appealCaseId) {
            await interaction.reply({
                content: `Appeal tickets must reference your moderation receipt, for example: Case #123.${retentionWarning}`,
                components: retry,
                flags: MessageFlags.Ephemeral
            });
            return true;
        }
        if (appealCaseId) {
            const appealValidation = validateModerationAppeal(guild.id, interaction.user.id, appealCaseId);
            if (!appealValidation.ok) {
                await interaction.reply({
                    content: `${appealValidation.error}${retentionWarning}`,
                    components: retry,
                    flags: MessageFlags.Ephemeral
                });
                return true;
            }
        }
        const reason = buildTicketIntakeReason({ category, summary, details, platform: draft.platform, evidence });
        const priority = category.toLowerCase().includes("billing") ? "high" : "normal";

        await interaction.deferReply({ flags: MessageFlags.Ephemeral });
        let created;
        try {
            created = await createTicketChannel(guild, interaction.user.id, reason, priority, false, draft);
        } catch (error) {
            console.error("Ticket creation failed; draft retained where possible:", error);
            await interaction.editReply({ content: `Could not create your ticket. Check for an existing ticket before retrying.${retentionWarning}`, components: retry });
            return true;
        }
        if (created.error) {
            await interaction.editReply({ content: created.error + retentionWarning, components: retry, allowedMentions: { parse: [] } });
            return true;
        }
        if (!created.channelId) {
            console.error("Ticket creation returned no channel:", { guildId: guild.id, ownerId: interaction.user.id });
            await interaction.editReply({ content: "Could not confirm your ticket channel. Please contact staff before trying again.", components: retry });
            return true;
        }
        if (!saveTicketDraft(guild.id, interaction.user.id, null)) console.warn("Could not clear the submitted ticket draft.");
        if (appealCaseId && created.ticketId) {
            try {
                submitModerationAppeal({
                    guildId: guild.id,
                    caseId: appealCaseId,
                    appellantId: interaction.user.id,
                    ticketId: created.ticketId,
                    reason: `${summary}\n${details}`.trim(),
                    evidence
                });
            } catch (error) {
                console.error("Appeal ticket was created but its moderation link could not be saved:", error);
                await interaction.editReply({
                    content: `Your appeal ticket <#${created.channelId}> was created, but its Case #${appealCaseId} link could not be saved. Do not open a duplicate; ask staff to inspect the ticket.`
                });
                return true;
            }
        }
        await interaction.editReply({
            embeds: [new EmbedBuilder()
                .setColor(0x9b59b6)
                .setTitle("Ticket Opened")
                .setDescription([
                    `• Continue in <#${created.channelId}>.`,
                    "• Add any screenshots or files there.",
                    "• The support team will reply in your ticket."
                ].join("\n"))],
            allowedMentions: { parse: [] }
        });
        return true;
    }

    if (interaction.isModalSubmit() && interaction.customId === REPORT_IDS.adminModal) {
        const guild = interaction.guild;
        if (!guild) {
            await interaction.reply({ content: "Admin report intake can only be used in a server.", flags: MessageFlags.Ephemeral }).catch(() => undefined);
            return true;
        }

        const member = interaction.member as GuildMember | null;
        if (!member?.permissions.has(PermissionFlagsBits.Administrator)) {
            await interaction.reply({ content: "Only administrators can file reports from this panel.", flags: MessageFlags.Ephemeral }).catch(() => undefined);
            return true;
        }

        const targetRaw = interaction.fields.getTextInputValue(REPORT_IDS.adminTarget) || "";
        const targetId = parseUserIdFromReportTarget(targetRaw);
        if (!targetId) {
            await interaction.reply({ content: "Target must be a valid Discord user mention or user ID.", flags: MessageFlags.Ephemeral }).catch(() => undefined);
            return true;
        }

        const targetUser = await client.users.fetch(targetId).catch(() => null);
        if (!targetUser) {
            await interaction.reply({ content: "Unable to fetch that user from Discord.", flags: MessageFlags.Ephemeral }).catch(() => undefined);
            return true;
        }

        const summary = (interaction.fields.getTextInputValue(REPORT_IDS.adminSummary) || "").trim();
        const details = (interaction.fields.getTextInputValue(REPORT_IDS.adminDetails) || "").trim();
        const evidence = (interaction.fields.getTextInputValue(REPORT_IDS.adminEvidence) || "").trim() || null;
        if (!summary) {
            await interaction.reply({ content: "Report summary is required.", flags: MessageFlags.Ephemeral }).catch(() => undefined);
            return true;
        }

        const result = await submitFormalUserReport({
            guild,
            reporterId: interaction.user.id,
            targetUser,
            summary,
            details,
            evidence
        });

        await interaction.reply({
            embeds: [new EmbedBuilder()
                .setColor(result.flagged ? 0xdc2626 : 0x0ea5e9)
                .setTitle("🚨 Formal User Report Filed")
                .addFields(
                    { name: "Report ID", value: `#${result.entry.id}`, inline: true },
                    { name: "Target", value: `<@${targetUser.id}>`, inline: true },
                    { name: "Reporter", value: `<@${interaction.user.id}>`, inline: true },
                    { name: "Summary", value: result.entry.summary, inline: false },
                    { name: "Evidence", value: evidence || "Not provided", inline: false },
                    { name: "Total Reports On User", value: `${result.totalReportsForTarget}${result.flagged ? " 🚩" : ""}`, inline: true },
                    { name: "Logged Channel", value: `<#${REPORT_LOG_CHANNEL_ID}>`, inline: true }
                )
                .setTimestamp(new Date())],
            flags: MessageFlags.Ephemeral
        }).catch(() => undefined);
        return true;
    }


    if (interaction.isModalSubmit() && interaction.customId === GIVEAWAY_IDS.raidItemModal) {
        const guild = interaction.guild;
        if (!guild) {
            await interaction.reply({ content: "Raid item giveaways can only be created in a server.", flags: MessageFlags.Ephemeral }).catch(() => undefined);
            return true;
        }
        const member = interaction.member as GuildMember | null;
        if (!member || !member.permissions.has(PermissionFlagsBits.Administrator)) {
            await interaction.reply({ content: "Only administrators can create raid item giveaways.", flags: MessageFlags.Ephemeral }).catch(() => undefined);
            return true;
        }

        const itemId = (interaction.fields.getTextInputValue(GIVEAWAY_IDS.raidItemId) || "").trim().toLowerCase();
        const item = ITEM_DEFS[itemId];
        if (!item) {
            await interaction.reply({ content: `Unknown raid item: ${itemId}`, flags: MessageFlags.Ephemeral }).catch(() => undefined);
            return true;
        }
        const quantity = Math.max(1, Number.parseInt(interaction.fields.getTextInputValue(GIVEAWAY_IDS.raidItemQty) || "1", 10) || 1);
        const durationRaw = (interaction.fields.getTextInputValue(GIVEAWAY_IDS.raidDuration) || "").trim();
        const durationMs = parseDurationMs(durationRaw);
        if (!durationMs) {
            await interaction.reply({ content: "Invalid duration. Use values like 30m, 6h, or 2d.", flags: MessageFlags.Ephemeral }).catch(() => undefined);
            return true;
        }
        const winnerCount = Math.max(1, Math.min(20, Number.parseInt(interaction.fields.getTextInputValue(GIVEAWAY_IDS.raidWinners) || "1", 10) || 1));
        const description = (interaction.fields.getTextInputValue(GIVEAWAY_IDS.raidDescription) || "").slice(0, 400);
        const channel = interaction.channel;
        if (!channel || channel.type !== ChannelType.GuildText || !("send" in channel)) {
            await interaction.reply({ content: "This panel must be used in a text channel.", flags: MessageFlags.Ephemeral }).catch(() => undefined);
            return true;
        }

        const giveaway = await createAndPostGiveaway({
            guild,
            channel,
            hostId: interaction.user.id,
            prize: `${item.name} Giveaway`,
            description,
            durationMs,
            winnerCount,
            roleRequiredId: null,
            rewardKind: "item",
            rewardItemId: itemId,
            rewardQty: quantity
        });
        if (!giveaway) {
            await interaction.reply({ content: "Failed to post the raid item giveaway.", flags: MessageFlags.Ephemeral }).catch(() => undefined);
            return true;
        }
        appendAuditEvent("giveaway_item_created", {
            guildId: guild.id,
            giveawayId: giveaway.id,
            hostId: interaction.user.id,
            channelId: channel.id,
            itemId,
            quantity,
            durationMs,
            winnerCount,
            source: "panel"
        });
        await sendGiveawayLog(guild.id, `Giveaway #${giveaway.id} Created`, [
            { name: "Raid Item", value: `${item.name} (${itemId}) x${quantity}`, inline: false },
            { name: "Host", value: `<@${interaction.user.id}>`, inline: true },
            { name: "Channel", value: `<#${channel.id}>`, inline: true },
            { name: "Winners", value: `${winnerCount}`, inline: true }
        ]);
        await interaction.reply({ content: `Raid item giveaway #${giveaway.id} is now live in <#${channel.id}>.`, flags: MessageFlags.Ephemeral }).catch(() => undefined);
        return true;
    }

    if (interaction.isButton() && interaction.customId.startsWith(`${TICKET_IDS.csatPrefix}:`)) {
        const parts = interaction.customId.split(":");
        const ticketId = Number(parts[1]);
        const rating = Math.max(1, Math.min(5, Number(parts[2]) || 5));
        const ticket = findTicketById(ticketId);
        if (!ticket) {
            if (interaction.guildId) {
                await interaction.reply({ content: "Ticket was not found for this feedback.", flags: MessageFlags.Ephemeral }).catch(() => undefined);
            } else {
                await interaction.reply({ content: "Ticket was not found for this feedback." }).catch(() => undefined);
            }
            return true;
        }

        if (ticket.ownerId !== interaction.user.id) {
            await interaction.reply({ content: "Only the member who opened this ticket can review it.", ...(interaction.guildId ? { flags: MessageFlags.Ephemeral } : {}) });
            return true;
        }
        if (ticket.status !== "resolved" || !ticket.assignedToId) {
            await interaction.reply({ content: "This ticket is not eligible for review yet.", ...(interaction.guildId ? { flags: MessageFlags.Ephemeral } : {}) });
            return true;
        }
        const modal = new ModalBuilder()
            .setCustomId(`${TICKET_IDS.csatModal}:${ticket.id}:${rating}`)
            .setTitle(`Support Review • ${"⭐".repeat(rating)}`)
            .addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(
                new TextInputBuilder().setCustomId(TICKET_IDS.csatComment).setLabel("Optional written review")
                    .setStyle(TextInputStyle.Paragraph).setRequired(false).setMaxLength(500)
            ));
        await interaction.showModal(modal);
        return true;
    }
    if (interaction.isModalSubmit() && interaction.customId.startsWith(`${TICKET_IDS.csatModal}:`)) {
        const [, , ticketIdRaw, ratingRaw] = interaction.customId.split(":");
        const ticket = findTicketById(Number(ticketIdRaw));
        const rating = Number(ratingRaw);
        if (!ticket || ticket.ownerId !== interaction.user.id || ticket.status !== "resolved" || !ticket.assignedToId) {
            await interaction.reply({ content: "This ticket review is no longer available.", flags: MessageFlags.Ephemeral });
            return true;
        }
        const comment = interaction.fields.getTextInputValue(TICKET_IDS.csatComment).trim();
        const guild = client.guilds.cache.get(ticket.guildId) || await client.guilds.fetch(ticket.guildId).catch(() => null);
        const handler = guild ? await getOfficialHandler(guild, ticket.assignedToId) : null;
        if (!handler) {
            await interaction.reply({ content: "This handler is no longer eligible for official support ratings.", flags: MessageFlags.Ephemeral });
            return true;
        }
        try {
            const supportReviews = getSupportReviews();
            const review = supportReviews.submit({
                guildId: ticket.guildId,
                ticketId: ticket.id,
                ownerId: ticket.ownerId,
                handlerId: ticket.assignedToId,
                category: ticket.category || "general",
                rating,
                comment
            });
            ticket.csat = {
                rating,
                submittedAt: review.at,
                submittedById: interaction.user.id,
                ...(comment ? { comment } : {})
            };
            ticket.updatedAt = Date.now();
            if (!saveTicketStore()) {
                supportReviews.rollbackReview(ticket.guildId, ticket.id);
                throw new Error("The ticket review could not be linked to the ticket record.");
            }
            const stats = supportReviews.stats(ticket.guildId, ticket.assignedToId);
            const handlerState = ensureUser(ticket.assignedToId);
            handlerState.progression.reputation = stats.reputation.lifetime;
            handlerState.progression.support.ratingCount += 1;
            handlerState.progression.support.ratingSum += rating;
            if (rating === 5) {
                handlerState.progression.support.fiveStarReviews += 1;
                handlerState.progression.support.fiveStarStreak += 1;
            } else handlerState.progression.support.fiveStarStreak = 0;
            handlerState.progression.support.reputation = stats.reputation.lifetime;
            handlerState.progression.support.perfectMonths = stats.perfectMonths;
            syncProgressAchievements(ticket.assignedToId);
            savePoints();
            appendAuditEvent("ticket_csat", {
                ticketId: ticket.id,
                guildId: ticket.guildId,
                handlerId: ticket.assignedToId,
                rating,
                submittedById: interaction.user.id
            });
            await interaction.reply({ content: `Thanks for rating ticket #${ticket.id}: ${"⭐".repeat(rating)}`, flags: MessageFlags.Ephemeral });
        } catch (error) {
            await interaction.reply({ content: error instanceof Error ? error.message : "The review could not be saved.", flags: MessageFlags.Ephemeral });
        }
        return true;
    }
    return false;
}
