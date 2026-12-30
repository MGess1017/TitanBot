"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.validateCasinoBet = validateCasinoBet;
exports.formatTokenAmount = formatTokenAmount;
exports.getNextCasinoGame = getNextCasinoGame;
exports.defaultCasinoArgForGame = defaultCasinoArgForGame;
exports.sanitizeCasinoActionArg = sanitizeCasinoActionArg;
exports.parseCasinoActionCustomId = parseCasinoActionCustomId;
exports.buildCasinoLobbyPayload = buildCasinoLobbyPayload;
exports.buildCasinoProfilePayload = buildCasinoProfilePayload;
exports.formatCasinoResult = formatCasinoResult;
exports.magicSlotSymbolEmoji = magicSlotSymbolEmoji;
exports.formatMagicSlotsResult = formatMagicSlotsResult;
// Casino lobby, action buttons, odds, and result formatting.
const discord_js_1 = require("discord.js");
const utils_1 = require("../../utils");
const achievements_1 = require("../../game/achievements");
const casinoBalance_1 = require("../../game/casinoBalance");
const config_1 = require("../core/config");
const ids_1 = require("../ui/ids");
const embeds_1 = require("../ui/embeds");
function validateCasinoBet(userId, bet) {
    if (!Number.isSafeInteger(bet))
        return "Bet must be a whole number within Discord's supported safe range.";
    if (bet < config_1.MIN_BET)
        return `Minimum bet is ${config_1.MIN_BET}.`;
    const limits = (0, utils_1.getCasinoResponsiblePlayStatus)(userId);
    if (limits.maxBet !== null && bet > limits.maxBet)
        return `Your maximum wager is ${limits.maxBet} FN Token$.`;
    if (limits.lossRemaining !== null && bet > limits.lossRemaining) {
        return `Daily loss protection stops this wager. Remaining budget: ${limits.lossRemaining} FN Token$.`;
    }
    if (!(0, utils_1.canAffordTokens)(userId, bet))
        return `You need at least ${bet} FN Token$.`;
    return null;
}
function formatTokenAmount(value) {
    return `${value} FN Token$`;
}
function formatNetAmount(value) {
    return `${value >= 0 ? `+${value}` : value} FN Token$`;
}
function getCasinoOddsSnapshot(gameKey) {
    const strategy = gameKey === "dice" ? `Exact: ${casinoBalance_1.DICE_PAYOUTS.exact.toFixed(2)}x | Band/parity: ${casinoBalance_1.DICE_PAYOUTS.band.toFixed(2)}x`
        : gameKey === "roulette" ? `American double-zero (38 pockets) | straight 35:1 profit | outside 1:1 | green 17:1`
            : gameKey === "blackjack" ? "Safe lowers bust risk; aggressive increases volatility."
                : gameKey === "crash" ? "Hit chance is 95% divided by your selected target."
                    : gameKey === "magicslots" ? "Scatter and ultra-bonus events are included in the slot return profile."
                        : gameKey === "coinflip" ? `50% hit chance | ${casinoBalance_1.COINFLIP_PAYOUT.toFixed(2)}x payout`
                            : gameKey === "baccarat" ? "Tie is rare and high variance; player/banker are steadier."
                                : gameKey === "hilo" ? "Larger card distance pays a higher multiplier."
                                    : "More picks increase variance and unlock larger payout ladders.";
    return `${(0, casinoBalance_1.getCasinoProfileLine)(gameKey)}\n${strategy}`;
}
function getCasinoRiskBand(bet, walletBefore) {
    const base = Math.max(1, walletBefore);
    const ratio = bet / base;
    if (ratio >= 0.4)
        return "High";
    if (ratio >= 0.2)
        return "Medium";
    return "Low";
}
function buildCasinoStatLine(userId, gameKey) {
    const user = (0, utils_1.ensureUser)(userId);
    const gameStats = user.gameStats[gameKey];
    const wr = gameStats.played > 0 ? ((gameStats.wins / gameStats.played) * 100).toFixed(1) : "0.0";
    return [
        `Mode: ${gameKey.toUpperCase()}`,
        `W/L/P: ${gameStats.wins}/${gameStats.losses}/${gameStats.pushes}`,
        `Win Rate: ${wr}%`,
        `Lifetime Net: ${formatNetAmount(gameStats.net)}`
    ].join(" | ");
}
function buildCasinoSessionLine(userId) {
    const stats = (0, utils_1.getGameStatsSummary)(userId);
    const session = (0, utils_1.getCasinoSessionSummary)(userId);
    return [
        session.rounds ? `Active: ${session.rounds} rounds • ${formatNetAmount(session.net)}` : "Active: no recent session",
        `Sessions: ${stats.casinoPlayed}`,
        `Total W/L/P: ${stats.wins}/${stats.losses}/${stats.pushes}`,
        `Total Wagered: ${formatTokenAmount(stats.wagered)}`,
        `Total Net: ${formatNetAmount(stats.net)}`
    ].join(" | ");
}
function getCasinoOutcomePayload(outcome) {
    if (outcome === "win")
        return { color: 0x00ff00, label: "WIN" };
    if (outcome === "push")
        return { color: 0xffff00, label: "PUSH" };
    return { color: 0xff0000, label: "LOSS" };
}
function getNextCasinoGame(gameKey) {
    const idx = ids_1.CASINO_GAME_ORDER.indexOf(gameKey);
    if (idx < 0)
        return "dice";
    return ids_1.CASINO_GAME_ORDER[(idx + 1) % ids_1.CASINO_GAME_ORDER.length];
}
function defaultCasinoArgForGame(gameKey) {
    if (gameKey === "dice")
        return "low";
    if (gameKey === "roulette")
        return "red";
    if (gameKey === "blackjack")
        return "safe";
    if (gameKey === "crash")
        return "1.50";
    if (gameKey === "magicslots")
        return "single";
    if (gameKey === "coinflip")
        return "heads";
    if (gameKey === "baccarat")
        return "player";
    if (gameKey === "hilo")
        return "higher";
    return "3,8,11,24";
}
function sanitizeCasinoActionArg(value) {
    return String(value || "")
        .replace(/\s+/g, "")
        .replace(/[:]/g, "")
        .slice(0, 36);
}
function buildCasinoActionCustomIdForUser(action, gameKey, bet, userId, arg) {
    const safeBet = Math.max(1, Math.floor(bet));
    const safeArg = sanitizeCasinoActionArg(arg || defaultCasinoArgForGame(gameKey));
    const safeUserId = String(userId || "0").replace(/\D/g, "").slice(0, 24) || "0";
    return `${ids_1.CASINO_UI_IDS.prefix}:${action}:${gameKey}:${safeBet}:${safeUserId}:${safeArg}`;
}
function parseCasinoActionCustomId(customId) {
    const parts = customId.split(":");
    if (parts.length < 6)
        return null;
    if (parts[0] !== ids_1.CASINO_UI_IDS.prefix)
        return null;
    const action = parts[1];
    const gameKey = parts[2];
    const bet = Math.max(1, Math.floor(Number.parseInt(parts[3], 10) || 1));
    const ownerId = String(parts[4] || "").replace(/\D/g, "");
    const arg = sanitizeCasinoActionArg(parts.slice(5).join(":"));
    if (!["launch", "replay", "double", "half", "switch"].includes(action))
        return null;
    if (!ids_1.CASINO_GAME_ORDER.includes(gameKey))
        return null;
    if (!ownerId)
        return null;
    return { action, gameKey, bet, ownerId, arg };
}
function buildCasinoActionComponents(meta) {
    const nextGame = getNextCasinoGame(meta.gameKey);
    const row = new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.ButtonBuilder()
        .setCustomId(buildCasinoActionCustomIdForUser("replay", meta.gameKey, meta.bet, meta.userId, meta.arg))
        .setLabel("Replay")
        .setEmoji("🔁")
        .setStyle(discord_js_1.ButtonStyle.Primary), new discord_js_1.ButtonBuilder()
        .setCustomId(buildCasinoActionCustomIdForUser("double", meta.gameKey, meta.bet, meta.userId, meta.arg))
        .setLabel("Double Bet")
        .setEmoji("⚔️")
        .setStyle(discord_js_1.ButtonStyle.Success), new discord_js_1.ButtonBuilder()
        .setCustomId(buildCasinoActionCustomIdForUser("half", meta.gameKey, meta.bet, meta.userId, meta.arg))
        .setLabel("Half Bet")
        .setEmoji("🛡️")
        .setStyle(discord_js_1.ButtonStyle.Secondary), new discord_js_1.ButtonBuilder()
        .setCustomId(buildCasinoActionCustomIdForUser("switch", meta.gameKey, meta.bet, meta.userId, meta.arg))
        .setLabel(`Switch Game -> ${nextGame}`)
        .setEmoji("🧭")
        .setStyle(discord_js_1.ButtonStyle.Secondary));
    return [row.toJSON()];
}
function buildCasinoLobbyPayload(userId, bet) {
    const stake = Math.max(config_1.MIN_BET, Math.floor(bet));
    const games = [
        { key: "dice", label: "Dice", emoji: "🎲" },
        { key: "roulette", label: "Roulette", emoji: "🎡" },
        { key: "blackjack", label: "Blackjack", emoji: "🃏" },
        { key: "crash", label: "Crash", emoji: "📈" },
        { key: "magicslots", label: "Magic Slots", emoji: "🎰" },
        { key: "coinflip", label: "Coinflip", emoji: "🪙" },
        { key: "baccarat", label: "Baccarat", emoji: "🂡" },
        { key: "hilo", label: "High-Low", emoji: "🔺" },
        { key: "keno", label: "Keno", emoji: "🎟️" }
    ];
    const rows = [games.slice(0, 5), games.slice(5)].map(group => new discord_js_1.ActionRowBuilder().addComponents(...group.map(game => new discord_js_1.ButtonBuilder()
        .setCustomId(`casino_config:${userId}:${game.key}:${stake}`)
        .setLabel(game.label)
        .setStyle(game.key === "magicslots" ? discord_js_1.ButtonStyle.Primary : discord_js_1.ButtonStyle.Secondary))).toJSON());
    const profileLines = games.map(game => `${game.emoji} **${game.label}** • ${casinoBalance_1.CASINO_PROFILES[game.key].rtp} • ${casinoBalance_1.CASINO_PROFILES[game.key].volatility}`);
    const vip = (0, utils_1.getCasinoVipTier)(userId);
    const limits = (0, utils_1.getCasinoResponsiblePlayStatus)(userId);
    const jackpot = (0, utils_1.getCasinoJackpotAccounting)();
    const dailyId = `${ids_1.CASINO_UI_IDS.dailyPrefix}:${String(userId).replace(/\D/g, "")}`;
    const embed = new discord_js_1.EmbedBuilder()
        .setColor(0xd4af37)
        .setTitle("🎰 FN Casino Floor")
        .setDescription("Choose a game, then review your stake and options before playing.")
        .addFields({ name: "Your Stake", value: `${formatTokenAmount(stake)}\nWallet: ${formatTokenAmount((0, utils_1.getTokens)(userId))}`, inline: true }, { name: "Win Bonus", value: `${(casinoBalance_1.STANDARD_WIN_BONUS_CHANCE * 100).toFixed(0)}% chance on standard-game wins\nBonuses only increase payouts.`, inline: true }, { name: "VIP Status", value: `VIP ${vip.level} • ${vip.label}\n${vip.xpToNext ? `${vip.xpToNext} Casino XP to next tier` : "Maximum VIP tier"}\nWager freely within your available wallet.`, inline: true }, { name: "Token Play", value: "Wagers use in-game FN Tokens only. RTP estimates are long-run averages, not a promise for any session.", inline: true }, { name: "Game Profiles", value: profileLines.join("\n"), inline: false }, {
        name: "Play Protection",
        value: [
            `Max wager: ${limits.maxBet === null ? "Off" : `${limits.maxBet} FN Token$`}`,
            `Daily loss: ${limits.dailyLossLimit === null ? "Off" : `${limits.lossUsed}/${limits.dailyLossLimit} FN Token$ used`}`,
            "Set limits privately with /casino limits."
        ].join("\n"),
        inline: true
    }, {
        name: "Jackpot Ledger",
        value: `${jackpot.contributed.toLocaleString()} FN Token$ contribution reserve\n${jackpot.contributors.toLocaleString()} contributors • No awards issued by this ledger.`,
        inline: true
    })
        .setFooter({ text: "Long-run return is not a guarantee for any session. Play within your wallet." });
    rows.push(new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.ButtonBuilder().setCustomId(dailyId).setLabel("Claim Daily Reward").setEmoji("🎁").setStyle(discord_js_1.ButtonStyle.Success), new discord_js_1.ButtonBuilder().setCustomId(`casino_profile:${userId}`).setLabel("Casino Profile").setStyle(discord_js_1.ButtonStyle.Secondary)).toJSON());
    return JSON.stringify({ embed: embed.toJSON(), components: rows });
}
function buildCasinoProfilePayload(userId) {
    const user = (0, utils_1.ensureUser)(userId);
    const games = ids_1.CASINO_GAME_ORDER.map(game => {
        const stats = user.gameStats[game];
        return `**${game}**: ${stats.played.toLocaleString()} played • ${stats.wins.toLocaleString()} wins • ${formatNetAmount(stats.net)}`;
    });
    const history = (user.casinoHistory || []).slice(-10).reverse();
    const records = user.casinoRecords;
    const earned = achievements_1.CASINO_ACHIEVEMENTS.filter(item => user.achievementIds.includes(item.id));
    const session = (0, utils_1.getCasinoSessionSummary)(userId);
    const limits = (0, utils_1.getCasinoResponsiblePlayStatus)(userId);
    return new discord_js_1.EmbedBuilder().setColor(0x9b59b6).setTitle("Casino Profile")
        .setDescription("Your casino history, personal records and cosmetic achievement titles.")
        .addFields({ name: "Game Statistics", value: games.join("\n") }, { name: "Personal Records", value: records
            ? `Best net win: ${formatTokenAmount(records.biggestWin)}\nLargest payout: ${formatTokenAmount(records.biggestPayout)}\nLargest wager: ${formatTokenAmount(records.biggestBet)}\nBest casino streak: ${user.casinoBestStreak.toLocaleString()}`
            : `Round records begin with your next game.\nBest casino streak: ${user.casinoBestStreak.toLocaleString()}` }, { name: "Recent Rounds", value: history.length
            ? history.map(item => `${item.game} • ${item.outcome} • ${formatNetAmount(item.payout - item.bet)}`).join("\n")
            : "No recorded rounds yet; older round details cannot be reconstructed." }, { name: "Active Session", value: session.rounds
            ? `${session.rounds} rounds • ${session.wins}/${session.losses}/${session.pushes} W/L/P\nWagered ${formatTokenAmount(session.wagered)} • Net ${formatNetAmount(session.net)}`
            : "No rounds in the current 60-minute session window." }, { name: "Play Protection", value: `Max wager: ${limits.maxBet === null ? "Off" : formatTokenAmount(limits.maxBet)}\nDaily loss: ${limits.dailyLossLimit === null ? "Off" : `${formatTokenAmount(limits.lossUsed)} of ${formatTokenAmount(limits.dailyLossLimit)} used`}` }, { name: `Casino Achievements (${earned.length}/${achievements_1.CASINO_ACHIEVEMENTS.length})`,
        value: earned.map(item => item.title).join(" • ") || "Play a game to earn your first title." }).toJSON();
}
function formatCasinoResult(options) {
    const net = options.payout - options.bet;
    const outcomePayload = getCasinoOutcomePayload(options.outcome);
    const riskBand = getCasinoRiskBand(options.bet, options.walletBefore);
    const oddsSnapshot = getCasinoOddsSnapshot(options.gameKey);
    const detailLines = (options.details || []).map(detail => `• ${detail.label}: ${detail.value}`);
    const notes = options.notes || [];
    const boardSnapshot = options.boardSnapshot || (0, casinoBalance_1.buildCasinoBoardSnapshot)(options.gameKey, options.details || []);
    const embed = new discord_js_1.EmbedBuilder()
        .setColor(outcomePayload.color)
        .setTitle(`${options.gameIcon} ${options.gameName} • ${outcomePayload.label}`)
        .setDescription(options.outcome === "win" ? "Payout secured." : options.outcome === "push" ? "Stake returned." : "No return this round.")
        .addFields({
        name: "Result",
        value: [
            `Bet: ${formatTokenAmount(options.bet)}`,
            (0, embeds_1.formatRewardSummary)({
                ...(net > 0 ? { earned: net } : {}),
                ...(net < 0 ? { lost: -net } : {}),
                ...(net === 0 ? { returned: options.payout } : {}),
                balance: options.walletAfter
            })
        ].join("\n"),
        inline: true
    }, {
        name: "Odds & Bonus",
        value: [
            `Risk: ${riskBand}`,
            `Bonus Result: ${options.luckyLabel || "No bonus"}`,
            oddsSnapshot
        ].join("\n"),
        inline: true
    });
    const hasCrashMeter = options.sections?.some(section => section.title === "Crash Meter") || false;
    if (boardSnapshot && !hasCrashMeter) {
        embed.addFields({
            name: "Table Snapshot",
            value: `\`\`\`text\n${boardSnapshot.slice(0, 850)}\n\`\`\``,
            inline: false
        });
    }
    if (detailLines.length) {
        const chunks = (0, embeds_1.chunkLines)(detailLines, 950).slice(0, 2);
        for (let i = 0; i < chunks.length; i++) {
            embed.addFields({
                name: i === 0 ? "What Happened" : `What Happened ${i + 1}`,
                value: chunks[i],
                inline: false
            });
        }
    }
    if (notes.length) {
        embed.addFields({ name: "Round Notes", value: notes.map(note => `• ${note}`).join("\n"), inline: false });
    }
    for (const section of options.sections || []) {
        embed.addFields({ name: section.title, value: section.value, inline: false });
    }
    embed.setFooter({ text: `${buildCasinoStatLine(options.userId, options.gameKey)} | ${buildCasinoSessionLine(options.userId)}` });
    const payload = {
        embed: embed.toJSON(),
        ...(options.roulettePocket ? { roulettePocket: options.roulettePocket, rouletteChoice: options.actionMeta?.arg } : {})
    };
    if (options.actionMeta) {
        payload.components = buildCasinoActionComponents({
            userId: options.userId,
            gameKey: options.gameKey,
            bet: Math.max(1, Math.floor(options.actionMeta.bet)),
            arg: sanitizeCasinoActionArg(options.actionMeta.arg || defaultCasinoArgForGame(options.gameKey))
        });
    }
    return JSON.stringify(payload);
}
function magicSlotSymbolEmoji(symbol) {
    if (symbol === "WAND")
        return "🪄";
    if (symbol === "POTION")
        return "🧪";
    if (symbol === "DRAGON")
        return "🐉";
    if (symbol === "SPELLBOOK")
        return "📘";
    if (symbol === "CRYSTAL")
        return "🔮";
    return "✨";
}
function formatMagicSlotsResult(options) {
    const outcomePayload = getCasinoOutcomePayload(options.outcome);
    const net = options.payout - options.bet;
    const resultLabel = options.jackpotRows > 0 && options.outcome === "win"
        ? "JACKPOT"
        : options.outcome.toUpperCase();
    const resultEmoji = options.jackpotRows > 0 && options.outcome === "win"
        ? "💥"
        : options.outcome === "win"
            ? "✅"
            : options.outcome === "push"
                ? "🟨"
                : "❌";
    const heatScore = options.baseMultiplier + (options.totalHits * 0.65) + (options.totalBonusSymbols * 0.35);
    const reelHeat = heatScore >= 7 ? "🔥" : heatScore >= 3.4 ? "⚡" : "🧊";
    const modeTag = options.ultraBonusMode ? "✨ ULTRA BONUS" : "🎰 STANDARD";
    const winSummary = options.winningLines.length
        ? options.winningLines
            .slice(0, 4)
            .map(win => `• ${win.pattern} ${win.emojiLine}  ${win.multiplier.toFixed(2)}x`)
            .join("\n")
        : "• No line hit";
    const embed = new discord_js_1.EmbedBuilder()
        .setColor(outcomePayload.color)
        .setTitle(`${resultEmoji} Magic Slots • ${resultLabel}`)
        .setDescription(`${modeTag}  ${reelHeat}  ✨x${options.totalBonusSymbols}`)
        .addFields({
        name: "💰 Spin",
        value: [
            `Bet: ${formatTokenAmount(options.bet)}`,
            `Win: ${formatTokenAmount(options.payout)}`,
            `Net: ${formatNetAmount(net)}`,
            `Bank: ${formatTokenAmount(options.walletAfter)}`,
            `Lines: ${options.winningLines.length}/${options.totalHits}`,
            `Bonus: ${options.totalBonusHits}  |  Jackpot: ${options.jackpotRows}`,
            `Scatter: ${options.scatterMultiplier > 0 ? `${options.scatterMultiplier.toFixed(2)}x` : "-"}`
        ].join("\n"),
        inline: false
    }, {
        name: "🎛️ Reels",
        value: `\`\`\`\n${options.boardRows.join("\n")}\n\`\`\``,
        inline: false
    }, {
        name: "🏆 Winning Lines",
        value: winSummary,
        inline: false
    }, {
        name: "✨ Bonus Chances",
        value: [
            "Scatter (3+ BONUS): ~0.47% per spin",
            "Ultra mode: ~0.16% per spin",
            "Full BONUS row: exceptionally rare jackpot",
            `Return profile: ${casinoBalance_1.CASINO_PROFILES.magicslots.rtp}`
        ].join("\n"),
        inline: false
    })
        .setFooter({ text: buildCasinoSessionLine(options.userId) })
        .setTimestamp(new Date());
    return JSON.stringify({
        embed: embed.toJSON(),
        components: buildCasinoActionComponents({
            userId: options.userId,
            gameKey: "magicslots",
            bet: Math.max(1, Math.floor(options.bet)),
            arg: "single"
        })
    });
}
