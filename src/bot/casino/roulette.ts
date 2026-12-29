import {
    ActionRowBuilder, AttachmentBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, MessageFlags, ModalBuilder,
    TextInputBuilder, TextInputStyle, type APIActionRowComponent, type APIComponentInMessageActionRow, type APIEmbed, type Interaction
} from "discord.js";
import { renderRouletteTable } from "../../features/rouletteTable";
import { rejectIfRateLimitedForCasinoAction } from "../core/ops";
import { playRoulette } from "./tableGames";
import { validateCasinoBet } from "./ui";

const PREFIX = "roulette_table:";
const NUMBER_PREFIX = "roulette_number:";
const spinning = new Set<string>();

export function isRouletteChoice(value: string): boolean {
    return ["red", "black", "green", "odd", "even", "0", "00"].includes(value)
        || (/^[1-9]\d?$/.test(value) && Number(value) <= 36);
}

export function buildRouletteTable(userId: string, bet: number, choice: string) {
    if (!isRouletteChoice(choice) || !Number.isSafeInteger(bet) || bet < 1) throw new Error("Invalid roulette table settings.");
    const choices = ["red", "black", "green", "odd", "even"];
    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(...choices.map(value =>
        new ButtonBuilder().setCustomId(`${PREFIX}${userId}:${bet}:${choice}:${value}`).setLabel(value.toUpperCase())
            .setStyle(value === choice ? ButtonStyle.Primary : ButtonStyle.Secondary)));
    const controls = new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder().setCustomId(`${PREFIX}${userId}:${bet}:${choice}:number`).setLabel("Pick a Number").setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId(`${PREFIX}${userId}:${bet}:${choice}:spin`).setLabel("Spin").setStyle(ButtonStyle.Success)
    );
    return {
        embeds: [new EmbedBuilder().setColor(0x9b59b6).setTitle("Roulette Table")
            .setDescription(`Stake: **${bet.toLocaleString()} FN Token$** • Bet: **${choice.toUpperCase()}**\nChoose a bet, then press Spin. American double-zero wheel.`)
            .setImage("attachment://roulette-table.png").toJSON()],
        components: [row.toJSON(), controls.toJSON()],
        files: [new AttachmentBuilder(renderRouletteTable(null, choice), { name: "roulette-table.png" })]
    };
}

export async function handleRouletteInteraction(interaction: Interaction): Promise<boolean> {
    if (!(interaction.isButton() && interaction.customId.startsWith(PREFIX))
        && !(interaction.isModalSubmit() && interaction.customId.startsWith(NUMBER_PREFIX))) return false;
    const parts = interaction.customId.split(":");
    const ownerId = parts[1];
    const betText = parts[2];
    const bet = Number(betText);
    if (ownerId !== interaction.user.id || !/^\d+$/.test(betText || "") || !Number.isSafeInteger(bet) || bet < 1) {
        await interaction.reply({ content: "This roulette table is invalid or belongs to another player.", flags: MessageFlags.Ephemeral });
        return true;
    }
    try {
        if (interaction.isModalSubmit() && parts.length === 3) {
            const choice = interaction.fields.getTextInputValue("number").trim();
            if (!isRouletteChoice(choice) || !/^\d+$/.test(choice)) throw new Error("Choose 0, 00, or a number from 1 to 36.");
            await interaction.reply({ ...buildRouletteTable(ownerId, bet, choice), flags: MessageFlags.Ephemeral });
            return true;
        }
        if (!interaction.isButton() || parts.length !== 5 || !isRouletteChoice(parts[3])) throw new Error("This roulette control is invalid.");
        const choice = parts[3];
        const action = parts[4];
        if (["red", "black", "green", "odd", "even"].includes(action)) {
            await interaction.update({ ...buildRouletteTable(ownerId, bet, action), attachments: [] });
            return true;
        }
        if (action === "number") {
            const input = new TextInputBuilder().setCustomId("number").setLabel("Number: 0, 00, or 1-36")
                .setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(2);
            await interaction.showModal(new ModalBuilder().setCustomId(`${NUMBER_PREFIX}${ownerId}:${bet}`)
                .setTitle("Pick Roulette Number").addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(input)));
            return true;
        }
        if (action !== "spin") throw new Error("This roulette control is invalid.");
        const error = validateCasinoBet(ownerId, bet);
        if (error) throw new Error(error);
        if (spinning.has(interaction.message.id)) throw new Error("This table is already spinning.");
        const throttle = rejectIfRateLimitedForCasinoAction(interaction.guildId, ownerId, "roulette");
        if (throttle) throw new Error("Action cooldown active. Wait a moment and try again.");
        spinning.add(interaction.message.id);
        setTimeout(() => spinning.delete(interaction.message.id), 5 * 60_000).unref();
        await interaction.deferUpdate();
        const raw = playRoulette(ownerId, bet, choice);
        let payload: { embed?: APIEmbed; components?: APIActionRowComponent<APIComponentInMessageActionRow>[]; roulettePocket?: string } | null = null;
        try { payload = JSON.parse(raw); } catch { /* The game returned a validation message. */ }
        if (!payload?.embed || !payload.roulettePocket) {
            await interaction.editReply({ content: raw, embeds: [], components: [], attachments: [] });
            return true;
        }
        try {
            const image = new AttachmentBuilder(renderRouletteTable(payload.roulettePocket, choice), { name: "roulette-result.png" });
            payload.embed.image = { url: "attachment://roulette-result.png" };
            await interaction.editReply({ embeds: [payload.embed], components: payload.components || [], files: [image], attachments: [] });
        } catch (error) {
            console.error("[roulette] Result image or reply failed:", error);
            delete payload.embed.image;
            await interaction.editReply({ content: "The result image could not be displayed; the recorded result is shown below.",
                embeds: [payload.embed], components: payload.components || [], attachments: [] });
        }
    } catch (error) {
        console.error("[roulette] Table action failed:", error);
        const content = error instanceof Error ? error.message : "Could not use this roulette table.";
        if (interaction.deferred || interaction.replied) await interaction.editReply({ content });
        else await interaction.reply({ content, flags: MessageFlags.Ephemeral });
    }
    return true;
}
