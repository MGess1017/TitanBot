"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.handleBannedWordsInteraction = handleBannedWordsInteraction;
exports.filterBannedMessage = filterBannedMessage;
const discord_js_1 = require("discord.js");
const node_path_1 = __importDefault(require("node:path"));
const bannedWords_1 = require("../../features/bannedWords");
const paths_1 = require("../core/paths");
const audit_1 = require("../core/audit");
const store = new bannedWords_1.BannedWordStore(node_path_1.default.resolve(paths_1.BOT_SRC_DIR, "..", "src", "data", "banned-words.json"));
const PREFIX = "bannedwords:";
function buildPanel(guildId, page = 0) {
    const words = store.list(guildId);
    const pageCount = Math.max(1, Math.ceil(words.length / 20));
    const currentPage = Math.max(0, Math.min(page, pageCount - 1));
    const pageWords = words.slice(currentPage * 20, (currentPage + 1) * 20);
    const mentions = { parse: [] };
    return {
        embeds: [new discord_js_1.EmbedBuilder().setColor(0x9b59b6).setTitle("Banned Words")
                .setDescription(`Messages containing a listed whole word or phrase are deleted. Server owners and administrators are exempt.\n\n**Entries (${words.length}/50) • Page ${currentPage + 1}/${pageCount}**\n${pageWords.length
                ? pageWords.map(word => `• ${word.replace(/[`\\]/g, "\\$&")}`).join("\n") : "No banned words configured."}`).toJSON()],
        components: [new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.ButtonBuilder().setCustomId(`${PREFIX}add`).setLabel("Add Word or Phrase").setStyle(discord_js_1.ButtonStyle.Primary), new discord_js_1.ButtonBuilder().setCustomId(`${PREFIX}remove`).setLabel("Remove Word or Phrase").setStyle(discord_js_1.ButtonStyle.Secondary), new discord_js_1.ButtonBuilder().setCustomId(`${PREFIX}page:${Math.max(0, currentPage - 1)}`).setLabel("Previous").setStyle(discord_js_1.ButtonStyle.Secondary).setDisabled(currentPage === 0), new discord_js_1.ButtonBuilder().setCustomId(`${PREFIX}page:${Math.min(pageCount - 1, currentPage + 1)}`).setLabel("Next").setStyle(discord_js_1.ButtonStyle.Secondary).setDisabled(currentPage === pageCount - 1)).toJSON()],
        allowedMentions: mentions
    };
}
async function handleBannedWordsInteraction(interaction) {
    if (!(interaction.isButton() || interaction.isModalSubmit()) || !interaction.customId.startsWith(PREFIX))
        return false;
    if (!interaction.guild || (interaction.user.id !== interaction.guild.ownerId && !interaction.memberPermissions?.has(discord_js_1.PermissionFlagsBits.Administrator))) {
        await interaction.reply({ content: "Only the server owner or an administrator can manage banned words.", flags: discord_js_1.MessageFlags.Ephemeral });
        return true;
    }
    try {
        const action = interaction.customId.slice(PREFIX.length);
        if (interaction.isButton() && action === "open") {
            await interaction.reply({ ...buildPanel(interaction.guild.id), flags: discord_js_1.MessageFlags.Ephemeral });
        }
        else if (interaction.isButton() && /^page:\d+$/.test(action)) {
            await interaction.update(buildPanel(interaction.guild.id, Number(action.slice(5))));
        }
        else if (interaction.isButton() && (action === "add" || action === "remove")) {
            const input = new discord_js_1.TextInputBuilder().setCustomId("word").setLabel("Word or phrase").setStyle(discord_js_1.TextInputStyle.Short)
                .setRequired(true).setMaxLength(64);
            await interaction.showModal(new discord_js_1.ModalBuilder().setCustomId(`${PREFIX}${action}_modal`)
                .setTitle(action === "add" ? "Add Banned Word" : "Remove Banned Word")
                .addComponents(new discord_js_1.ActionRowBuilder().addComponents(input)));
        }
        else if (interaction.isModalSubmit() && (action === "add_modal" || action === "remove_modal")) {
            const word = interaction.fields.getTextInputValue("word");
            if (action === "add_modal")
                store.add(interaction.guild.id, word);
            else
                store.remove(interaction.guild.id, word);
            (0, audit_1.appendAuditEvent)("banned_words_changed", { guildId: interaction.guild.id, actorId: interaction.user.id, action: action.slice(0, -6) });
            await interaction.reply({ content: "Banned-word list updated.", ...buildPanel(interaction.guild.id), flags: discord_js_1.MessageFlags.Ephemeral });
        }
        else {
            await interaction.reply({ content: "This control is invalid. Reopen the word filter.", flags: discord_js_1.MessageFlags.Ephemeral });
        }
    }
    catch (error) {
        console.error("[bannedWords] Could not update filter:", error);
        const detail = error instanceof Error ? error.message : "Unknown error.";
        await interaction.reply({ content: `Could not update the word filter: ${detail}`, flags: discord_js_1.MessageFlags.Ephemeral });
    }
    return true;
}
async function filterBannedMessage(message) {
    if (message.partial) {
        if (!message.guildId || !store.list(message.guildId).length)
            return false;
        try {
            message = await message.fetch();
        }
        catch (error) {
            console.error("[bannedWords] Could not fetch edited message:", error);
            return false;
        }
    }
    if (!message.guild || message.author.bot)
        return false;
    const words = store.list(message.guild.id);
    if (!words.length || !(0, bannedWords_1.containsBannedWord)(message.content, words) || message.author.id === message.guild.ownerId)
        return false;
    let member = message.member;
    if (!member) {
        try {
            member = await message.guild.members.fetch(message.author.id);
        }
        catch (error) {
            console.error("[bannedWords] Could not verify member permissions:", error);
            return false;
        }
    }
    if (member.permissions.has(discord_js_1.PermissionFlagsBits.Administrator))
        return false;
    try {
        await message.delete();
        (0, audit_1.appendAuditEvent)("banned_word_message_deleted", { guildId: message.guild.id, channelId: message.channelId, userId: message.author.id, messageId: message.id });
    }
    catch (error) {
        console.error(`[bannedWords] Failed to delete message ${message.id} in guild ${message.guild.id}:`, error);
    }
    return true;
}
