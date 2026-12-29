import {
    ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, MessageFlags, ModalBuilder,
    PermissionFlagsBits, TextInputBuilder, TextInputStyle, type APIAllowedMentions, type Interaction, type Message, type PartialMessage
} from "discord.js";
import path from "node:path";
import { BannedWordStore, containsBannedWord } from "../../features/bannedWords";
import { BOT_SRC_DIR } from "../core/paths";
import { appendAuditEvent } from "../core/audit";

const store = new BannedWordStore(path.resolve(BOT_SRC_DIR, "..", "src", "data", "banned-words.json"));
const PREFIX = "bannedwords:";

function buildPanel(guildId: string, page = 0) {
    const words = store.list(guildId);
    const pageCount = Math.max(1, Math.ceil(words.length / 20));
    const currentPage = Math.max(0, Math.min(page, pageCount - 1));
    const pageWords = words.slice(currentPage * 20, (currentPage + 1) * 20);
    const mentions: APIAllowedMentions = { parse: [] };
    return {
        embeds: [new EmbedBuilder().setColor(0x9b59b6).setTitle("Banned Words")
            .setDescription(`Messages containing a listed whole word or phrase are deleted. Server owners and administrators are exempt.\n\n**Entries (${words.length}/50) • Page ${currentPage + 1}/${pageCount}**\n${pageWords.length
                ? pageWords.map(word => `• ${word.replace(/[`\\]/g, "\\$&")}`).join("\n") : "No banned words configured."}`).toJSON()],
        components: [new ActionRowBuilder<ButtonBuilder>().addComponents(
            new ButtonBuilder().setCustomId(`${PREFIX}add`).setLabel("Add Word or Phrase").setStyle(ButtonStyle.Primary),
            new ButtonBuilder().setCustomId(`${PREFIX}remove`).setLabel("Remove Word or Phrase").setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId(`${PREFIX}page:${Math.max(0, currentPage - 1)}`).setLabel("Previous").setStyle(ButtonStyle.Secondary).setDisabled(currentPage === 0),
            new ButtonBuilder().setCustomId(`${PREFIX}page:${Math.min(pageCount - 1, currentPage + 1)}`).setLabel("Next").setStyle(ButtonStyle.Secondary).setDisabled(currentPage === pageCount - 1)
        ).toJSON()],
        allowedMentions: mentions
    };
}

export async function handleBannedWordsInteraction(interaction: Interaction): Promise<boolean> {
    if (!(interaction.isButton() || interaction.isModalSubmit()) || !interaction.customId.startsWith(PREFIX)) return false;
    if (!interaction.guild || (interaction.user.id !== interaction.guild.ownerId && !interaction.memberPermissions?.has(PermissionFlagsBits.Administrator))) {
        await interaction.reply({ content: "Only the server owner or an administrator can manage banned words.", flags: MessageFlags.Ephemeral });
        return true;
    }
    try {
        const action = interaction.customId.slice(PREFIX.length);
        if (interaction.isButton() && action === "open") {
            await interaction.reply({ ...buildPanel(interaction.guild.id), flags: MessageFlags.Ephemeral });
        } else if (interaction.isButton() && /^page:\d+$/.test(action)) {
            await interaction.update(buildPanel(interaction.guild.id, Number(action.slice(5))));
        } else if (interaction.isButton() && (action === "add" || action === "remove")) {
            const input = new TextInputBuilder().setCustomId("word").setLabel("Word or phrase").setStyle(TextInputStyle.Short)
                .setRequired(true).setMaxLength(64);
            await interaction.showModal(new ModalBuilder().setCustomId(`${PREFIX}${action}_modal`)
                .setTitle(action === "add" ? "Add Banned Word" : "Remove Banned Word")
                .addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(input)));
        } else if (interaction.isModalSubmit() && (action === "add_modal" || action === "remove_modal")) {
            const word = interaction.fields.getTextInputValue("word");
            if (action === "add_modal") store.add(interaction.guild.id, word);
            else store.remove(interaction.guild.id, word);
            appendAuditEvent("banned_words_changed", { guildId: interaction.guild.id, actorId: interaction.user.id, action: action.slice(0, -6) });
            await interaction.reply({ content: "Banned-word list updated.", ...buildPanel(interaction.guild.id), flags: MessageFlags.Ephemeral });
        } else {
            await interaction.reply({ content: "This control is invalid. Reopen the word filter.", flags: MessageFlags.Ephemeral });
        }
    } catch (error) {
        console.error("[bannedWords] Could not update filter:", error);
        const detail = error instanceof Error ? error.message : "Unknown error.";
        await interaction.reply({ content: `Could not update the word filter: ${detail}`, flags: MessageFlags.Ephemeral });
    }
    return true;
}

export async function filterBannedMessage(message: Message | PartialMessage): Promise<boolean> {
    if (message.partial) {
        if (!message.guildId || !store.list(message.guildId).length) return false;
        try { message = await message.fetch(); }
        catch (error) {
            console.error("[bannedWords] Could not fetch edited message:", error);
            return false;
        }
    }
    if (!message.guild || message.author.bot) return false;
    const words = store.list(message.guild.id);
    if (!words.length || !containsBannedWord(message.content, words) || message.author.id === message.guild.ownerId) return false;
    let member = message.member;
    if (!member) {
        try { member = await message.guild.members.fetch(message.author.id); }
        catch (error) {
            console.error("[bannedWords] Could not verify member permissions:", error);
            return false;
        }
    }
    if (member.permissions.has(PermissionFlagsBits.Administrator)) return false;
    try {
        await message.delete();
        appendAuditEvent("banned_word_message_deleted", { guildId: message.guild.id, channelId: message.channelId, userId: message.author.id, messageId: message.id });
    } catch (error) {
        console.error(`[bannedWords] Failed to delete message ${message.id} in guild ${message.guild.id}:`, error);
    }
    return true;
}
