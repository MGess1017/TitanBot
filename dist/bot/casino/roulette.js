"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isRouletteChoice = isRouletteChoice;
exports.buildRouletteTable = buildRouletteTable;
exports.handleRouletteInteraction = handleRouletteInteraction;
const discord_js_1 = require("discord.js");
const rouletteTable_1 = require("../../features/rouletteTable");
const ops_1 = require("../core/ops");
const tableGames_1 = require("./tableGames");
const ui_1 = require("./ui");
const PREFIX = "roulette_table:";
const NUMBER_PREFIX = "roulette_number:";
const spinning = new Set();
function isRouletteChoice(value) {
    return ["red", "black", "green", "odd", "even", "0", "00"].includes(value)
        || (/^[1-9]\d?$/.test(value) && Number(value) <= 36);
}
function buildRouletteTable(userId, bet, choice) {
    if (!isRouletteChoice(choice) || !Number.isSafeInteger(bet) || bet < 1)
        throw new Error("Invalid roulette table settings.");
    const choices = ["red", "black", "green", "odd", "even"];
    const row = new discord_js_1.ActionRowBuilder().addComponents(...choices.map(value => new discord_js_1.ButtonBuilder().setCustomId(`${PREFIX}${userId}:${bet}:${choice}:${value}`).setLabel(value.toUpperCase())
        .setStyle(value === choice ? discord_js_1.ButtonStyle.Primary : discord_js_1.ButtonStyle.Secondary)));
    const controls = new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.ButtonBuilder().setCustomId(`${PREFIX}${userId}:${bet}:${choice}:number`).setLabel("Pick a Number").setStyle(discord_js_1.ButtonStyle.Secondary), new discord_js_1.ButtonBuilder().setCustomId(`${PREFIX}${userId}:${bet}:${choice}:spin`).setLabel("Spin").setStyle(discord_js_1.ButtonStyle.Success));
    return {
        embeds: [new discord_js_1.EmbedBuilder().setColor(0x9b59b6).setTitle("Roulette Table")
                .setDescription(`Stake: **${bet.toLocaleString()} FN Token$** • Bet: **${choice.toUpperCase()}**\nChoose a bet, then press Spin. American double-zero wheel.`)
                .setImage("attachment://roulette-table.png").toJSON()],
        components: [row.toJSON(), controls.toJSON()],
        files: [new discord_js_1.AttachmentBuilder((0, rouletteTable_1.renderRouletteTable)(null, choice), { name: "roulette-table.png" })]
    };
}
async function handleRouletteInteraction(interaction) {
    if (!(interaction.isButton() && interaction.customId.startsWith(PREFIX))
        && !(interaction.isModalSubmit() && interaction.customId.startsWith(NUMBER_PREFIX)))
        return false;
    const parts = interaction.customId.split(":");
    const ownerId = parts[1];
    const betText = parts[2];
    const bet = Number(betText);
    if (ownerId !== interaction.user.id || !/^\d+$/.test(betText || "") || !Number.isSafeInteger(bet) || bet < 1) {
        await interaction.reply({ content: "This roulette table is invalid or belongs to another player.", flags: discord_js_1.MessageFlags.Ephemeral });
        return true;
    }
    try {
        if (interaction.isModalSubmit() && parts.length === 3) {
            const choice = interaction.fields.getTextInputValue("number").trim();
            if (!isRouletteChoice(choice) || !/^\d+$/.test(choice))
                throw new Error("Choose 0, 00, or a number from 1 to 36.");
            await interaction.reply({ ...buildRouletteTable(ownerId, bet, choice), flags: discord_js_1.MessageFlags.Ephemeral });
            return true;
        }
        if (!interaction.isButton() || parts.length !== 5 || !isRouletteChoice(parts[3]))
            throw new Error("This roulette control is invalid.");
        const choice = parts[3];
        const action = parts[4];
        if (["red", "black", "green", "odd", "even"].includes(action)) {
            await interaction.update({ ...buildRouletteTable(ownerId, bet, action), attachments: [] });
            return true;
        }
        if (action === "number") {
            const input = new discord_js_1.TextInputBuilder().setCustomId("number").setLabel("Number: 0, 00, or 1-36")
                .setStyle(discord_js_1.TextInputStyle.Short).setRequired(true).setMaxLength(2);
            await interaction.showModal(new discord_js_1.ModalBuilder().setCustomId(`${NUMBER_PREFIX}${ownerId}:${bet}`)
                .setTitle("Pick Roulette Number").addComponents(new discord_js_1.ActionRowBuilder().addComponents(input)));
            return true;
        }
        if (action !== "spin")
            throw new Error("This roulette control is invalid.");
        const error = (0, ui_1.validateCasinoBet)(ownerId, bet);
        if (error)
            throw new Error(error);
        if (spinning.has(interaction.message.id))
            throw new Error("This table is already spinning.");
        const throttle = (0, ops_1.rejectIfRateLimitedForCasinoAction)(interaction.guildId, ownerId, "roulette");
        if (throttle)
            throw new Error("Action cooldown active. Wait a moment and try again.");
        spinning.add(interaction.message.id);
        setTimeout(() => spinning.delete(interaction.message.id), 5 * 60000).unref();
        await interaction.deferUpdate();
        const raw = (0, tableGames_1.playRoulette)(ownerId, bet, choice);
        let payload = null;
        try {
            payload = JSON.parse(raw);
        }
        catch { /* The game returned a validation message. */ }
        if (!payload?.embed || !payload.roulettePocket) {
            await interaction.editReply({ content: raw, embeds: [], components: [], attachments: [] });
            return true;
        }
        try {
            const image = new discord_js_1.AttachmentBuilder((0, rouletteTable_1.renderRouletteTable)(payload.roulettePocket, choice), { name: "roulette-result.png" });
            payload.embed.image = { url: "attachment://roulette-result.png" };
            await interaction.editReply({ embeds: [payload.embed], components: payload.components || [], files: [image], attachments: [] });
        }
        catch (error) {
            console.error("[roulette] Result image or reply failed:", error);
            delete payload.embed.image;
            await interaction.editReply({ content: "The result image could not be displayed; the recorded result is shown below.",
                embeds: [payload.embed], components: payload.components || [], attachments: [] });
        }
    }
    catch (error) {
        console.error("[roulette] Table action failed:", error);
        const content = error instanceof Error ? error.message : "Could not use this roulette table.";
        if (interaction.deferred || interaction.replied)
            await interaction.editReply({ content });
        else
            await interaction.reply({ content, flags: discord_js_1.MessageFlags.Ephemeral });
    }
    return true;
}
