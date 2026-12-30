"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PROMOTION_PREFIX = void 0;
exports.getPromotionStore = getPromotionStore;
exports.ensurePromotionPanelForGuild = ensurePromotionPanelForGuild;
exports.handlePromotionInteraction = handlePromotionInteraction;
const discord_js_1 = require("discord.js");
const client_1 = require("../core/client");
const config_1 = require("../core/config");
const promotions_1 = require("../../features/promotions");
const promotionQuestions_1 = require("../../features/promotionQuestions");
const audit_1 = require("../core/audit");
const store_1 = require("../moderation/store");
const panels_1 = require("../ui/panels");
exports.PROMOTION_PREFIX = "promotion:";
const PROMOTION_PANEL_TITLE = "FNTCORD | PROMOTION COMMAND";
const QUESTIONS_PER_PAGE = 4;
const RANK_COLORS = { Owner: 0xf59e0b, Admiral: 0x3b82f6, Shaman: 0xa855f7, Grunt: 0x22c55e, Initiate: 0x64748b };
const pendingApprovalLocks = new Set();
let promotionStore;
function getPromotionStore() {
    return promotionStore ?? (promotionStore = new promotions_1.PromotionStore(config_1.PROMOTION_DATA_FILE));
}
async function ensurePromotionPanelForGuild(guild) {
    const category = await guild.channels.fetch(config_1.PROMOTION_CATEGORY_ID);
    if (!category || category.type !== discord_js_1.ChannelType.GuildCategory) {
        throw new Error(`Promotion category ${config_1.PROMOTION_CATEGORY_ID} is missing or is not a category.`);
    }
    const botMember = guild.members.me || await guild.members.fetchMe();
    let channel = guild.channels.cache.find(candidate => candidate.type === discord_js_1.ChannelType.GuildText && candidate.name === "promotion");
    if (!channel) {
        channel = await guild.channels.create({
            name: "promotion",
            type: discord_js_1.ChannelType.GuildText,
            parent: category.id,
            topic: "Owner-only promotion testing and approval command.",
            reason: "Create the owner-only promotion command panel."
        });
    }
    if (channel.type !== discord_js_1.ChannelType.GuildText || channel.parentId !== category.id) {
        throw new Error("The Promotion channel is unavailable under its configured category.");
    }
    await channel.permissionOverwrites.edit(guild.roles.everyone.id, { ViewChannel: false });
    await channel.permissionOverwrites.edit(botMember.id, {
        ViewChannel: true, SendMessages: true, EmbedLinks: true, ReadMessageHistory: true, ManageMessages: true
    });
    await channel.permissionOverwrites.edit(config_1.BOT_OWNER_USER_ID, {
        ViewChannel: true, SendMessages: true, EmbedLinks: true, ReadMessageHistory: true
    });
    for (const overwrite of category.permissionOverwrites.cache.values()) {
        if (overwrite.type === 0 && overwrite.allow.has(discord_js_1.PermissionFlagsBits.ViewChannel)) {
            await channel.permissionOverwrites.edit(overwrite.id, { ViewChannel: false });
        }
    }
    for (const overwrite of channel.permissionOverwrites.cache.values()) {
        if (overwrite.type === 0 && overwrite.id !== guild.roles.everyone.id
            && overwrite.allow.has(discord_js_1.PermissionFlagsBits.ViewChannel)) {
            await channel.permissionOverwrites.edit(overwrite.id, { ViewChannel: false });
        }
    }
    await ensurePromotionRoles(guild);
    await upsertPromotionPanel(channel);
}
async function ensurePromotionRoles(guild) {
    for (const name of [...promotions_1.PROMOTION_RANKS]) {
        let role = guild.roles.cache.find(candidate => candidate.name === name);
        if (!role) {
            role = await guild.roles.create({
                name, color: RANK_COLORS[name], hoist: name === "Owner" || name === "Admiral",
                mentionable: false,
                permissions: [],
                reason: "Create a standardized FNT promotion rank."
            });
        }
    }
    const ownerRole = guild.roles.cache.find(candidate => candidate.name === "Owner");
    const owner = await guild.members.fetch(config_1.BOT_OWNER_USER_ID).catch(() => null);
    if (ownerRole && owner && !owner.roles.cache.has(ownerRole.id)) {
        await owner.roles.add(ownerRole, "Assign the configured FNT Owner rank.");
    }
}
function launcherPayload(guildId) {
    const pending = getPromotionStore().list(guildId).filter(attempt => attempt.status === "pending").length;
    return {
        embeds: [new discord_js_1.EmbedBuilder()
                .setColor(0xf59e0b)
                .setTitle(PROMOTION_PANEL_TITLE)
                .setDescription([
                "## FNT Promotion Command",
                "Launch a private 30-question factual gaming examination, then approve or deny qualified candidates.",
                "",
                "**Passing:** 25/30\n**Versions:** 7 rotating versions\n**Rare outcome:** 1% Golden Ticket\n**Review:** Owner approval required\n**Ranks:** Owner • Admiral • Shaman • Grunt • Initiate",
                "",
                `-# Pending decisions: **${pending}** • Candidate panels are delivered privately by DM.`
            ].join("\n"))
                .setFooter({ text: "OWNER ONLY • ALL ATTEMPTS, SCORES AND DECISIONS ARE LOGGED" })],
        components: [
            new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.ButtonBuilder().setCustomId(`${exports.PROMOTION_PREFIX}launch`).setLabel("Launch Candidate Test").setStyle(discord_js_1.ButtonStyle.Primary), new discord_js_1.ButtonBuilder().setCustomId(`${exports.PROMOTION_PREFIX}results`).setLabel("Review Results").setStyle(discord_js_1.ButtonStyle.Success), new discord_js_1.ButtonBuilder().setCustomId(`${exports.PROMOTION_PREFIX}history`).setLabel("Recent Test History").setStyle(discord_js_1.ButtonStyle.Secondary))
        ],
        allowedMentions: { parse: [] }
    };
}
async function upsertPromotionPanel(channel) {
    const storedId = (0, store_1.getGuildPanelMessageId)(channel.guild.id, "promotionPanel");
    const message = await (0, panels_1.upsertManagedPanel)(channel, PROMOTION_PANEL_TITLE, storedId, launcherPayload(channel.guild.id));
    (0, store_1.setGuildPanelMessageId)(channel.guild.id, "promotionPanel", message.id);
}
function candidateInvite(attempt) {
    if (attempt.goldenTicket) {
        return {
            embeds: [new discord_js_1.EmbedBuilder()
                    .setColor(0xf5c542)
                    .setTitle("🎟️ GOLDEN TICKET AWARDED")
                    .setDescription([
                    "**You beat the 1-in-100 draw.**",
                    "",
                    "Your examination requirement is bypassed. This ticket places you directly into the Owner's promotion review queue.",
                    "",
                    "The Owner may promote you at their discretion. The ticket does not automatically grant a rank, promise a timeframe, or guarantee approval."
                ].join("\n"))
                    .setFooter({ text: `Golden Ticket • Attempt ${attempt.id.slice(0, 8)}` })],
            components: [],
            allowedMentions: { parse: [] }
        };
    }
    return {
        embeds: [new discord_js_1.EmbedBuilder()
                .setColor(0xf59e0b)
                .setTitle("FNT Promotion Examination")
                .setDescription([
                `You have been selected for ${(0, promotionQuestions_1.getPromotionVersion)(attempt.versionId).label}.`,
                "",
                "**30 multiple-choice questions**\nA score of **25/30** qualifies you for owner review. Passing does not automatically promote you.",
                "",
                "This panel is private to you. Your answers, score and final decision are logged."
            ].join("\n"))
                .setFooter({ text: `Version ${attempt.versionId}/${promotionQuestions_1.PROMOTION_VERSIONS.length} • Attempt ${attempt.id.slice(0, 8)}` })],
        components: [new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.ButtonBuilder().setCustomId(`${exports.PROMOTION_PREFIX}begin:${attempt.id}`).setLabel("Begin Private Test").setStyle(discord_js_1.ButtonStyle.Success))],
        allowedMentions: { parse: [] }
    };
}
function candidatePage(attempt) {
    const version = (0, promotionQuestions_1.getPromotionVersion)(attempt.versionId);
    const start = attempt.page * QUESTIONS_PER_PAGE;
    const positions = Array.from({ length: QUESTIONS_PER_PAGE }, (_, offset) => start + offset)
        .filter(position => position < version.questions.length);
    const rows = positions.map(position => {
        const index = attempt.questionOrder[position];
        const question = version.questions[index];
        return new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.StringSelectMenuBuilder()
            .setCustomId(`${exports.PROMOTION_PREFIX}answer:${attempt.id}:${index}`)
            .setPlaceholder(`${position + 1}. ${question.prompt}`.slice(0, 150))
            .addOptions(attempt.optionOrders[index].map(optionIndex => ({
            label: question.options[optionIndex].slice(0, 100),
            value: String(optionIndex),
            default: attempt.answers[index] === optionIndex
        }))));
    });
    const complete = attempt.answers.every(answer => answer !== null);
    rows.push(new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.ButtonBuilder().setCustomId(`${exports.PROMOTION_PREFIX}page:${attempt.id}:${attempt.page - 1}`)
        .setLabel("Previous").setStyle(discord_js_1.ButtonStyle.Secondary).setDisabled(attempt.page === 0), new discord_js_1.ButtonBuilder().setCustomId(`${exports.PROMOTION_PREFIX}page:${attempt.id}:${attempt.page + 1}`)
        .setLabel("Next").setStyle(discord_js_1.ButtonStyle.Secondary).setDisabled((attempt.page + 1) * QUESTIONS_PER_PAGE >= version.questions.length), new discord_js_1.ButtonBuilder().setCustomId(`${exports.PROMOTION_PREFIX}submit:${attempt.id}`)
        .setLabel("Submit 30 Answers").setStyle(discord_js_1.ButtonStyle.Success).setDisabled(!complete)));
    const answered = attempt.answers.filter(answer => answer !== null).length;
    return {
        embeds: [new discord_js_1.EmbedBuilder()
                .setColor(0xf59e0b)
                .setTitle(`Promotion Test • ${version.label}`)
                .setDescription([
                `**Questions ${start + 1}-${Math.min(start + QUESTIONS_PER_PAGE, 30)} of 30**`,
                `Answered: **${answered}/30**`,
                "-# Select one factual answer for every question."
            ].join("\n"))
                .setFooter({ text: "PRIVATE CANDIDATE PANEL • 25/30 qualifies for review" })],
        components: rows,
        allowedMentions: { parse: [] }
    };
}
function ownerResults(attempts, all) {
    const selected = attempts.filter(attempt => all
        ? attempt.status !== "active" || attempt.inviteDeliveryFailed
        : attempt.status === "pending" || attempt.inviteDeliveryFailed || attempt.decisionDeliveryFailed).slice(0, 25);
    const embed = new discord_js_1.EmbedBuilder()
        .setColor(all ? 0x64748b : 0xf59e0b)
        .setTitle(all ? "Promotion Test History" : "Promotion Review Queue")
        .setDescription(selected.length
        ? selected.map(attempt => [
            `<@${attempt.candidateId}> • **${attempt.status.toUpperCase()}**`,
            attempt.goldenTicket
                ? `Outcome: **🎟️ GOLDEN TICKET** • <t:${Math.floor((attempt.completedAt || attempt.createdAt) / 1000)}:R>`
                : `Score: **${attempt.score ?? "-"} / 30** • Version **${attempt.versionId}** • <t:${Math.floor((attempt.completedAt || attempt.createdAt) / 1000)}:R>`,
            attempt.reviewReason ? `Note: ${attempt.reviewReason}` : "",
            attempt.inviteDeliveryFailed ? "⚠️ Candidate DM delivery failed; relaunch is available." : "",
            attempt.decisionDeliveryFailed ? "⚠️ Decision DM delivery failed; resend is available." : ""
        ].filter(Boolean).join("\n")).join("\n\n").slice(0, 4000)
        : all ? "No completed tests yet." : "No candidates are awaiting promotion review.");
    if (!selected.length)
        return { embeds: [embed], components: [], allowedMentions: { parse: [] } };
    const menu = new discord_js_1.StringSelectMenuBuilder()
        .setCustomId(all ? `${exports.PROMOTION_PREFIX}history_select` : `${exports.PROMOTION_PREFIX}review`)
        .setPlaceholder(all ? "Inspect a completed test" : "Select a qualified candidate")
        .addOptions(selected.map(attempt => ({
        label: `${attempt.candidateId} • ${attempt.status}`.slice(0, 100),
        description: (attempt.goldenTicket
            ? "Golden Ticket • Owner discretion"
            : `Score ${attempt.score ?? "-"} / 30 • Version ${attempt.versionId}`).slice(0, 100),
        value: attempt.id
    })));
    return {
        embeds: [embed],
        components: [new discord_js_1.ActionRowBuilder().addComponents(menu)],
        allowedMentions: { parse: [] }
    };
}
function reviewPayload(attempt) {
    const lines = attempt.goldenTicket
        ? "No questions required — Golden Ticket bypass."
        : attempt.answers.map((answer, index) => `${index + 1}. ${answer === null ? "Unanswered" : `Choice ${answer + 1}`}`).join(" ");
    const description = attempt.goldenTicket
        ? [
            `<@${attempt.candidateId}> received a **Golden Ticket** from the 1-in-100 launch draw.`,
            "The 25/30 examination requirement is bypassed, but promotion remains entirely at Owner discretion.",
            `Status: **${attempt.status.toUpperCase()}**`
        ]
        : [
            `<@${attempt.candidateId}> completed **Version ${attempt.versionId}** with **${attempt.score}/30**.`,
            attempt.qualified ? "The candidate qualifies for owner approval." : "The candidate did not reach the 25/30 threshold.",
            `Status: **${attempt.status.toUpperCase()}**`
        ];
    return {
        embeds: [new discord_js_1.EmbedBuilder()
                .setColor(attempt.goldenTicket ? 0xf5c542 : attempt.qualified ? 0x22c55e : 0xef4444)
                .setTitle(attempt.goldenTicket ? `🎟️ Golden Ticket Holder • ${attempt.candidateId}` : `Promotion Candidate • ${attempt.candidateId}`)
                .setDescription(description.join("\n"))
                .addFields({ name: attempt.goldenTicket ? "Test Requirement" : "Recorded Answers", value: lines.slice(0, 1024), inline: false })
                .setFooter({ text: `Attempt ${attempt.id} • Started ${new Date(attempt.createdAt).toISOString()}` })],
        components: attempt.status === "pending" ? [
            new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.StringSelectMenuBuilder().setCustomId(`${exports.PROMOTION_PREFIX}approve_rank:${attempt.id}`)
                .setPlaceholder("Approve and assign a promotion rank")
                .addOptions(promotions_1.PROMOTION_RANKS.filter(rank => rank !== "Owner").map(rank => ({ label: rank, value: rank })))),
            new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.ButtonBuilder().setCustomId(`${exports.PROMOTION_PREFIX}deny:${attempt.id}`).setLabel("Deny Promotion").setStyle(discord_js_1.ButtonStyle.Danger))
        ] : attempt.inviteDeliveryFailed ? [
            new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.ButtonBuilder().setCustomId(`${exports.PROMOTION_PREFIX}resend_invite:${attempt.id}`)
                .setLabel("Resend Candidate DM").setStyle(discord_js_1.ButtonStyle.Primary))
        ] : attempt.decisionDeliveryFailed ? [
            new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.ButtonBuilder().setCustomId(`${exports.PROMOTION_PREFIX}resend_decision:${attempt.id}`)
                .setLabel("Resend Decision DM").setStyle(discord_js_1.ButtonStyle.Primary))
        ] : [],
        allowedMentions: { parse: [] }
    };
}
async function notifyOwnerCandidateResult(guild, attempt) {
    const owner = await guild.client.users.fetch(config_1.BOT_OWNER_USER_ID);
    await owner.send({
        embeds: [new discord_js_1.EmbedBuilder().setColor(attempt.goldenTicket ? 0xf5c542 : attempt.qualified ? 0x22c55e : 0xef4444)
                .setTitle(attempt.goldenTicket ? "🎟️ Golden Ticket Holder Awaiting Review" : attempt.qualified ? "Promotion Test Awaiting Review" : "Promotion Test Completed")
                .setDescription(attempt.goldenTicket
                ? `<@${attempt.candidateId}> won the **1-in-100 Golden Ticket** and bypassed the exam.\nOpen the Promotion panel to approve or deny promotion at your discretion.`
                : `<@${attempt.candidateId}> scored **${attempt.score}/30** on Version ${attempt.versionId}.\n${attempt.qualified ? "Open the Promotion panel to approve or deny." : "No owner review is required."}`)]
    }).catch(error => console.warn("[promotion] Could not notify owner of test result:", error));
}
function requireOwner(interaction) {
    if (interaction.user.id !== config_1.BOT_OWNER_USER_ID)
        throw new Error("Only the configured server Owner can use Promotion Command.");
}
async function handlePromotionInteraction(interaction) {
    if (!(interaction.isButton() || interaction.isStringSelectMenu() || interaction.isModalSubmit()))
        return false;
    if (!interaction.customId.startsWith(exports.PROMOTION_PREFIX))
        return false;
    const parts = interaction.customId.split(":");
    const action = parts[1];
    try {
        const store = getPromotionStore();
        if (["launch", "results", "history"].includes(action)) {
            requireOwner(interaction);
            if (!interaction.guild || interaction.channel?.type !== discord_js_1.ChannelType.GuildText
                || interaction.channel.name !== "promotion" || interaction.channel.parentId !== config_1.PROMOTION_CATEGORY_ID) {
                throw new Error("Use Promotion Command in its designated channel.");
            }
            if (action === "launch" && interaction.isButton()) {
                await interaction.showModal(new discord_js_1.ModalBuilder().setCustomId(`${exports.PROMOTION_PREFIX}launch_submit`).setTitle("Launch promotion test")
                    .addComponents(new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.TextInputBuilder().setCustomId("candidate_id").setLabel("Candidate Discord ID")
                    .setPlaceholder("17-21 digit user ID").setStyle(discord_js_1.TextInputStyle.Short).setRequired(true)
                    .setMinLength(17).setMaxLength(21))));
                return true;
            }
            if ((action === "results" || action === "history") && interaction.isButton()) {
                await interaction.reply({ ...ownerResults(store.list(interaction.guild.id), action === "history"), flags: discord_js_1.MessageFlags.Ephemeral });
                return true;
            }
        }
        if (action === "launch_submit" && interaction.isModalSubmit()) {
            requireOwner(interaction);
            if (!interaction.guild)
                throw new Error("Promotion Command is server-only.");
            const candidateId = interaction.fields.getTextInputValue("candidate_id").trim();
            if (!/^\d{17,21}$/.test(candidateId))
                throw new Error("Enter a valid Discord user ID.");
            const member = await interaction.guild.members.fetch(candidateId).catch(() => null);
            if (!member)
                throw new Error("That user is not currently in this server.");
            const activeAttempt = store.list(interaction.guild.id).find(item => item.candidateId === candidateId && item.status === "active");
            const attempt = activeAttempt || store.start(interaction.guild.id, candidateId, interaction.user.id);
            try {
                await member.send(candidateInvite(attempt));
                store.markInviteDelivery(attempt.id, false);
            }
            catch (error) {
                store.markInviteDelivery(attempt.id, true);
                throw new Error("The candidate's DMs are closed. Enable DMs and launch the test again.");
            }
            (0, audit_1.appendAuditEvent)(activeAttempt
                ? "promotion_test_relaunched"
                : attempt.goldenTicket ? "promotion_golden_ticket_awarded" : "promotion_test_launched", {
                attemptId: attempt.id, guildId: attempt.guildId, candidateId,
                requestedById: interaction.user.id, versionId: attempt.versionId,
                goldenTicket: attempt.goldenTicket
            });
            if (attempt.goldenTicket)
                await notifyOwnerCandidateResult(interaction.guild, attempt);
            await interaction.reply({
                content: attempt.goldenTicket
                    ? `🎟️ <@${candidateId}> received a **Golden Ticket**. The Owner has been notified for discretionary review.`
                    : `Private Version ${attempt.versionId} test ${activeAttempt ? "re-sent" : "sent"} to <@${candidateId}>.`,
                flags: discord_js_1.MessageFlags.Ephemeral, allowedMentions: { parse: [] }
            });
            return true;
        }
        if (["begin", "answer", "page", "submit"].includes(action)) {
            const attemptId = parts[2];
            let attempt = store.get(attemptId);
            if (!attempt || attempt.candidateId !== interaction.user.id || attempt.status !== "active") {
                throw new Error("This private test is no longer active.");
            }
            if (action === "begin" && interaction.isButton()) {
                await interaction.update(candidatePage(attempt));
                return true;
            }
            if (action === "answer" && interaction.isStringSelectMenu()) {
                attempt = store.answer(attemptId, interaction.user.id, Number(parts[3]), Number(interaction.values[0]));
                await interaction.update(candidatePage(attempt));
                return true;
            }
            if (action === "page" && interaction.isButton()) {
                attempt = store.setPage(attemptId, interaction.user.id, Number(parts[3]));
                await interaction.update(candidatePage(attempt));
                return true;
            }
            if (action === "submit" && interaction.isButton()) {
                attempt = store.submit(attemptId, interaction.user.id);
                (0, audit_1.appendAuditEvent)("promotion_test_completed", {
                    attemptId: attempt.id, guildId: attempt.guildId, candidateId: attempt.candidateId,
                    versionId: attempt.versionId, score: attempt.score, qualified: attempt.qualified, answers: attempt.answers
                });
                await interaction.update({
                    embeds: [new discord_js_1.EmbedBuilder()
                            .setColor(attempt.qualified ? 0x22c55e : 0xef4444)
                            .setTitle(attempt.qualified ? "Promotion Qualified" : "Promotion Test Not Passed")
                            .setDescription(attempt.qualified
                            ? `You scored **${attempt.score}/30**. Your result is now awaiting the Owner's approval.`
                            : `You scored **${attempt.score}/30**. The requirement is 25/30. A different factual version may be available on your next launch.`)
                            .setFooter({ text: "Score and complete answer set recorded by TitanBot" })],
                    components: []
                });
                const guild = client_1.client.guilds.cache.get(attempt.guildId) || await client_1.client.guilds.fetch(attempt.guildId);
                await notifyOwnerCandidateResult(guild, attempt);
                return true;
            }
        }
        if (action === "review" || action === "history_select") {
            requireOwner(interaction);
            if (!interaction.isStringSelectMenu() || !interaction.guild)
                throw new Error("Open the Promotion review again.");
            const attempt = store.get(interaction.values[0]);
            if (!attempt || attempt.guildId !== interaction.guild.id)
                throw new Error("That test result is unavailable.");
            await interaction.reply({ ...reviewPayload(attempt), flags: discord_js_1.MessageFlags.Ephemeral });
            return true;
        }
        if (action === "deny" && interaction.isButton()) {
            requireOwner(interaction);
            const attempt = store.get(parts[2]);
            if (!attempt)
                throw new Error("That test result is unavailable.");
            await interaction.showModal(new discord_js_1.ModalBuilder().setCustomId(`${exports.PROMOTION_PREFIX}deny_submit:${attempt.id}`).setTitle("Deny promotion")
                .addComponents(new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.TextInputBuilder().setCustomId("reason").setLabel("Private decision reason")
                .setStyle(discord_js_1.TextInputStyle.Paragraph).setRequired(true).setMaxLength(500))));
            return true;
        }
        if (action === "approve_rank" && interaction.isStringSelectMenu()) {
            requireOwner(interaction);
            if (!interaction.guild)
                throw new Error("This decision must be made in the server.");
            const rank = interaction.values[0];
            const attempt = store.get(parts[2]);
            if (!attempt || attempt.status !== "pending")
                throw new Error("This promotion review is stale or was already decided.");
            await interaction.update(approvalConfirmation(attempt, rank));
            return true;
        }
        if (action === "approve_confirm" && interaction.isButton()) {
            requireOwner(interaction);
            if (!interaction.guild)
                throw new Error("This decision must be made in the server.");
            const rank = parts[3];
            if (!promotions_1.PROMOTION_RANKS.filter(value => value !== "Owner").includes(rank))
                throw new Error("Choose a valid promotion rank.");
            if (pendingApprovalLocks.has(parts[2]))
                throw new Error("This promotion is already being processed.");
            pendingApprovalLocks.add(parts[2]);
            try {
                await verifyRoleHierarchy(interaction.guild, rank);
                await applyPromotionRank(interaction.guild, parts[2], rank);
                const decided = store.decide(parts[2], interaction.user.id, true, rank, `Approved as ${rank}.`);
                await notifyPromotionDecision(interaction.guild, decided);
                await interaction.update({ embeds: [promotionDecisionEmbed(decided)], components: [] });
            }
            finally {
                pendingApprovalLocks.delete(parts[2]);
            }
            return true;
        }
        if (action === "cancel_confirm" && interaction.isButton()) {
            requireOwner(interaction);
            const attempt = store.get(parts[2]);
            if (!attempt || attempt.status !== "pending")
                throw new Error("This promotion review is stale.");
            await interaction.update(reviewPayload(attempt));
            return true;
        }
        if (action === "resend_decision" && interaction.isButton()) {
            requireOwner(interaction);
            if (!interaction.guild)
                throw new Error("This action must be used in the server.");
            const attempt = store.get(parts[2]);
            if (!attempt || !["approved", "denied"].includes(attempt.status))
                throw new Error("There is no decision to resend.");
            await notifyPromotionDecision(interaction.guild, attempt);
            await interaction.update(reviewPayload(store.get(attempt.id)));
            return true;
        }
        if (action === "resend_invite" && interaction.isButton()) {
            requireOwner(interaction);
            if (!interaction.guild)
                throw new Error("This action must be used in the server.");
            const attempt = store.get(parts[2]);
            if (!attempt || !(attempt.status === "active" || (attempt.goldenTicket && attempt.status === "pending"))
                || attempt.inviteDeliveryFailed !== true) {
                throw new Error("There is no failed candidate delivery to recover.");
            }
            const member = await interaction.guild.members.fetch(attempt.candidateId).catch(() => null);
            if (!member)
                throw new Error("The candidate has left the server.");
            const sent = await member.send(candidateInvite(attempt)).then(() => true).catch(() => false);
            store.markInviteDelivery(attempt.id, !sent);
            if (!sent)
                throw new Error("The candidate still has DMs closed. Ask them to enable server-member DMs.");
            (0, audit_1.appendAuditEvent)("promotion_test_invite_recovered", {
                attemptId: attempt.id, candidateId: attempt.candidateId, actorId: interaction.user.id
            });
            await interaction.update({ content: "Candidate test panel resent successfully.", embeds: [], components: [] });
            return true;
        }
        if (action === "deny_submit" && interaction.isModalSubmit()) {
            requireOwner(interaction);
            if (!interaction.guild)
                throw new Error("This decision must be made in the server.");
            const decided = store.decide(parts[2], interaction.user.id, false, null, interaction.fields.getTextInputValue("reason"));
            await notifyPromotionDecision(interaction.guild, decided);
            await interaction.reply({ embeds: [promotionDecisionEmbed(decided)], flags: discord_js_1.MessageFlags.Ephemeral });
            return true;
        }
    }
    catch (error) {
        const content = `⚠️ ${error instanceof Error ? error.message : "The promotion action failed."}`;
        const privatePayload = (0, panels_1.privateReplyPayload)({ content });
        if (interaction.replied || interaction.deferred) {
            await interaction.followUp({ ...privatePayload, flags: interaction.guild ? discord_js_1.MessageFlags.Ephemeral : undefined }).catch(() => undefined);
        }
        else if (interaction.isMessageComponent()) {
            await interaction.reply({ ...privatePayload, flags: interaction.guild ? discord_js_1.MessageFlags.Ephemeral : undefined }).catch(() => undefined);
        }
        else {
            await interaction.reply({ ...privatePayload, flags: discord_js_1.MessageFlags.Ephemeral }).catch(() => undefined);
        }
        return true;
    }
    return false;
}
async function applyPromotionRank(guild, attemptId, rank) {
    const attempt = getPromotionStore().get(attemptId);
    if (!attempt || attempt.status !== "pending")
        throw new Error("That promotion is not awaiting approval.");
    const candidate = await guild.members.fetch(attempt.candidateId).catch(() => null);
    if (!candidate)
        throw new Error("The candidate is no longer in the server. No promotion decision was recorded.");
    const targetRole = guild.roles.cache.find(role => role.name === rank);
    if (!targetRole)
        throw new Error(`The ${rank} role is unavailable.`);
    if (!candidate.roles.cache.has(targetRole.id)) {
        await candidate.roles.add(targetRole, `Promotion approved by ${config_1.BOT_OWNER_USER_ID}`);
    }
    for (const name of promotions_1.PROMOTION_RANKS.filter(name => name !== "Owner" && name !== rank)) {
        const role = guild.roles.cache.find(candidateRole => candidateRole.name === name);
        if (role && candidate.roles.cache.has(role.id))
            await candidate.roles.remove(role, "Replace previous FNT promotion rank.");
    }
}
function approvalConfirmation(attempt, rank) {
    return {
        embeds: [new discord_js_1.EmbedBuilder()
                .setColor(RANK_COLORS[rank])
                .setTitle("Confirm Promotion")
                .setDescription([
                `Candidate: <@${attempt.candidateId}>`,
                attempt.goldenTicket
                    ? "Entry: **🎟️ Golden Ticket bypass**"
                    : `Test result: **${attempt.score}/30** • Version ${attempt.versionId}`,
                `Assign rank: **${rank}**`,
                "",
                "Confirming will replace the candidate's other FNT promotion roles and send a private outcome DM."
            ].join("\n"))
                .setFooter({ text: `Attempt ${attempt.id} • Revalidated at confirmation` })],
        components: [new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.ButtonBuilder().setCustomId(`${exports.PROMOTION_PREFIX}approve_confirm:${attempt.id}:${rank}`)
                .setLabel(`Confirm ${rank}`).setStyle(discord_js_1.ButtonStyle.Success), new discord_js_1.ButtonBuilder().setCustomId(`${exports.PROMOTION_PREFIX}cancel_confirm:${attempt.id}`)
                .setLabel("Cancel").setStyle(discord_js_1.ButtonStyle.Secondary))],
        allowedMentions: { parse: [] }
    };
}
async function verifyRoleHierarchy(guild, rank) {
    const bot = guild.members.me || await guild.members.fetchMe();
    const role = guild.roles.cache.find(item => item.name === rank);
    if (!bot.permissions.has(discord_js_1.PermissionFlagsBits.ManageRoles))
        throw new Error("The bot lacks Manage Roles permission.");
    if (!role || role.comparePositionTo(bot.roles.highest) >= 0) {
        throw new Error(`The bot's highest role must be above ${rank} before promotion can continue.`);
    }
}
async function notifyPromotionDecision(guild, attempt) {
    const candidate = await guild.members.fetch(attempt.candidateId).catch(() => null);
    if (candidate) {
        const sent = await candidate.send({ embeds: [promotionDecisionEmbed(attempt)] }).then(() => true).catch(error => {
            console.warn(`[promotion] Could not DM candidate ${attempt.candidateId} their decision:`, error);
            return false;
        });
        getPromotionStore().markDecisionDelivery(attempt.id, !sent);
    }
    (0, audit_1.appendAuditEvent)(attempt.status === "approved" ? "promotion_approved" : "promotion_denied", {
        attemptId: attempt.id, guildId: guild.id, candidateId: attempt.candidateId,
        reviewerId: attempt.reviewedById, rank: attempt.rank, score: attempt.score,
        versionId: attempt.versionId, reason: attempt.reviewReason
    });
}
function promotionDecisionEmbed(attempt) {
    return new discord_js_1.EmbedBuilder()
        .setColor(attempt.status === "approved" ? 0x22c55e : 0xef4444)
        .setTitle(attempt.status === "approved" ? "FNT Promotion Approved" : "FNT Promotion Not Approved")
        .setDescription(attempt.status === "approved"
        ? attempt.goldenTicket
            ? `Congratulations. Your **Golden Ticket promotion** was approved at Owner discretion and your rank is now **${attempt.rank}**.`
            : `Congratulations. Your **${attempt.score}/30** result was approved and your rank is now **${attempt.rank}**.`
        : attempt.goldenTicket
            ? `Your **Golden Ticket** was reviewed but did not result in promotion.\nReason: ${attempt.reviewReason || "Owner review decision."}`
            : `Your **${attempt.score}/30** result did not result in promotion.\nReason: ${attempt.reviewReason || "Owner review decision."}`)
        .setFooter({ text: attempt.goldenTicket
            ? "Golden Ticket • Owner discretion • Decision logged"
            : `Test Version ${attempt.versionId} • Owner decision logged` })
        .setTimestamp();
}
