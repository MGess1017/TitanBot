"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.handleChatInputCommand = handleChatInputCommand;
// Interaction handler: slash command dispatch and reply rendering.
const discord_js_1 = require("discord.js");
const bossPortraits_1 = require("../../game/bossPortraits");
const metrics_1 = require("../core/metrics");
const ops_1 = require("../core/ops");
const audit_1 = require("../core/audit");
const guards_1 = require("../core/guards");
const ids_1 = require("../ui/ids");
const help_1 = require("../ui/help");
const embeds_1 = require("../ui/embeds");
const handlers_1 = require("../commands/handlers");
const keys_1 = require("../commands/keys");
const cards_1 = require("../profile/cards");
const utils_1 = require("../../utils");
const hubPreferences_1 = require("../../game/hubPreferences");
const playerProgression_1 = require("../../game/playerProgression");
const petCard_1 = require("../../features/petCard");
const pets_1 = require("../core/pets");
const rouletteTable_1 = require("../../features/rouletteTable");
/** Runs a slash command handler and renders its reply. */
async function handleChatInputCommand(interaction) {
    if (!interaction.isChatInputCommand())
        return;
    const commandKey = (0, keys_1.getCommandKey)(interaction);
    const handler = handlers_1.commandHandlers[commandKey];
    if (!handler) {
        const unknown = (0, embeds_1.embedFromText)("unknown", "Unknown command.", interaction.user);
        try {
            await interaction.reply({ embeds: [unknown] });
        }
        catch (error) {
            if (!(0, guards_1.isUnknownInteractionError)(error)) {
                console.error("Unknown command reply failed:", error);
            }
        }
        return;
    }
    const throttleError = (0, ops_1.rejectIfRateLimitedForInteraction)(interaction);
    if (throttleError) {
        await interaction.reply({ content: throttleError, flags: discord_js_1.MessageFlags.Ephemeral }).catch(() => undefined);
        return;
    }
    try {
        const startedAt = Date.now();
        await interaction.deferReply({
            flags: ids_1.PRIVATE_SLASH_COMMANDS.has(commandKey)
                || (["xp", "pmc", "profile"].includes(commandKey)
                    && (0, hubPreferences_1.normalizeHubPreferences)((0, utils_1.ensureUser)(interaction.user.id).preferences.hub).cardVisibility === "private")
                ? discord_js_1.MessageFlags.Ephemeral : undefined
        });
        const rawResult = await handler(interaction);
        const result = typeof rawResult === "string"
            ? rawResult
            : JSON.stringify(rawResult ?? "No response returned.");
        const elapsedMs = Date.now() - startedAt;
        (0, playerProgression_1.recordCommandProgress)((0, utils_1.ensureUser)(interaction.user.id).progression);
        (0, utils_1.savePoints)();
        (0, metrics_1.recordCommandOutcome)(commandKey, true, elapsedMs);
        (0, audit_1.appendAuditEvent)("slash_command", {
            command: commandKey,
            userId: interaction.user.id,
            guildId: interaction.guildId,
            channelId: interaction.channelId,
            durationMs: elapsedMs
        });
        let parsed = null;
        try {
            parsed = JSON.parse(result);
        }
        catch {
            parsed = null;
        }
        if (parsed?.mutationRevealPetId) {
            const pet = (0, pets_1.getPetStore)().get(parsed.mutationRevealPetId);
            if (!pet || pet.userId !== interaction.user.id)
                throw new Error("The mutation reveal is no longer available.");
            const rendered = await (0, petCard_1.renderPetMutationReveal)(pet);
            await interaction.editReply({
                embeds: parsed.embeds || (parsed.embed ? [parsed.embed] : []),
                components: Array.isArray(parsed.components) ? parsed.components : [],
                files: [new discord_js_1.AttachmentBuilder(rendered.buffer, { name: rendered.filename })],
                attachments: [],
                allowedMentions: { parse: [] }
            });
        }
        else if (parsed?.petCardId) {
            const pet = (0, pets_1.getPetStore)().get(parsed.petCardId);
            if (!pet)
                throw new Error("The selected pet no longer exists.");
            const rendered = await (0, petCard_1.renderPetCard)(pet);
            const petEmbeds = (parsed.embeds || (parsed.embed ? [parsed.embed] : [])).map((embed, index) => index === 0
                ? { ...embed, image: { url: `attachment://${rendered.filename}` } }
                : embed);
            await interaction.editReply({
                embeds: petEmbeds,
                components: Array.isArray(parsed.components) ? parsed.components : [],
                files: [new discord_js_1.AttachmentBuilder(rendered.buffer, { name: rendered.filename })],
                attachments: [],
                allowedMentions: { parse: [] }
            });
        }
        else if (parsed?.embed && (parsed.progressionCard === "xp" || parsed.progressionCard === "pmc")) {
            await interaction.editReply({
                embeds: [parsed.embed],
                components: parsed.components || [],
                files: [await (0, cards_1.progressionCardAttachment)(parsed.progressionCard, interaction.user, interaction.guild)],
                attachments: [],
                allowedMentions: { parse: [] }
            });
        }
        else if (parsed?.profilePayload || parsed?.staffPayload) {
            // Themed panels keep their own colors and controls instead of the generic outcome styling.
            await interaction.editReply({
                embeds: parsed.embeds || (parsed.embed ? [parsed.embed] : []),
                components: Array.isArray(parsed.components) ? parsed.components : [],
                allowedMentions: { parse: [] }
            });
        }
        else if (parsed?.embed && parsed.roulettePocket && parsed.rouletteChoice) {
            let image = null;
            try {
                image = new discord_js_1.AttachmentBuilder((0, rouletteTable_1.renderRouletteTable)(parsed.roulettePocket, parsed.rouletteChoice), { name: "roulette-result.png" });
                parsed.embed.image = { url: "attachment://roulette-result.png" };
            }
            catch (error) {
                console.error("[roulette] Could not render result image:", error);
            }
            await interaction.editReply({
                content: image ? "" : "The roulette image could not be displayed; the recorded result is shown below.",
                embeds: [parsed.embed], components: parsed.components || [], files: image ? [image] : [], allowedMentions: { parse: [] }
            });
        }
        else if (parsed?.embed) {
            try {
                const embed = (0, embeds_1.embedFromPayload)(commandKey, parsed.embed, interaction.user);
                if (parsed.withHelpNav) {
                    const page = ["general", "xp", "raids", "shop", "games", "bank", "moderation"].includes(parsed.helpPage || "")
                        ? parsed.helpPage
                        : "general";
                    await interaction.editReply({
                        embeds: [embed],
                        components: (0, help_1.helpDropdown)(page),
                        allowedMentions: { parse: ["roles"] }
                    });
                }
                else {
                    await interaction.editReply({
                        embeds: [embed],
                        components: Array.isArray(parsed.components) ? parsed.components : [],
                        files: (0, bossPortraits_1.getBossPortraitFiles)(parsed.bossPortraitName),
                        ...(commandKey === "raid" ? { attachments: [] } : {}),
                        allowedMentions: { parse: ["roles"] }
                    });
                }
            }
            catch (structuredError) {
                console.error("Structured command response failed:", structuredError);
                await interaction.editReply({
                    embeds: [(0, embeds_1.embedFromText)(commandKey, "The command completed, but its rich display could not be rendered. Please retry.", interaction.user)],
                    components: []
                }).catch(() => undefined);
            }
        }
        else {
            await interaction.editReply({ embeds: [(0, embeds_1.embedFromText)(commandKey, result, interaction.user)] });
        }
    }
    catch (error) {
        if ((0, guards_1.isUnknownInteractionError)(error)) {
            return;
        }
        console.error("Command execution failed:", error);
        const failureReason = (0, embeds_1.clampText)(error instanceof Error ? error.message : String(error), 220);
        (0, audit_1.appendAuditEvent)("slash_command_error", {
            command: commandKey,
            userId: interaction.user.id,
            guildId: interaction.guildId,
            channelId: interaction.channelId,
            reason: failureReason
        });
        (0, metrics_1.recordCommandOutcome)(commandKey, false, 0);
        try {
            const failText = `Command failed: ${failureReason}`;
            if (interaction.deferred || interaction.replied) {
                await interaction.editReply({ embeds: [(0, embeds_1.embedFromText)(commandKey, failText, interaction.user)] });
            }
            else {
                await interaction.reply({ embeds: [(0, embeds_1.embedFromText)(commandKey, failText, interaction.user)] });
            }
        }
        catch (responseError) {
            if (!(0, guards_1.isUnknownInteractionError)(responseError)) {
                console.error("Command failure response could not be sent:", responseError);
            }
            // Ignore secondary response errors (e.g. interaction expired)
        }
    }
}
