"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.blackjackValue = blackjackValue;
exports.createBlackjackRound = createBlackjackRound;
exports.drawBlackjackCard = drawBlackjackCard;
const node_crypto_1 = require("node:crypto");
function blackjackValue(hand) {
    let total = 0;
    let aces = 0;
    for (const card of hand) {
        const rank = card.slice(0, -1);
        if (rank === "A") {
            total += 11;
            aces++;
        }
        else
            total += ["J", "Q", "K"].includes(rank) ? 10 : Number(rank);
    }
    while (total > 21 && aces > 0) {
        total -= 10;
        aces--;
    }
    return total;
}
function createBlackjackRound(bet, walletBefore) {
    const deck = ["♠", "♥", "♦", "♣"].flatMap(suit => ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"].map(rank => `${rank}${suit}`));
    for (let i = deck.length - 1; i > 0; i--) {
        const j = (0, node_crypto_1.randomInt)(i + 1);
        [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    const draw = () => {
        const card = deck.pop();
        if (!card)
            throw new Error("Blackjack deck is empty.");
        return card;
    };
    return { id: (0, node_crypto_1.randomUUID)(), revision: 0, bet, walletBefore, deck, player: [draw(), draw()], dealer: [draw(), draw()] };
}
function drawBlackjackCard(round, hand) {
    const card = round.deck.pop();
    if (!card)
        throw new Error("Blackjack deck is empty.");
    hand.push(card);
}
