"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildCrashMeter = buildCrashMeter;
exports.playSlots = playSlots;
// Magic slots reels, paytable, and scoring.
const utils_1 = require("../../utils");
const casinoBalance_1 = require("../../game/casinoBalance");
const ui_1 = require("./ui");
const MAGIC_SLOT_REELS = casinoBalance_1.MAGIC_SLOT_CONFIG.reels;
const MAGIC_SLOT_ROWS = casinoBalance_1.MAGIC_SLOT_CONFIG.rows;
const MAGIC_SLOT_RETURN_SCALE = casinoBalance_1.MAGIC_SLOT_CONFIG.returnScale;
const MAGIC_SLOT_MAX_PAID_PATTERNS = casinoBalance_1.MAGIC_SLOT_CONFIG.maxPaidPatterns;
const MAGIC_SLOT_ULTRA_MAX_PAID_PATTERNS = casinoBalance_1.MAGIC_SLOT_CONFIG.ultraMaxPaidPatterns;
const MAGIC_SLOT_BONUS_ROW_JACKPOT_MULTIPLIER = casinoBalance_1.MAGIC_SLOT_CONFIG.bonusRowJackpotMultiplier;
const MAGIC_SLOT_ULTRA_BONUS_ROW_JACKPOT_MULTIPLIER = casinoBalance_1.MAGIC_SLOT_CONFIG.ultraBonusRowJackpotMultiplier;
const MAGIC_SLOT_ZIGZAG_PAYOUT_FACTOR = casinoBalance_1.MAGIC_SLOT_CONFIG.zigzagPayoutFactor;
const MAGIC_SLOT_PATTERNS = [
    { name: "Runic Row 1", kind: "straight", path: [0, 0, 0, 0, 0, 0] },
    { name: "Runic Row 2", kind: "straight", path: [1, 1, 1, 1, 1, 1] },
    { name: "Runic Row 3", kind: "straight", path: [2, 2, 2, 2, 2, 2] },
    { name: "Runic Row 4", kind: "straight", path: [3, 3, 3, 3, 3, 3] },
    { name: "Runic Row 5", kind: "straight", path: [4, 4, 4, 4, 4, 4] },
    { name: "Runic Row 6", kind: "straight", path: [5, 5, 5, 5, 5, 5] },
    { name: "Storm Weave 1", kind: "zigzag", path: [0, 1, 0, 1, 0, 1] },
    { name: "Storm Weave 2", kind: "zigzag", path: [1, 2, 1, 2, 1, 2] },
    { name: "Storm Weave 3", kind: "zigzag", path: [2, 3, 2, 3, 2, 3] },
    { name: "Storm Weave 4", kind: "zigzag", path: [3, 4, 3, 4, 3, 4] },
    { name: "Storm Weave 5", kind: "zigzag", path: [4, 5, 4, 5, 4, 5] },
    { name: "Arcane Crown", kind: "zigzag", path: [0, 1, 2, 1, 0, 1] }
];
function spinMagicSlotSymbol(reelIndex) {
    const table = casinoBalance_1.MAGIC_SLOT_REEL_TABLES[reelIndex] || casinoBalance_1.MAGIC_SLOT_REEL_TABLES[0];
    const total = table.reduce((sum, entry) => sum + entry.weight, 0);
    let roll = Math.random() * total;
    for (const entry of table) {
        roll -= entry.weight;
        if (roll <= 0)
            return entry.symbol;
    }
    return "POTION";
}
function getMagicSlotSymbolBoost(symbol) {
    if (symbol === "DRAGON")
        return 1.06;
    if (symbol === "CRYSTAL")
        return 1.04;
    if (symbol === "SPELLBOOK")
        return 1.02;
    if (symbol === "POTION")
        return 1.01;
    return 1;
}
function detectUltraBonusWinSpin(grid, preliminaryWins) {
    const totalBonusSymbols = grid.flat().filter(symbol => symbol === "BONUS").length;
    const bonusAssistedPremiumLine = preliminaryWins.some(win => win.streak >= 4 && win.bonusHits >= 1);
    return totalBonusSymbols >= 3 && bonusAssistedPremiumLine;
}
function getMagicSlotScatterMultiplier(totalBonusSymbols) {
    if (totalBonusSymbols >= 6)
        return 7.0;
    if (totalBonusSymbols === 5)
        return 2.4;
    if (totalBonusSymbols === 4)
        return 0.9;
    if (totalBonusSymbols === 3)
        return 0.35;
    return 0;
}
function scoreMagicPattern(symbols, kind) {
    const allBonus = symbols.every(symbol => symbol === "BONUS");
    if (allBonus) {
        return {
            hit: true,
            streak: MAGIC_SLOT_REELS,
            anchor: null,
            bonusHits: MAGIC_SLOT_REELS,
            multiplier: MAGIC_SLOT_BONUS_ROW_JACKPOT_MULTIPLIER,
            rule: "full-bonus jackpot row",
            jackpot: true
        };
    }
    let anchor = null;
    let streak = 0;
    let bonusHits = 0;
    for (const symbol of symbols) {
        if (symbol === "BONUS") {
            streak += 1;
            bonusHits += 1;
            continue;
        }
        if (!anchor) {
            anchor = symbol;
            streak += 1;
            continue;
        }
        if (symbol === anchor) {
            streak += 1;
            continue;
        }
        break;
    }
    if (!anchor || streak < 3) {
        return {
            hit: false,
            streak,
            anchor,
            bonusHits,
            multiplier: 0,
            rule: "no_match",
            jackpot: false
        };
    }
    const payoutKey = Math.min(6, Math.max(3, streak));
    let base = casinoBalance_1.MAGIC_SLOT_PAYTABLE[anchor][payoutKey];
    let rule = `${payoutKey}-${anchor.toLowerCase()} ${kind}`;
    if (kind === "zigzag") {
        base *= MAGIC_SLOT_ZIGZAG_PAYOUT_FACTOR;
    }
    const symbolBoost = getMagicSlotSymbolBoost(anchor);
    const bonusBoost = bonusHits > 0 ? 1 + (bonusHits * 0.06) : 1;
    return {
        hit: true,
        streak,
        anchor,
        bonusHits,
        multiplier: base * symbolBoost * bonusBoost,
        rule,
        jackpot: false
    };
}
function buildCrashMeter(target, crashPoint) {
    const max = 10;
    const width = 12;
    const targetPos = Math.max(0, Math.min(width - 1, Math.round((target / max) * (width - 1))));
    const crashPos = Math.max(0, Math.min(width - 1, Math.round((crashPoint / max) * (width - 1))));
    const cells = [];
    for (let i = 0; i < width; i++) {
        if (i === targetPos && i === crashPos)
            cells.push("🎯");
        else if (i === targetPos)
            cells.push("T");
        else if (i === crashPos)
            cells.push("X");
        else
            cells.push("-");
    }
    return `[${cells.join("")}]`;
}
function playSlots(userId, bet) {
    return (0, utils_1.withCasinoTransaction)(userId, () => settleSlots(userId, bet));
}
function settleSlots(userId, bet) {
    const totalBet = bet;
    const betError = (0, ui_1.validateCasinoBet)(userId, totalBet);
    if (betError)
        return betError;
    const walletBefore = (0, utils_1.getTokens)(userId);
    (0, utils_1.removeTokens)(userId, totalBet);
    const machineGrid = Array.from({ length: MAGIC_SLOT_ROWS }, () => Array.from({ length: MAGIC_SLOT_REELS }, (_, reelIndex) => spinMagicSlotSymbol(reelIndex)));
    const totalBonusSymbols = machineGrid.flat().filter(symbol => symbol === "BONUS").length;
    const activePatterns = MAGIC_SLOT_PATTERNS;
    const preliminaryWins = [];
    for (const pattern of activePatterns) {
        const lineSymbols = pattern.path.map((rowIndex, reelIndex) => machineGrid[rowIndex]?.[reelIndex] || "WAND");
        const scored = scoreMagicPattern(lineSymbols, pattern.kind);
        if (!scored.hit || scored.multiplier <= 0)
            continue;
        preliminaryWins.push({ streak: scored.streak, bonusHits: scored.bonusHits });
    }
    const ultraBonusMode = detectUltraBonusWinSpin(machineGrid, preliminaryWins);
    const lineWins = [];
    let jackpotRows = 0;
    for (const pattern of activePatterns) {
        const lineSymbols = pattern.path.map((rowIndex, reelIndex) => machineGrid[rowIndex]?.[reelIndex] || "WAND");
        const scored = scoreMagicPattern(lineSymbols, pattern.kind);
        if (!scored.hit || scored.multiplier <= 0)
            continue;
        let effectiveMultiplier = scored.multiplier;
        let effectiveRule = scored.rule;
        if (scored.jackpot && ultraBonusMode) {
            effectiveMultiplier = MAGIC_SLOT_ULTRA_BONUS_ROW_JACKPOT_MULTIPLIER;
            effectiveRule = "ultra bonus jackpot row";
            jackpotRows += 1;
        }
        else if (scored.jackpot) {
            jackpotRows += 1;
        }
        else if (ultraBonusMode) {
            if (scored.anchor === "DRAGON" && scored.streak >= 6 && scored.bonusHits >= 1) {
                effectiveMultiplier = pattern.kind === "straight" ? 320 : 250;
                effectiveRule = pattern.kind === "straight" ? "ultra dragon line" : "ultra dragon weave";
            }
            else if (scored.anchor === "CRYSTAL" && scored.streak >= 6 && scored.bonusHits >= 1) {
                effectiveMultiplier = pattern.kind === "straight" ? 110 : 82;
                effectiveRule = pattern.kind === "straight" ? "ultra prism line" : "ultra prism weave";
            }
        }
        lineWins.push({
            pattern: pattern.name,
            symbols: lineSymbols.join(" | "),
            multiplier: effectiveMultiplier,
            rule: effectiveRule,
            streak: scored.streak,
            bonusHits: scored.bonusHits
        });
    }
    const paidLineLimit = ultraBonusMode ? MAGIC_SLOT_ULTRA_MAX_PAID_PATTERNS : MAGIC_SLOT_MAX_PAID_PATTERNS;
    const paidWins = [...lineWins]
        .sort((a, b) => b.multiplier - a.multiplier)
        .slice(0, paidLineLimit);
    const baseMultiplier = paidWins.reduce((sum, win) => sum + win.multiplier, 0);
    const totalBonusHits = paidWins.reduce((sum, win) => sum + win.bonusHits, 0);
    const scatterMultiplier = getMagicSlotScatterMultiplier(totalBonusSymbols);
    const totalMultiplier = Math.max(0, baseMultiplier + scatterMultiplier);
    const scaledMultiplier = totalMultiplier * MAGIC_SLOT_RETURN_SCALE;
    const payout = totalMultiplier > 0 ? Math.max(1, Math.floor(totalBet * scaledMultiplier)) : 0;
    if (payout > 0)
        (0, utils_1.addTokens)(userId, payout);
    const outcome = payout > totalBet ? "win" : payout === totalBet ? "push" : "loss";
    (0, utils_1.recordGameResult)(userId, "magicslots", outcome, totalBet, payout);
    const boardRows = machineGrid.map((row, idx) => `R${idx + 1} ${row.map(symbol => `[${(0, ui_1.magicSlotSymbolEmoji)(symbol)}]`).join("")}`);
    const winningEmojiLines = paidWins.map(win => ({
        pattern: win.pattern,
        emojiLine: win.symbols.split(" | ").map(symbol => (0, ui_1.magicSlotSymbolEmoji)(symbol)).join(" "),
        multiplier: win.multiplier,
        rule: win.rule
    }));
    return (0, ui_1.formatMagicSlotsResult)({
        userId,
        outcome,
        bet: totalBet,
        payout,
        walletBefore,
        walletAfter: (0, utils_1.getTokens)(userId),
        luckyLabel: ultraBonusMode ? "Ultra Bonus Win Spin (3+ BONUS + bonus-assisted premium line)" : "Standard reel profile",
        boardRows,
        winningLines: winningEmojiLines,
        baseMultiplier,
        totalBonusHits,
        totalHits: lineWins.length,
        jackpotRows,
        scaledMultiplier,
        ultraBonusMode,
        totalBonusSymbols,
        scatterMultiplier
    });
}
