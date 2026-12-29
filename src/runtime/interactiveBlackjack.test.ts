import assert from "node:assert/strict";
import type { Interaction } from "discord.js";
import { blackjackValue, createBlackjackRound } from "../game/blackjack";
import { handleBlackjackInteraction, startInteractiveBlackjack } from "../bot/casino/blackjack";
import { ensureUser, points } from "../utils";

async function main(): Promise<void> {
    assert.equal(blackjackValue(["A♠", "A♥", "9♦"]), 21);
    assert.equal(blackjackValue(["A♠", "K♥", "9♦"]), 20);
    const round = createBlackjackRound(10, 100);
    assert.equal(new Set([...round.deck, ...round.player, ...round.dealer]).size, 52);

    const id = "123456789012345678";
    const previous = points[id];
    const previousNoSave = process.env.RUNTIME_TEST_NO_POINTS_SAVE;
    process.env.RUNTIME_TEST_NO_POINTS_SAVE = "1";
    delete points[id];
    try {
        const user = ensureUser(id);
        user.fnTokens = 100;
        const start = JSON.parse(startInteractiveBlackjack(id, 10));
        assert.ok(start.embed);
        assert.ok(user.fnTokens >= 90);
        if (user.blackjackRound) {
            assert.equal(user.fnTokens, 90);
            assert.equal(JSON.parse(startInteractiveBlackjack(id, 50)).embed.title, "Blackjack | Your Turn");
            assert.equal(user.fnTokens, 90, "resuming never charges another stake");
        }

        user.fnTokens = 90;
        user.blackjackRound = {
            id: "round", revision: 0, bet: 10, walletBefore: 100,
            player: ["10♠", "9♥"], dealer: ["10♣", "6♦"], deck: ["2♣"]
        };
        let updated = false;
        let reply = "";
        const interaction = {
            isButton: () => true,
            customId: `blackjack:turn:${id}:round:0:stand`,
            user: { id },
            update: async () => { updated = true; },
            reply: async (value: { content: string }) => { reply = value.content; }
        } as unknown as Interaction;
        assert.equal(await handleBlackjackInteraction(interaction), true);
        assert.equal(updated, true);
        assert.equal(user.fnTokens, 110);
        assert.equal(user.blackjackRound, null);
        const played = user.gameStats.blackjack.played;
        assert.equal(await handleBlackjackInteraction(interaction), true);
        assert.match(reply, /already changed or ended/);
        assert.equal(user.fnTokens, 110, "stale buttons cannot settle twice");
        assert.equal(user.gameStats.blackjack.played, played);
    } finally {
        if (previous) points[id] = previous;
        else delete points[id];
        if (previousNoSave === undefined) delete process.env.RUNTIME_TEST_NO_POINTS_SAVE;
        else process.env.RUNTIME_TEST_NO_POINTS_SAVE = previousNoSave;
    }
    console.log("interactive blackjack tests passed");
}

void main();
