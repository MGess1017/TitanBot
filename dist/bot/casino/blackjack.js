"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.startInteractiveBlackjack = startInteractiveBlackjack;
exports.handleBlackjackInteraction = handleBlackjackInteraction;
const discord_js_1 = require("discord.js");
const blackjack_1 = require("../../game/blackjack");
const utils_1 = require("../../utils");
const ui_1 = require("./ui");
const PREFIX = "blackjack:turn:";
function renderRound(userId, round) {
    const buttons = new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.ButtonBuilder().setCustomId(`${PREFIX}${userId}:${round.id}:${round.revision}:hit`).setLabel("Hit").setStyle(discord_js_1.ButtonStyle.Primary), new discord_js_1.ButtonBuilder().setCustomId(`${PREFIX}${userId}:${round.id}:${round.revision}:stand`).setLabel("Stand").setStyle(discord_js_1.ButtonStyle.Secondary));
    return JSON.stringify({
        embed: new discord_js_1.EmbedBuilder().setColor(0x9b59b6).setTitle("Blackjack | Your Turn")
            .setDescription("Hit or stand. The dealer stands on 17. Wins pay 2x; a natural blackjack pays 2.5x; ties return your stake.")
            .addFields({ name: "Your Hand", value: `${round.player.join("  ")}  •  **${(0, blackjack_1.blackjackValue)(round.player)}**`, inline: true }, { name: "Dealer", value: `${round.dealer[0]}  🂠`, inline: true }, { name: "Stake Held", value: `${round.bet.toLocaleString()} FN Token$`, inline: false }).setFooter({ text: "Resume an unfinished hand with /casino blackjack style:interactive." }).toJSON(),
        components: [buttons.toJSON()]
    });
}
function settle(userId, user, round) {
    const playerValue = (0, blackjack_1.blackjackValue)(round.player);
    if (playerValue <= 21) {
        while ((0, blackjack_1.blackjackValue)(round.dealer) < 17)
            (0, blackjack_1.drawBlackjackCard)(round, round.dealer);
    }
    const dealerValue = (0, blackjack_1.blackjackValue)(round.dealer);
    const natural = round.player.length === 2 && playerValue === 21;
    const dealerNatural = round.dealer.length === 2 && dealerValue === 21;
    const outcome = playerValue > 21 ? "loss" : natural && !dealerNatural ? "win"
        : dealerNatural && !natural ? "loss"
            : playerValue === dealerValue ? "push" : dealerValue > 21 || playerValue > dealerValue ? "win" : "loss";
    const payout = outcome === "push" ? round.bet : outcome === "win"
        ? Math.floor(round.bet * (natural && !dealerNatural ? 2.5 : 2)) : 0;
    user.fnTokens += payout;
    user.blackjackRound = null;
    (0, utils_1.recordGameResult)(userId, "blackjack", outcome, round.bet, payout, round.id);
    return JSON.stringify({
        embed: new discord_js_1.EmbedBuilder().setColor(outcome === "win" ? 0x00aa55 : outcome === "push" ? 0xe6b800 : 0xcc3344)
            .setTitle(`Blackjack | ${outcome.toUpperCase()}`)
            .addFields({ name: "Your Hand", value: `${round.player.join("  ")}  •  **${playerValue}**`, inline: true }, { name: "Dealer", value: `${round.dealer.join("  ")}  •  **${dealerValue}**`, inline: true }, { name: "Result", value: `Stake: ${round.bet.toLocaleString()} • Payout: ${payout.toLocaleString()}\nWallet: ${user.fnTokens.toLocaleString()} FN Token$`, inline: false }).toJSON(),
        components: []
    });
}
function startInteractiveBlackjack(userId, bet) {
    const existing = (0, utils_1.ensureUser)(userId).blackjackRound;
    if (existing)
        return renderRound(userId, existing);
    if (!Number.isSafeInteger(bet))
        return "Enter a whole-number wager.";
    const error = (0, ui_1.validateCasinoBet)(userId, bet);
    if (error)
        return error;
    return (0, utils_1.withCasinoTransaction)(userId, user => {
        if (user.blackjackRound)
            return renderRound(userId, user.blackjackRound);
        if (user.fnTokens < bet)
            throw new Error("Your wallet no longer covers the wager.");
        if (!Number.isSafeInteger(user.fnTokens - bet + Math.floor(bet * 2.5))) {
            throw new Error("This wager would exceed the supported wallet balance.");
        }
        const round = (0, blackjack_1.createBlackjackRound)(bet, (0, utils_1.getTokens)(userId));
        user.fnTokens -= bet;
        user.blackjackRound = round;
        if ((0, blackjack_1.blackjackValue)(round.player) === 21 || (0, blackjack_1.blackjackValue)(round.dealer) === 21)
            return settle(userId, user, round);
        return renderRound(userId, round);
    });
}
async function handleBlackjackInteraction(interaction) {
    if (!interaction.isButton() || !interaction.customId.startsWith(PREFIX))
        return false;
    const [ownerId, id, revisionText, action, ...extra] = interaction.customId.slice(PREFIX.length).split(":");
    if (ownerId !== interaction.user.id || extra.length || !/^\d+$/.test(revisionText || "") || !["hit", "stand"].includes(action)) {
        await interaction.reply({ content: "This blackjack control is invalid or belongs to another player.", flags: discord_js_1.MessageFlags.Ephemeral });
        return true;
    }
    try {
        const payload = (0, utils_1.withCasinoTransaction)(ownerId, user => {
            const round = user.blackjackRound;
            if (!round || round.id !== id || round.revision !== Number(revisionText))
                throw new Error("This hand has already changed or ended. Reopen blackjack to resume.");
            round.revision++;
            if (action === "hit") {
                (0, blackjack_1.drawBlackjackCard)(round, round.player);
                if ((0, blackjack_1.blackjackValue)(round.player) < 21)
                    return renderRound(ownerId, round);
            }
            return settle(ownerId, user, round);
        });
        const parsed = JSON.parse(payload);
        await interaction.update({ embeds: [parsed.embed], components: parsed.components });
    }
    catch (error) {
        console.error("[blackjack] Could not process action:", error);
        await interaction.reply({ content: error instanceof Error ? error.message : "Could not process this hand.", flags: discord_js_1.MessageFlags.Ephemeral });
    }
    return true;
}
