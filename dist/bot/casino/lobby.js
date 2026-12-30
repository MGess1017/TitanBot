"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.validateLobbyOptions = validateLobbyOptions;
exports.handleCasinoLobbyInteraction = handleCasinoLobbyInteraction;
const discord_js_1 = require("discord.js");
const blackjack_1 = require("./blackjack");
const quickGames_1 = require("./quickGames");
const ui_1 = require("./ui");
const ids_1 = require("../ui/ids");
const ops_1 = require("../core/ops");
const roulette_1 = require("./roulette");
const embeds_1 = require("../ui/embeds");
const LABELS = {
    dice: "1-6, high, low, odd, or even",
    roulette: "red, black, green, odd, even, 0-36, 00",
    blackjack: "interactive, safe, or aggressive",
    crash: "Target multiplier (1.05-10)",
    magicslots: "",
    coinflip: "heads or tails",
    baccarat: "player, banker, or tie",
    hilo: "higher or lower",
    keno: "2-10 numbers from 1-40, comma-separated"
};
function isGame(value) {
    return ids_1.CASINO_GAME_ORDER.some(game => game === value);
}
function validateLobbyOptions(game, betText, input) {
    if (!/^\d+$/.test(betText.trim()))
        throw new Error("Enter a whole-number wager.");
    const bet = Number(betText);
    if (!Number.isSafeInteger(bet) || bet < 1)
        throw new Error("Enter a valid whole-number wager.");
    let arg = input.trim().toLowerCase();
    if (game === "blackjack" && !["interactive", "safe", "aggressive"].includes(arg))
        throw new Error("Choose interactive, safe, or aggressive.");
    if (game === "roulette" && !(0, roulette_1.isRouletteChoice)(arg))
        throw new Error("Choose red, black, green, odd, even, 0, 00, or a number from 1-36.");
    if (game === "crash" && (!/^\d+(\.\d+)?$/.test(arg) || Number(arg) < 1.05 || Number(arg) > 10))
        throw new Error("Enter a crash target from 1.05 to 10.");
    if (game === "keno") {
        const parts = arg.split(/[,\s]+/).filter(Boolean);
        const values = parts.map(Number);
        if (parts.some(part => !/^\d+$/.test(part)) || values.length < 2 || values.length > 10
            || values.some(value => value < 1 || value > 40) || new Set(values).size !== values.length) {
            throw new Error("Choose 2-10 different numbers from 1 to 40.");
        }
        arg = values.join(",");
    }
    return { bet, arg };
}
async function handleCasinoLobbyInteraction(interaction) {
    if (!(interaction.isButton() || interaction.isModalSubmit())
        || !(interaction.customId.startsWith("casino_config:") || interaction.customId.startsWith("casino_config_modal:")))
        return false;
    const [prefix, ownerId, game, betText, ...extra] = interaction.customId.split(":");
    const ownerError = (0, embeds_1.interactionOwnerMessage)(ownerId, interaction.user.id, "casino control");
    if (ownerError || !game || !isGame(game) || extra.length
        || (prefix === "casino_config" && !/^\d+$/.test(betText || ""))) {
        await interaction.reply({ content: ownerError || "This casino control is invalid.", flags: discord_js_1.MessageFlags.Ephemeral });
        return true;
    }
    try {
        if (interaction.isButton() && prefix === "casino_config") {
            const bet = new discord_js_1.TextInputBuilder().setCustomId("bet").setLabel("Wager (FN Token$)").setStyle(discord_js_1.TextInputStyle.Short)
                .setRequired(true).setValue(betText).setMaxLength(16);
            const modal = new discord_js_1.ModalBuilder().setCustomId(`casino_config_modal:${ownerId}:${game}`).setTitle(`Play ${game === "magicslots" ? "Magic Slots" : game}`);
            modal.addComponents(new discord_js_1.ActionRowBuilder().addComponents(bet));
            if (game !== "magicslots") {
                const choice = new discord_js_1.TextInputBuilder().setCustomId("choice").setLabel(LABELS[game]).setStyle(discord_js_1.TextInputStyle.Short)
                    .setRequired(true).setMaxLength(50).setValue(game === "blackjack" ? "interactive" : (0, ui_1.defaultCasinoArgForGame)(game));
                modal.addComponents(new discord_js_1.ActionRowBuilder().addComponents(choice));
            }
            await interaction.showModal(modal);
        }
        else if (interaction.isModalSubmit() && prefix === "casino_config_modal" && betText === undefined) {
            const options = validateLobbyOptions(game, interaction.fields.getTextInputValue("bet"), game === "magicslots" ? "" : interaction.fields.getTextInputValue("choice"));
            if (game === "roulette") {
                await interaction.reply({ ...(0, roulette_1.buildRouletteTable)(ownerId, options.bet, options.arg), flags: discord_js_1.MessageFlags.Ephemeral });
                return true;
            }
            const throttle = (0, ops_1.rejectIfRateLimitedForCasinoAction)(interaction.guildId, ownerId, game);
            if (throttle)
                throw new Error("Action cooldown active. Wait a moment and try again.");
            await interaction.deferReply({ flags: discord_js_1.MessageFlags.Ephemeral });
            const raw = game === "blackjack" && options.arg === "interactive"
                ? (0, blackjack_1.startInteractiveBlackjack)(ownerId, options.bet)
                : (await (0, quickGames_1.runCasinoQuickAction)({ userId: ownerId, action: "launch", gameKey: game, bet: options.bet, arg: options.arg })).payload;
            let payload = null;
            try {
                payload = JSON.parse(raw);
            }
            catch { /* Plain-text game validation error. */ }
            if (payload?.embed) {
                await interaction.editReply({ embeds: [payload.embed], components: payload.components || [] });
            }
            else {
                await interaction.editReply({ content: raw });
            }
        }
        else
            throw new Error("This casino control is invalid. Reopen the lobby.");
    }
    catch (error) {
        console.error("[casino] Lobby interaction failed:", error);
        const content = error instanceof Error ? error.message : "Could not open this game.";
        if (interaction.deferred || interaction.replied)
            await interaction.editReply({ content });
        else
            await interaction.reply({ content, flags: discord_js_1.MessageFlags.Ephemeral });
    }
    return true;
}
