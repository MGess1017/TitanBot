import { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, MessageFlags, type Interaction } from "discord.js";
import { blackjackValue, createBlackjackRound, drawBlackjackCard, type BlackjackRound } from "../../game/blackjack";
import { ensureUser, getTokens, recordGameResult, withCasinoTransaction, type UserState } from "../../utils";
import { validateCasinoBet } from "./ui";

const PREFIX = "blackjack:turn:";

function renderRound(userId: string, round: BlackjackRound): string {
    const buttons = new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder().setCustomId(`${PREFIX}${userId}:${round.id}:${round.revision}:hit`).setLabel("Hit").setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId(`${PREFIX}${userId}:${round.id}:${round.revision}:stand`).setLabel("Stand").setStyle(ButtonStyle.Secondary)
    );
    return JSON.stringify({
        embed: new EmbedBuilder().setColor(0x9b59b6).setTitle("Blackjack | Your Turn")
            .setDescription("Hit or stand. The dealer stands on 17. Wins pay 2x; a natural blackjack pays 2.5x; ties return your stake.")
            .addFields(
                { name: "Your Hand", value: `${round.player.join("  ")}  •  **${blackjackValue(round.player)}**`, inline: true },
                { name: "Dealer", value: `${round.dealer[0]}  🂠`, inline: true },
                { name: "Stake Held", value: `${round.bet.toLocaleString()} FN Token$`, inline: false }
            ).setFooter({ text: "Resume an unfinished hand with /casino blackjack style:interactive." }).toJSON(),
        components: [buttons.toJSON()]
    });
}

function settle(userId: string, user: UserState, round: BlackjackRound): string {
    const playerValue = blackjackValue(round.player);
    if (playerValue <= 21) {
        while (blackjackValue(round.dealer) < 17) drawBlackjackCard(round, round.dealer);
    }
    const dealerValue = blackjackValue(round.dealer);
    const natural = round.player.length === 2 && playerValue === 21;
    const dealerNatural = round.dealer.length === 2 && dealerValue === 21;
    const outcome = playerValue > 21 ? "loss" : natural && !dealerNatural ? "win"
        : dealerNatural && !natural ? "loss"
            : playerValue === dealerValue ? "push" : dealerValue > 21 || playerValue > dealerValue ? "win" : "loss";
    const payout = outcome === "push" ? round.bet : outcome === "win"
        ? Math.floor(round.bet * (natural && !dealerNatural ? 2.5 : 2)) : 0;
    user.fnTokens += payout;
    user.blackjackRound = null;
    recordGameResult(userId, "blackjack", outcome, round.bet, payout, round.id);
    return JSON.stringify({
        embed: new EmbedBuilder().setColor(outcome === "win" ? 0x00aa55 : outcome === "push" ? 0xe6b800 : 0xcc3344)
            .setTitle(`Blackjack | ${outcome.toUpperCase()}`)
            .addFields(
                { name: "Your Hand", value: `${round.player.join("  ")}  •  **${playerValue}**`, inline: true },
                { name: "Dealer", value: `${round.dealer.join("  ")}  •  **${dealerValue}**`, inline: true },
                { name: "Result", value: `Stake: ${round.bet.toLocaleString()} • Payout: ${payout.toLocaleString()}\nWallet: ${user.fnTokens.toLocaleString()} FN Token$`, inline: false }
            ).toJSON(),
        components: []
    });
}

export function startInteractiveBlackjack(userId: string, bet: number): string {
    const existing = ensureUser(userId).blackjackRound;
    if (existing) return renderRound(userId, existing);
    if (!Number.isSafeInteger(bet)) return "Enter a whole-number wager.";
    const error = validateCasinoBet(userId, bet);
    if (error) return error;
    return withCasinoTransaction(userId, user => {
        if (user.blackjackRound) return renderRound(userId, user.blackjackRound);
        if (user.fnTokens < bet) throw new Error("Your wallet no longer covers the wager.");
        if (!Number.isSafeInteger(user.fnTokens - bet + Math.floor(bet * 2.5))) {
            throw new Error("This wager would exceed the supported wallet balance.");
        }
        const round = createBlackjackRound(bet, getTokens(userId));
        user.fnTokens -= bet;
        user.blackjackRound = round;
        if (blackjackValue(round.player) === 21 || blackjackValue(round.dealer) === 21) return settle(userId, user, round);
        return renderRound(userId, round);
    });
}

export async function handleBlackjackInteraction(interaction: Interaction): Promise<boolean> {
    if (!interaction.isButton() || !interaction.customId.startsWith(PREFIX)) return false;
    const [ownerId, id, revisionText, action, ...extra] = interaction.customId.slice(PREFIX.length).split(":");
    if (ownerId !== interaction.user.id || extra.length || !/^\d+$/.test(revisionText || "") || !["hit", "stand"].includes(action)) {
        await interaction.reply({ content: "This blackjack control is invalid or belongs to another player.", flags: MessageFlags.Ephemeral });
        return true;
    }
    try {
        const payload = withCasinoTransaction(ownerId, user => {
            const round = user.blackjackRound;
            if (!round || round.id !== id || round.revision !== Number(revisionText)) throw new Error("This hand has already changed or ended. Reopen blackjack to resume.");
            round.revision++;
            if (action === "hit") {
                drawBlackjackCard(round, round.player);
                if (blackjackValue(round.player) < 21) return renderRound(ownerId, round);
            }
            return settle(ownerId, user, round);
        });
        const parsed = JSON.parse(payload) as { embed: ReturnType<EmbedBuilder["toJSON"]>; components: ReturnType<ActionRowBuilder<ButtonBuilder>["toJSON"]>[] };
        await interaction.update({ embeds: [parsed.embed], components: parsed.components });
    } catch (error) {
        console.error("[blackjack] Could not process action:", error);
        await interaction.reply({ content: error instanceof Error ? error.message : "Could not process this hand.", flags: MessageFlags.Ephemeral });
    }
    return true;
}
