"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.PMC_LEVEL_THRESHOLDS = exports.PMC_PRESTIGE_TIERS = exports.PMC_TIER_MILESTONES = exports.PMC_PRESTIGE_CAP = exports.PMC_PRESTIGE_LEVEL_REQUIREMENT = exports.PMC_LEVEL_CAP = exports.XP_LEVEL_THRESHOLDS = exports.XP_PROGRESSION_CAP = exports.XP_LEVEL_CAP = exports.clanBanks = exports.points = exports.SIR_GRU_ABILITIES = exports.SIR_GRU_MAX_LEVEL = exports.SIR_GRU_FOLLOWER_ID = exports.GAME_STAT_KEYS = exports.FOLLOWER_SUPPORT_ROLES = exports.MIN_CASINO_LIMIT = void 0;
exports.getFollowerSupportRole = getFollowerSupportRole;
exports.getSirGruLevelXp = getSirGruLevelXp;
exports.getSirGruLevelFromXp = getSirGruLevelFromXp;
exports.getSirGruProgress = getSirGruProgress;
exports.getSirGruStats = getSirGruStats;
exports.getSirGruRaidBonuses = getSirGruRaidBonuses;
exports.ensureSirGruFollower = ensureSirGruFollower;
exports.awardSirGruRaidXp = awardSirGruRaidXp;
exports.mergeXpHighWater = mergeXpHighWater;
exports.savePoints = savePoints;
exports.applyOwnerValueChange = applyOwnerValueChange;
exports.getPointsSaveHealth = getPointsSaveHealth;
exports.withCasinoTransaction = withCasinoTransaction;
exports.withBankTransaction = withBankTransaction;
exports.withDeferredPointsSave = withDeferredPointsSave;
exports.getPointsSaveDiagnostics = getPointsSaveDiagnostics;
exports.getXpPersistenceSnapshot = getXpPersistenceSnapshot;
exports.ensureUser = ensureUser;
exports.getMapReputationEntry = getMapReputationEntry;
exports.recordMapReputation = recordMapReputation;
exports.getPoints = getPoints;
exports.syncProgressAchievements = syncProgressAchievements;
exports.addPoints = addPoints;
exports.getTokens = getTokens;
exports.getBankTokens = getBankTokens;
exports.canAffordTokens = canAffordTokens;
exports.addTokens = addTokens;
exports.removeTokens = removeTokens;
exports.depositToBank = depositToBank;
exports.withdrawFromBank = withdrawFromBank;
exports.transferWalletTokens = transferWalletTokens;
exports.addXP = addXP;
exports.getXPLevel = getXPLevel;
exports.formatProgressPercent = formatProgressPercent;
exports.xpBar = xpBar;
exports.getPmcPrestigeTier = getPmcPrestigeTier;
exports.getPmcPrestigeBonuses = getPmcPrestigeBonuses;
exports.getPmcTierForLevel = getPmcTierForLevel;
exports.getPmcLevel = getPmcLevel;
exports.getPmcProgress = getPmcProgress;
exports.pmcBar = pmcBar;
exports.getPmcBuffs = getPmcBuffs;
exports.getPmcBuffsForXP = getPmcBuffsForXP;
exports.getPmcPrestigePreview = getPmcPrestigePreview;
exports.performPmcPrestige = performPmcPrestige;
exports.getRandomInt = getRandomInt;
exports.getInventoryCount = getInventoryCount;
exports.addInventoryItem = addInventoryItem;
exports.removeInventoryItem = removeInventoryItem;
exports.recordGameResult = recordGameResult;
exports.getCasinoVipTier = getCasinoVipTier;
exports.getCasinoSessionSummary = getCasinoSessionSummary;
exports.getCasinoResponsiblePlayStatus = getCasinoResponsiblePlayStatus;
exports.setCasinoResponsibleLimits = setCasinoResponsibleLimits;
exports.getCasinoJackpotAccounting = getCasinoJackpotAccounting;
exports.claimCasinoDaily = claimCasinoDaily;
exports.getGameStatsSummary = getGameStatsSummary;
exports.getBossProgressEntry = getBossProgressEntry;
exports.recordBossProgress = recordBossProgress;
exports.getPmcMasteryLevel = getPmcMasteryLevel;
exports.applyPmcMilestoneRewards = applyPmcMilestoneRewards;
exports.getSirGruUnlockedAbilities = getSirGruUnlockedAbilities;
exports.rollSirGruRaidAssist = rollSirGruRaidAssist;
const fs_extra_1 = __importDefault(require("fs-extra"));
const path_1 = __importDefault(require("path"));
const jsonPersistence_1 = require("./runtime/jsonPersistence");
const ownerControls_1 = require("./game/ownerControls");
const achievements_1 = require("./game/achievements");
const xpCrates_1 = require("./game/xpCrates");
const checkpointRating_1 = require("./game/checkpointRating");
const cosmetics_1 = require("./game/cosmetics");
const config_1 = require("./bot/core/config");
const profileIdentity_1 = require("./game/profileIdentity");
const playerProgression_1 = require("./game/playerProgression");
const universalInventory_1 = require("./game/universalInventory");
exports.MIN_CASINO_LIMIT = 1;
const xpHighWaterFile = path_1.default.resolve(__dirname, "../src/data/xp-high-water.json");
exports.FOLLOWER_SUPPORT_ROLES = {
    balanced: { label: "Balanced", description: "Standard support across all raid bonuses." },
    scout: { label: "Scout", description: "25% stronger follower extraction bonus; 25% less follower token bonus." },
    guardian: { label: "Guardian", description: "25% stronger follower mitigation; 25% less follower boss bonus." },
    quartermaster: { label: "Quartermaster", description: "25% stronger follower token bonus; 25% less follower extraction bonus." }
};
function getFollowerSupportRole(follower) {
    return follower?.supportRole && Object.prototype.hasOwnProperty.call(exports.FOLLOWER_SUPPORT_ROLES, follower.supportRole) ? follower.supportRole : "balanced";
}
exports.GAME_STAT_KEYS = [
    "raid",
    "dice",
    "roulette",
    "blackjack",
    "crash",
    "magicslots",
    "coinflip",
    "baccarat",
    "hilo",
    "keno"
];
exports.SIR_GRU_FOLLOWER_ID = "sir_gru";
exports.SIR_GRU_MAX_LEVEL = 100;
exports.SIR_GRU_ABILITIES = [
    { level: 1, name: "Scout Ahead", desc: "Sir Gru marks safer lanes for a small raid success boost." },
    { level: 15, name: "Ammo Runner", desc: "Successful raids can gain extra token yield from recovered munitions." },
    { level: 30, name: "Guardian Intercept", desc: "Failed raids receive extra mitigation when Sir Gru pulls the team out." },
    { level: 50, name: "Boss Mark", desc: "Boss encounters gain a higher takedown chance." },
    { level: 75, name: "Cache Sniffer", desc: "Successful raids can gain an additional loot roll." },
    { level: 100, name: "Gru's Last Stand", desc: "Max-level Sir Gru improves every raid bonus and always adds an extra cache roll on success." }
];
function getSirGruLevelXp(level) {
    const safeLevel = Math.max(1, Math.min(exports.SIR_GRU_MAX_LEVEL, Math.floor(level)));
    return Math.floor(Math.pow(safeLevel - 1, 2) * 40);
}
function getSirGruLevelFromXp(xp) {
    const safeXp = Math.max(0, Math.floor(xp));
    return Math.min(exports.SIR_GRU_MAX_LEVEL, 1 + Math.floor(Math.sqrt(safeXp / 40)));
}
function getSirGruProgress(follower) {
    const xp = Math.max(0, Math.floor(follower.xp || 0));
    const level = getSirGruLevelFromXp(xp);
    const currentThreshold = getSirGruLevelXp(level);
    const capped = level >= exports.SIR_GRU_MAX_LEVEL;
    const nextThreshold = capped ? currentThreshold : getSirGruLevelXp(level + 1);
    return {
        level,
        xp,
        currentThreshold,
        nextThreshold,
        intoLevel: Math.max(0, xp - currentThreshold),
        needForNext: capped ? 0 : Math.max(0, nextThreshold - xp),
        capped
    };
}
function getSirGruStats(level) {
    const safeLevel = Math.max(1, Math.min(exports.SIR_GRU_MAX_LEVEL, Math.floor(level)));
    return {
        scouting: 4 + Math.floor(safeLevel * 0.55),
        firepower: 3 + Math.floor(safeLevel * 0.5),
        guard: 3 + Math.floor(safeLevel * 0.45),
        loyalty: 5 + Math.floor(safeLevel * 0.6)
    };
}
function getSirGruRaidBonuses(follower) {
    if (!follower)
        return { successBonus: 0, tokenBonus: 0, defenseBonus: 0, xpBonus: 0, bossKillBonus: 0, maxPerkActive: false };
    const level = getSirGruProgress(follower).level;
    const scale = level / exports.SIR_GRU_MAX_LEVEL;
    const maxPerkActive = level >= exports.SIR_GRU_MAX_LEVEL;
    const role = getFollowerSupportRole(follower);
    return {
        successBonus: Math.min(0.018, 0.012 * scale + (maxPerkActive ? 0.006 : 0)) * (role === "scout" ? 1.25 : role === "quartermaster" ? 0.75 : 1),
        tokenBonus: Math.min(0.035, 0.018 * scale + (maxPerkActive ? 0.017 : 0)) * (role === "quartermaster" ? 1.25 : role === "scout" ? 0.75 : 1),
        defenseBonus: Math.min(0.028, 0.014 * scale + (maxPerkActive ? 0.014 : 0)) * (role === "guardian" ? 1.25 : 1),
        xpBonus: Math.min(0.055, 0.02 * scale + (maxPerkActive ? 0.035 : 0)),
        bossKillBonus: Math.min(0.03, 0.014 * scale + (maxPerkActive ? 0.016 : 0)) * (role === "guardian" ? 0.75 : 1),
        maxPerkActive
    };
}
function ensureSirGruFollower(user, now = Date.now()) {
    if ((user.pmcPrestige || 0) < 1)
        return null;
    if (!user.followers || typeof user.followers !== "object")
        user.followers = {};
    const existing = user.followers[exports.SIR_GRU_FOLLOWER_ID];
    if (existing) {
        existing.id = exports.SIR_GRU_FOLLOWER_ID;
        existing.name = "Sir Gru";
        existing.xp = Math.max(0, Math.floor(existing.xp || 0));
        existing.level = getSirGruLevelFromXp(existing.xp);
        existing.unlockedAt = Math.max(0, Math.floor(existing.unlockedAt || now));
        existing.raids = Math.max(0, Math.floor(existing.raids || 0));
        existing.bossAssists = Math.max(0, Math.floor(existing.bossAssists || 0));
        existing.maxPerkUnlocked = existing.maxPerkUnlocked || existing.level >= exports.SIR_GRU_MAX_LEVEL;
        existing.supportRole = getFollowerSupportRole(existing);
        return existing;
    }
    user.followers[exports.SIR_GRU_FOLLOWER_ID] = {
        id: exports.SIR_GRU_FOLLOWER_ID,
        name: "Sir Gru",
        level: 1,
        xp: 0,
        unlockedAt: now,
        raids: 0,
        bossAssists: 0,
        maxPerkUnlocked: false
    };
    return user.followers[exports.SIR_GRU_FOLLOWER_ID];
}
function awardSirGruRaidXp(user, input) {
    const follower = ensureSirGruFollower(user);
    if (!follower)
        return { follower: null, xpGained: 0, levelBefore: 0, levelAfter: 0, maxPerkUnlocked: false };
    const before = getSirGruProgress(follower).level;
    const difficultyBonus = input.mapDifficulty === "Cataclysmic" ? 5 : input.mapDifficulty === "Brutal" ? 4 : input.mapDifficulty === "Elite" ? 3 : input.mapDifficulty === "Hard" ? 2 : 1;
    const tensionBonus = input.tension === "high" ? 4 : input.tension === "medium" ? 2 : 0;
    const xpGained = 8 + difficultyBonus + tensionBonus + (input.success ? 5 : 1) + (input.bossSpawned ? 4 : 0) + (input.bossDefeated ? 12 : 0);
    follower.xp = Math.max(0, Math.floor(follower.xp + xpGained));
    follower.raids += 1;
    if (input.bossDefeated)
        follower.bossAssists += 1;
    follower.level = getSirGruLevelFromXp(follower.xp);
    const maxPerkUnlocked = !follower.maxPerkUnlocked && follower.level >= exports.SIR_GRU_MAX_LEVEL;
    if (maxPerkUnlocked)
        follower.maxPerkUnlocked = true;
    return { follower, xpGained, levelBefore: before, levelAfter: follower.level, maxPerkUnlocked };
}
function defaultGameStatEntry() {
    return {
        played: 0,
        wins: 0,
        losses: 0,
        pushes: 0,
        wagered: 0,
        payout: 0,
        net: 0
    };
}
function defaultGameStats() {
    const stats = {};
    for (const key of exports.GAME_STAT_KEYS) {
        stats[key] = defaultGameStatEntry();
    }
    return stats;
}
const pointsFile = path_1.default.resolve(__dirname, "../src/data/points.json");
const pointsBackupFile = `${pointsFile}.bak`;
const anomalyLogFile = path_1.default.resolve(__dirname, "../src/data/anomalies.jsonl");
const TOKEN_SPIKE_THRESHOLD = Math.max(1, Number(process.env.TOKEN_SPIKE_THRESHOLD || 25000));
const XP_SPIKE_THRESHOLD = Math.max(1, Number(process.env.XP_SPIKE_THRESHOLD || 5000));
const ANOMALY_COOLDOWN_MS = Math.max(5000, Number(process.env.ANOMALY_COOLDOWN_MS || 60000));
const ANOMALY_RETENTION_MS = Math.max(60 * 60 * 1000, ANOMALY_COOLDOWN_MS * 8);
const anomalyLastLogged = new Map();
function shouldLogAnomaly(key) {
    const now = Date.now();
    for (const [entryKey, ts] of anomalyLastLogged.entries()) {
        if (now - ts > ANOMALY_RETENTION_MS)
            anomalyLastLogged.delete(entryKey);
    }
    const last = anomalyLastLogged.get(key) || 0;
    if (now - last < ANOMALY_COOLDOWN_MS)
        return false;
    anomalyLastLogged.set(key, now);
    return true;
}
function appendAnomalyEvent(type, payload) {
    try {
        fs_extra_1.default.ensureDirSync(path_1.default.dirname(anomalyLogFile));
        const line = JSON.stringify({ ts: new Date().toISOString(), type, ...payload });
        fs_extra_1.default.appendFileSync(anomalyLogFile, `${line}\n`, "utf8");
    }
    catch (error) {
        console.error("[persistence] Anomaly log append failed:", error);
    }
}
function defaultUserState() {
    return {
        modPoints: 0,
        xp: 0,
        rxp: 0,
        pmcXP: 0,
        pmcRaids: 0,
        pmcRaidWins: 0,
        pmcBossKills: 0,
        pmcPrestige: 0,
        pmcMasteryLevel: 0,
        pmcPrestigePerks: [],
        pmcMilestonesClaimed: [],
        followers: {},
        pmcCallsign: "Rookie",
        pmcBanner: "standard",
        lastXP: 0,
        prestige: 0,
        lastDaily: 0,
        latestXpCrate: null,
        checkpointProfile: null,
        cosmetics: (0, cosmetics_1.defaultCosmeticState)(),
        identity: (0, profileIdentity_1.defaultPlayerIdentity)(),
        progression: (0, playerProgression_1.defaultPlayerProgression)(),
        preferences: (0, cosmetics_1.defaultProfilePreferences)(),
        dailyStreak: 0,
        achievements: [],
        achievementIds: [],
        achievementTitleId: null,
        voiceMinutes: 0,
        bossHeartClaims: [],
        fnTokens: 50,
        bankTokens: 0,
        bankUpdatedAt: Date.now(),
        selectedCharacter: null,
        mapReputation: {},
        bossProgress: {},
        gearDurability: {},
        insuredGear: {},
        gearLoadouts: {},
        ammo: {},
        vendorReputation: 0,
        casinoXP: 0,
        casinoStreak: 0,
        casinoBestStreak: 0,
        casinoVipLevel: 0,
        casinoDailyClaimedAt: 0,
        casinoLossDay: "",
        casinoLossToday: 0,
        casinoJackpotContribution: 0,
        casinoLimits: { maxBet: null, dailyLossLimit: null },
        settledCasinoRoundIds: [],
        casinoAchievements: [],
        xpRoleUnlocks: [],
        raidHistory: [],
        lastRaid: 0,
        inventory: {},
        inventoryMeta: (0, universalInventory_1.defaultInventoryMetadata)(),
        gameStats: defaultGameStats()
    };
}
function parsePointsShape(raw) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw))
        return null;
    const candidate = raw;
    if (candidate.users && typeof candidate.users === "object" && !Array.isArray(candidate.users)) {
        if (candidate.clanBanks !== undefined && (!candidate.clanBanks || typeof candidate.clanBanks !== "object" || Array.isArray(candidate.clanBanks)))
            return null;
        const clanBanks = candidate.clanBanks || {};
        for (const bank of Object.values(clanBanks)) {
            if (!bank || typeof bank.guildId !== "string" || !Number.isSafeInteger(bank.balance) || bank.balance < 0
                || typeof bank.enabled !== "boolean" || !Number.isSafeInteger(bank.bankReadyAt) || bank.bankReadyAt < 0
                || !Array.isArray(bank.history) || (bank.transfers !== undefined && !Array.isArray(bank.transfers)))
                return null;
        }
        return { users: candidate.users, clanBanks };
    }
    if ("users" in raw)
        return null;
    // Backward-compat: old format used top-level object as user map.
    return { users: raw, clanBanks: {} };
}
function readPointsFileFrom(filePath) {
    if (!fs_extra_1.default.existsSync(filePath))
        return null;
    try {
        const raw = fs_extra_1.default.readJsonSync(filePath);
        return parsePointsShape(raw);
    }
    catch (error) {
        console.error(`[persistence] Cannot read XP snapshot ${filePath}:`, error);
        return null;
    }
}
function writePointsFileAtomic(data) {
    (0, jsonPersistence_1.queueJsonWrite)(pointsFile, data);
}
function readPointsFile() {
    return (0, jsonPersistence_1.readJsonSnapshot)(pointsFile, parsePointsShape, { users: {}, clanBanks: {} });
}
function parseXpHighWater(raw) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw))
        return null;
    const source = raw;
    if (!source.users || typeof source.users !== "object" || Array.isArray(source.users))
        return null;
    const users = {};
    for (const [userId, value] of Object.entries(source.users)) {
        if (!value || typeof value !== "object")
            continue;
        const entry = value;
        if (!Number.isSafeInteger(entry.xp) || Number(entry.xp) < 0)
            continue;
        users[userId] = {
            xp: Number(entry.xp),
            updatedAt: Number.isSafeInteger(entry.updatedAt) ? Number(entry.updatedAt) : 0
        };
    }
    return { version: 1, users };
}
function readXpHighWater() {
    return (0, jsonPersistence_1.readJsonSnapshot)(xpHighWaterFile, parseXpHighWater, { version: 1, users: {} });
}
function mergeXpHighWater(users, journal) {
    const recovered = [];
    for (const [userId, user] of Object.entries(users)) {
        const diskXp = Math.max(0, Math.floor(Number(user.xp) || 0));
        const lastOwnerXpCorrection = Math.max(0, ...(user.ownerValueChanges || [])
            .filter(change => change.field === "xp")
            .map(change => change.at));
        const journalEntry = journal.users[userId];
        const ownerCorrectionIsNewer = lastOwnerXpCorrection > (journalEntry?.updatedAt || 0);
        if (journalEntry && journalEntry.xp > diskXp && !ownerCorrectionIsNewer) {
            recovered.push({ userId, before: diskXp, after: journalEntry.xp });
            user.xp = journalEntry.xp;
        }
        journal.users[userId] = {
            xp: ownerCorrectionIsNewer ? diskXp : Math.max(diskXp, journalEntry?.xp || 0, user.xp),
            updatedAt: Math.max(lastOwnerXpCorrection, Number(user.lastXP) || 0, journalEntry?.updatedAt || 0)
        };
    }
    return recovered;
}
const store = readPointsFile();
const xpHighWater = readXpHighWater();
exports.points = store.users;
exports.clanBanks = store.clanBanks;
mergeXpHighWater(exports.points, xpHighWater);
function pointsSnapshot() {
    return { users: exports.points, clanBanks: exports.clanBanks };
}
function shouldSkipPointsPersistence() {
    return process.env.RUNTIME_TEST_NO_POINTS_SAVE === "1";
}
function persistXpHighWater(userId, xp, authoritative = false) {
    if (shouldSkipPointsPersistence())
        return;
    const safeXp = Math.max(0, Math.floor(xp));
    const existing = xpHighWater.users[userId];
    if (!authoritative && existing && existing.xp >= safeXp)
        return;
    xpHighWater.users[userId] = { xp: safeXp, updatedAt: Date.now() };
    (0, jsonPersistence_1.writeJsonSnapshotSync)(xpHighWaterFile, xpHighWater);
}
let pointsSaveBatchDepth = 0;
let pointsSaveBatchDirty = false;
let deferredPointsSaves = 0;
function savePoints() {
    if (pointsSaveBatchDepth > 0) {
        pointsSaveBatchDirty = true;
        deferredPointsSaves += 1;
        return;
    }
    // Runtime tests can disable disk writes to avoid polluting live JSON stores.
    if (shouldSkipPointsPersistence())
        return;
    writePointsFileAtomic(pointsSnapshot());
}
/** Owner corrections and their receipt are one durable snapshot; never use the monotonic XP grant path. */
function applyOwnerValueChange(change) {
    if (pointsSaveBatchDepth > 0)
        throw new Error("Player data is in a batch update. Please retry shortly.");
    if (![change.actorId, change.guildId, change.targetId].every(id => /^\d{17,21}$/.test(id))
        || !/^[0-9a-f-]{36}$/i.test(change.id) || !Number.isSafeInteger(change.at) || change.at <= 0)
        throw new Error("Invalid adjustment receipt.");
    if (!Object.prototype.hasOwnProperty.call(ownerControls_1.OWNER_VALUE_FIELDS, change.field))
        throw new Error("Unknown player value.");
    if (!change.reason.trim() || change.reason.length > 300)
        throw new Error("A reason of 1-300 characters is required.");
    const user = ensureUser(change.targetId);
    if (user.ownerValueChanges?.some(receipt => receipt.id === change.id))
        throw new Error("This adjustment has already been applied.");
    if (user[change.field] !== change.before)
        throw new Error("This player's value changed after the preview. Reopen the form to review the latest value.");
    if ((0, ownerControls_1.previewOwnerValue)(change.before, change.operation, change.amount) !== change.after)
        throw new Error("Invalid adjustment preview.");
    const previous = structuredClone(user);
    try {
        user[change.field] = change.after;
        if (change.field === "xp") {
            user.lastXP = Date.now();
            grantProgressAchievements(user);
        }
        if (change.field === "pmcXP") {
            user.rxp = change.after;
            // Administrative XP is not a reward grant and cannot create deferred milestone payouts.
            const level = getPmcLevel(change.after);
            for (let milestone = 1000; milestone <= level; milestone += 1000) {
                if (!user.pmcMilestonesClaimed.includes(milestone))
                    user.pmcMilestonesClaimed.push(milestone);
            }
            user.pmcMasteryLevel = Math.max(user.pmcMasteryLevel, getPmcMasteryLevel(change.after));
        }
        if (change.field === "bankTokens")
            user.bankUpdatedAt = Date.now();
        user.ownerValueChanges = [...(user.ownerValueChanges || []), change].slice(-50);
        if (!shouldSkipPointsPersistence()) {
            (0, jsonPersistence_1.writeJsonSnapshotSync)(pointsFile, pointsSnapshot());
            if (change.field === "xp")
                persistXpHighWater(change.targetId, change.after, true);
        }
    }
    catch (error) {
        for (const key of Object.keys(user))
            if (!(key in previous))
                delete user[key];
        Object.assign(user, previous);
        throw error;
    }
}
function getPointsSaveHealth() {
    return (0, jsonPersistence_1.getJsonSaveHealth)(pointsFile);
}
function withCasinoTransaction(userId, operation) {
    if (pointsSaveBatchDepth > 0)
        throw new Error("Player data is in a batch update. Please retry shortly.");
    const user = ensureUser(userId);
    const previous = structuredClone(user);
    pointsSaveBatchDepth++;
    try {
        const result = operation(user);
        if (!shouldSkipPointsPersistence())
            (0, jsonPersistence_1.writeJsonSnapshotSync)(pointsFile, pointsSnapshot());
        pointsSaveBatchDirty = false;
        return result;
    }
    catch (error) {
        for (const key of Object.keys(user))
            if (!(key in previous))
                delete user[key];
        Object.assign(user, previous);
        pointsSaveBatchDirty = false;
        throw error;
    }
    finally {
        pointsSaveBatchDepth--;
    }
}
function withBankTransaction(userIds, clanIds, operation) {
    if (pointsSaveBatchDepth > 0)
        throw new Error("Player data is in a batch update. Please retry shortly.");
    const usersBefore = new Map([...new Set(userIds)].map(id => [id, exports.points[id] ? structuredClone(exports.points[id]) : null]));
    const banksBefore = new Map([...new Set(clanIds)].map(id => [id, exports.clanBanks[id] ? structuredClone(exports.clanBanks[id]) : null]));
    pointsSaveBatchDepth++;
    try {
        const result = operation();
        if (!shouldSkipPointsPersistence())
            (0, jsonPersistence_1.writeJsonSnapshotSync)(pointsFile, pointsSnapshot());
        pointsSaveBatchDirty = false;
        return result;
    }
    catch (error) {
        for (const [id, previous] of usersBefore) {
            if (!previous)
                delete exports.points[id];
            else if (!exports.points[id])
                exports.points[id] = previous;
            else {
                for (const key of Object.keys(exports.points[id]))
                    if (!(key in previous))
                        delete exports.points[id][key];
                Object.assign(exports.points[id], previous);
            }
        }
        for (const [id, previous] of banksBefore) {
            if (!previous)
                delete exports.clanBanks[id];
            else
                exports.clanBanks[id] = previous;
        }
        pointsSaveBatchDirty = false;
        throw error;
    }
    finally {
        pointsSaveBatchDepth--;
    }
}
function withDeferredPointsSave(fn) {
    pointsSaveBatchDepth += 1;
    try {
        return fn();
    }
    finally {
        pointsSaveBatchDepth -= 1;
        if (pointsSaveBatchDepth === 0 && pointsSaveBatchDirty) {
            pointsSaveBatchDirty = false;
            savePoints();
        }
    }
}
function getPointsSaveDiagnostics() {
    return { batchDepth: pointsSaveBatchDepth, batchDirty: pointsSaveBatchDirty, deferredSaves: deferredPointsSaves };
}
function getXpPersistenceSnapshot(userId) {
    const memory = exports.points[userId];
    const primary = readPointsFileFrom(pointsFile);
    const backup = readPointsFileFrom(pointsBackupFile);
    const primaryUser = primary?.users?.[userId];
    const backupUser = backup?.users?.[userId];
    const pointsFileExists = fs_extra_1.default.existsSync(pointsFile);
    const pointsBackupExists = fs_extra_1.default.existsSync(pointsBackupFile);
    const pointsFileSize = pointsFileExists ? fs_extra_1.default.statSync(pointsFile).size : 0;
    const pointsBackupSize = pointsBackupExists ? fs_extra_1.default.statSync(pointsBackupFile).size : 0;
    return {
        userId,
        memoryXp: memory?.xp ?? 0,
        memoryLastXp: memory?.lastXP ?? 0,
        primaryXp: typeof primaryUser?.xp === "number" ? primaryUser.xp : null,
        primaryLastXp: typeof primaryUser?.lastXP === "number" ? primaryUser.lastXP : null,
        backupXp: typeof backupUser?.xp === "number" ? backupUser.xp : null,
        backupLastXp: typeof backupUser?.lastXP === "number" ? backupUser.lastXP : null,
        pointsFileExists,
        pointsBackupExists,
        pointsFileSize,
        pointsBackupSize
    };
}
const validatedCheckpointProfiles = new WeakSet();
const validatedCosmetics = new WeakSet();
const validatedIdentity = new WeakSet();
const validatedProgression = new WeakSet();
const validatedInventoryMeta = new WeakSet();
const validatedPreferences = new WeakSet();
function ensureUser(userId) {
    if (!exports.points[userId]) {
        exports.points[userId] = defaultUserState();
        savePoints();
    }
    // Backward compatibility for partially populated records.
    const user = exports.points[userId];
    if (user.modPoints === undefined)
        user.modPoints = 0;
    if (user.xp === undefined)
        user.xp = 0;
    if (user.rxp === undefined)
        user.rxp = 0;
    if (user.pmcXP === undefined)
        user.pmcXP = user.rxp || 0;
    if (user.pmcRaids === undefined)
        user.pmcRaids = 0;
    if (user.pmcRaidWins === undefined)
        user.pmcRaidWins = 0;
    if (user.pmcBossKills === undefined)
        user.pmcBossKills = 0;
    if (user.pmcPrestige === undefined)
        user.pmcPrestige = 0;
    if (user.pmcMasteryLevel === undefined)
        user.pmcMasteryLevel = 0;
    if (!Array.isArray(user.pmcPrestigePerks))
        user.pmcPrestigePerks = [];
    if (!Array.isArray(user.pmcMilestonesClaimed))
        user.pmcMilestonesClaimed = [];
    if (!user.followers || typeof user.followers !== "object")
        user.followers = {};
    if ((user.pmcPrestige || 0) >= 1) {
        const hadSirGru = Boolean(user.followers[exports.SIR_GRU_FOLLOWER_ID]);
        ensureSirGruFollower(user);
        if (!hadSirGru)
            savePoints();
    }
    if (user.pmcCallsign === undefined)
        user.pmcCallsign = "Rookie";
    if (user.pmcBanner === undefined)
        user.pmcBanner = "standard";
    if (user.lastXP === undefined)
        user.lastXP = 0;
    if (user.prestige === undefined)
        user.prestige = 0;
    if (user.lastDaily === undefined)
        user.lastDaily = 0;
    if (user.latestXpCrate === undefined)
        user.latestXpCrate = null;
    if (user.latestXpCrate !== null && !(0, xpCrates_1.isXpCrateReward)(user.latestXpCrate)) {
        throw new Error(`Invalid persisted XP crate for user ${userId}`);
    }
    if (user.checkpointProfile === undefined) {
        user.checkpointProfile = null;
    }
    else if (user.checkpointProfile !== null && !validatedCheckpointProfiles.has(user.checkpointProfile)) {
        user.checkpointProfile = (0, checkpointRating_1.normalizeCheckpointProfile)(user.checkpointProfile);
        if (user.checkpointProfile)
            validatedCheckpointProfiles.add(user.checkpointProfile);
    }
    if (!user.cosmetics || !validatedCosmetics.has(user.cosmetics)) {
        user.cosmetics = (0, cosmetics_1.normalizeCosmeticState)(user.cosmetics);
        validatedCosmetics.add(user.cosmetics);
    }
    if (userId === config_1.BOT_OWNER_USER_ID && !user.cosmetics.owned.includes(cosmetics_1.BOT_OWNER_BADGE_ID)) {
        user.cosmetics.owned.push(cosmetics_1.BOT_OWNER_BADGE_ID);
        user.cosmetics.badgeIds = [cosmetics_1.BOT_OWNER_BADGE_ID, ...user.cosmetics.badgeIds.filter(id => id !== cosmetics_1.BOT_OWNER_BADGE_ID)].slice(0, 3);
        savePoints();
    }
    else if (userId === config_1.BOT_OWNER_USER_ID && user.cosmetics.badgeIds[0] !== cosmetics_1.BOT_OWNER_BADGE_ID) {
        user.cosmetics.badgeIds = [cosmetics_1.BOT_OWNER_BADGE_ID, ...user.cosmetics.badgeIds.filter(id => id !== cosmetics_1.BOT_OWNER_BADGE_ID)].slice(0, 3);
        savePoints();
    }
    if (!user.identity || !validatedIdentity.has(user.identity)) {
        user.identity = (0, profileIdentity_1.normalizePlayerIdentity)(user.identity);
        validatedIdentity.add(user.identity);
    }
    if (!user.progression || !validatedProgression.has(user.progression)) {
        user.progression = (0, playerProgression_1.normalizePlayerProgression)(user.progression);
        validatedProgression.add(user.progression);
    }
    if (!user.inventoryMeta || !validatedInventoryMeta.has(user.inventoryMeta)) {
        user.inventoryMeta = (0, universalInventory_1.normalizeInventoryMetadata)(user.inventoryMeta);
        validatedInventoryMeta.add(user.inventoryMeta);
    }
    if (!user.preferences || !validatedPreferences.has(user.preferences)) {
        user.preferences = (0, cosmetics_1.normalizeProfilePreferences)(user.preferences);
        validatedPreferences.add(user.preferences);
    }
    if (user.dailyStreak === undefined)
        user.dailyStreak = 0;
    if (!Array.isArray(user.achievements))
        user.achievements = [];
    if (!Array.isArray(user.achievementIds))
        user.achievementIds = [];
    if (typeof user.achievementTitleId !== "string")
        user.achievementTitleId = null;
    user.achievementIds = user.achievementIds.filter(id => typeof id === "string");
    if (typeof user.voiceMinutes !== "number" || !Number.isFinite(user.voiceMinutes))
        user.voiceMinutes = 0;
    user.voiceMinutes = Math.max(0, Math.floor(user.voiceMinutes));
    if (!Array.isArray(user.bossHeartClaims))
        user.bossHeartClaims = [];
    if (user.fnTokens === undefined)
        user.fnTokens = 50;
    if (user.bankTokens === undefined)
        user.bankTokens = 0;
    if (user.bankUpdatedAt === undefined)
        user.bankUpdatedAt = Date.now();
    if (user.selectedCharacter === undefined)
        user.selectedCharacter = null;
    if (!user.mapReputation || typeof user.mapReputation !== "object")
        user.mapReputation = {};
    if (!user.bossProgress || typeof user.bossProgress !== "object")
        user.bossProgress = {};
    if (!user.gearDurability || typeof user.gearDurability !== "object")
        user.gearDurability = {};
    if (!user.insuredGear || typeof user.insuredGear !== "object")
        user.insuredGear = {};
    if (!user.gearLoadouts || typeof user.gearLoadouts !== "object")
        user.gearLoadouts = {};
    if (!user.ammo || typeof user.ammo !== "object")
        user.ammo = {};
    if (user.vendorReputation === undefined)
        user.vendorReputation = 0;
    if (user.casinoXP === undefined)
        user.casinoXP = 0;
    if (user.casinoStreak === undefined)
        user.casinoStreak = 0;
    if (user.casinoBestStreak === undefined)
        user.casinoBestStreak = 0;
    if (user.casinoVipLevel === undefined)
        user.casinoVipLevel = Math.min(10, Math.floor(user.casinoXP / 5000));
    if (user.casinoDailyClaimedAt === undefined)
        user.casinoDailyClaimedAt = 0;
    if (user.casinoLossDay === undefined)
        user.casinoLossDay = "";
    if (user.casinoLossToday === undefined)
        user.casinoLossToday = 0;
    if (user.casinoJackpotContribution === undefined)
        user.casinoJackpotContribution = 0;
    const limits = user.casinoLimits && typeof user.casinoLimits === "object" ? user.casinoLimits : {};
    user.casinoLimits = {
        maxBet: Number.isSafeInteger(limits.maxBet) && Number(limits.maxBet) >= exports.MIN_CASINO_LIMIT
            ? Number(limits.maxBet) : null,
        dailyLossLimit: Number.isSafeInteger(limits.dailyLossLimit) && Number(limits.dailyLossLimit) >= exports.MIN_CASINO_LIMIT
            ? Number(limits.dailyLossLimit) : null
    };
    user.settledCasinoRoundIds = Array.isArray(user.settledCasinoRoundIds)
        ? [...new Set(user.settledCasinoRoundIds.filter((id) => typeof id === "string" && /^[0-9a-z-]{1,64}$/i.test(id)))].slice(-500)
        : [];
    if (!Array.isArray(user.casinoAchievements))
        user.casinoAchievements = [];
    if (!Array.isArray(user.xpRoleUnlocks))
        user.xpRoleUnlocks = [];
    if (!Array.isArray(user.raidHistory))
        user.raidHistory = [];
    if (user.lastRaid === undefined)
        user.lastRaid = 0;
    if (!user.inventory || typeof user.inventory !== "object")
        user.inventory = {};
    if (!user.gameStats || typeof user.gameStats !== "object")
        user.gameStats = defaultGameStats();
    for (const key of exports.GAME_STAT_KEYS) {
        const entry = user.gameStats[key];
        if (!entry || typeof entry !== "object") {
            user.gameStats[key] = defaultGameStatEntry();
            continue;
        }
        if (entry.played === undefined)
            entry.played = 0;
        if (entry.wins === undefined)
            entry.wins = 0;
        if (entry.losses === undefined)
            entry.losses = 0;
        if (entry.pushes === undefined)
            entry.pushes = 0;
        if (entry.wagered === undefined)
            entry.wagered = 0;
        if (entry.payout === undefined)
            entry.payout = 0;
        if (entry.net === undefined)
            entry.net = 0;
        user.gameStats[key] = entry;
    }
    exports.points[userId] = user;
    return exports.points[userId];
}
function getMapReputationEntry(userId, mapKey) {
    const user = ensureUser(userId);
    const existing = user.mapReputation[mapKey];
    const normalized = {
        points: Math.max(0, Math.floor(existing?.points || 0)),
        raids: Math.max(0, Math.floor(existing?.raids || 0)),
        extracts: Math.max(0, Math.floor(existing?.extracts || 0)),
        bossEncounters: Math.max(0, Math.floor(existing?.bossEncounters || 0)),
        bossKills: Math.max(0, Math.floor(existing?.bossKills || 0)),
        lastRaidAt: Math.max(0, Math.floor(existing?.lastRaidAt || 0))
    };
    user.mapReputation[mapKey] = normalized;
    return normalized;
}
function recordMapReputation(input) {
    const entry = getMapReputationEntry(input.userId, input.mapKey);
    const beforePoints = entry.points;
    entry.points += Math.max(0, Math.floor(input.points || 0));
    entry.raids += 1;
    if (input.success)
        entry.extracts += 1;
    if (input.bossSpawned)
        entry.bossEncounters += 1;
    if (input.bossDefeated)
        entry.bossKills += 1;
    entry.lastRaidAt = Math.max(entry.lastRaidAt, Math.floor(input.timestamp || 0));
    return { beforePoints, entry };
}
function getPoints(userId) {
    return ensureUser(userId).modPoints;
}
function grantProgressAchievements(user) {
    (0, cosmetics_1.grantEngagementCosmetics)(user.cosmetics, user.progression.lifetime.engagementXp);
    const cosmeticOwned = user.cosmetics.owned;
    const metrics = {
        messages: user.progression.lifetime.messages,
        casinoPlayed: exports.GAME_STAT_KEYS.filter(key => key !== "raid").reduce((total, key) => total + user.gameStats[key].played, 0),
        casinoWins: exports.GAME_STAT_KEYS.filter(key => key !== "raid").reduce((total, key) => total + user.gameStats[key].wins, 0),
        commands: user.progression.lifetime.commands,
        helpedMembers: user.progression.lifetime.helpedMembers,
        events: user.progression.lifetime.events,
        raids: user.pmcRaids,
        raidWins: user.pmcRaidWins,
        bossKills: user.pmcBossKills,
        uniqueBosses: Object.values(user.bossProgress).filter(progress => progress.kills > 0).length,
        cosmetics: cosmeticOwned.length,
        badges: cosmeticOwned.filter(id => (0, cosmetics_1.getCosmetic)(id)?.kind === "badge").length,
        cards: cosmeticOwned.filter(id => (0, cosmetics_1.getCosmetic)(id)?.kind === "card").length,
        emojis: cosmeticOwned.filter(id => (0, cosmetics_1.getCosmetic)(id)?.kind === "emoji").length,
        inventoryItems: Object.values(user.inventory).reduce((sum, quantity) => sum + Math.max(0, quantity), 0),
        fnTokens: user.fnTokens,
        reputation: user.progression.reputation,
        communityScore: user.progression.communityScore,
        dailyStreak: user.dailyStreak,
        prestige: user.prestige,
        seasonalXp: user.progression.seasonal.xp,
        guildContribution: 0,
        supportResolved: user.progression.support.resolved,
        supportAverage: user.progression.support.ratingCount >= 25
            ? user.progression.support.ratingSum / user.progression.support.ratingCount
            : 0,
        supportFiveStars: user.progression.support.fiveStarReviews,
        supportFastResponses: user.progression.support.fastResponses,
        supportReputation: user.progression.support.reputation,
        supportRaidTickets: user.progression.support.categoryCounts.raid || 0,
        supportGuildTickets: user.progression.support.categoryCounts.guild || 0,
        supportPerfectMonths: user.progression.support.perfectMonths
    };
    const unlocked = [
        ...(0, achievements_1.getNewProgressAchievements)(user.xp, user.voiceMinutes, user.achievementIds),
        ...(0, achievements_1.getNewExtendedAchievements)(metrics, user.achievementIds)
    ];
    for (const achievement of unlocked) {
        user.achievementIds.push(achievement.id);
        const badge = achievement.id.startsWith("voice_") ? "🎧" : "🏆";
        user.achievements.push(`${badge} ${achievement.title}`);
        (0, playerProgression_1.awardAchievementPoints)(user.progression, (0, achievements_1.getAchievementPointValue)(achievement));
        if ("reward" in achievement && achievement.reward) {
            const granted = (0, universalInventory_1.grantUniversalReward)(user, achievement.reward, `achievement:${achievement.id}`, "achievement");
            user.progression.reputation += granted.granted.reputation || 0;
            user.progression.communityScore += granted.granted.guildContribution || 0;
            user.progression.achievementPoints += granted.granted.achievementPoints || 0;
        }
    }
    return unlocked;
}
function syncProgressAchievements(userId) {
    const user = ensureUser(userId);
    const ownedBefore = user.cosmetics.owned.length;
    const unlocked = grantProgressAchievements(user);
    persistXpHighWater(userId, user.xp);
    if (unlocked.length || user.cosmetics.owned.length !== ownedBefore)
        savePoints();
    return unlocked;
}
function addPoints(userId, amount) {
    const user = ensureUser(userId);
    user.modPoints += Math.max(0, Math.floor(amount));
    savePoints();
    return user.modPoints;
}
function getTokens(userId) {
    return ensureUser(userId).fnTokens;
}
function getBankTokens(userId) {
    return ensureUser(userId).bankTokens;
}
function canAffordTokens(userId, amount) {
    return Number.isSafeInteger(amount) && amount >= 0 && getTokens(userId) >= amount;
}
function requireTokenAmount(amount) {
    if (!Number.isSafeInteger(amount) || amount < 0) {
        throw new Error("Token amount must be a non-negative safe integer.");
    }
    return amount;
}
function requireSafeTokenBalance(balance) {
    if (!Number.isSafeInteger(balance) || balance < 0) {
        throw new Error("Token balance exceeds the supported safe range.");
    }
    return balance;
}
function addTokens(userId, amount) {
    const delta = requireTokenAmount(amount);
    const user = ensureUser(userId);
    user.fnTokens = requireSafeTokenBalance(user.fnTokens + delta);
    if (delta >= TOKEN_SPIKE_THRESHOLD && shouldLogAnomaly(`token_spike:${userId}`)) {
        appendAnomalyEvent("token_spike", {
            userId,
            delta,
            threshold: TOKEN_SPIKE_THRESHOLD,
            walletAfter: user.fnTokens
        });
    }
    savePoints();
    return user.fnTokens;
}
function removeTokens(userId, amount) {
    const delta = requireTokenAmount(amount);
    const user = ensureUser(userId);
    user.fnTokens = requireSafeTokenBalance(Math.max(0, user.fnTokens - delta));
    savePoints();
    return user.fnTokens;
}
function depositToBank(userId, amount) {
    const value = requireTokenAmount(amount);
    const user = ensureUser(userId);
    const move = Math.min(user.fnTokens, value);
    const wallet = requireSafeTokenBalance(user.fnTokens - move);
    const bank = requireSafeTokenBalance(user.bankTokens + move);
    user.fnTokens = wallet;
    user.bankTokens = bank;
    user.bankUpdatedAt = Date.now();
    savePoints();
    return { wallet: user.fnTokens, bank: user.bankTokens };
}
function withdrawFromBank(userId, amount) {
    const value = requireTokenAmount(amount);
    const user = ensureUser(userId);
    const move = Math.min(user.bankTokens, value);
    const bank = requireSafeTokenBalance(user.bankTokens - move);
    const wallet = requireSafeTokenBalance(user.fnTokens + move);
    user.bankTokens = bank;
    user.fnTokens = wallet;
    user.bankUpdatedAt = Date.now();
    savePoints();
    return { wallet: user.fnTokens, bank: user.bankTokens };
}
function transferWalletTokens(fromUserId, toUserId, amount) {
    const value = requireTokenAmount(amount);
    const from = ensureUser(fromUserId);
    const to = ensureUser(toUserId);
    const moved = Math.min(from.fnTokens, value);
    const fromWallet = requireSafeTokenBalance(from.fnTokens - moved);
    const toWallet = requireSafeTokenBalance(to.fnTokens + moved);
    from.fnTokens = fromWallet;
    to.fnTokens = toWallet;
    if (moved >= TOKEN_SPIKE_THRESHOLD && shouldLogAnomaly(`large_transfer:${fromUserId}:${toUserId}`)) {
        appendAnomalyEvent("large_wallet_transfer", {
            fromUserId,
            toUserId,
            moved,
            threshold: TOKEN_SPIKE_THRESHOLD,
            fromWalletAfter: from.fnTokens,
            toWalletAfter: to.fnTokens
        });
    }
    savePoints();
    return { fromWallet: from.fnTokens, toWallet: to.fnTokens, moved };
}
function addXP(userId, amount) {
    const delta = Math.max(0, Math.floor(amount));
    if (!delta)
        return ensureUser(userId).xp;
    const user = ensureUser(userId);
    // Read the latest on-disk snapshot to avoid stale in-memory overwrites after restarts
    // or overlapping process runs. XP should only ever move forward here.
    const diskState = readPointsFileFrom(pointsFile) || readPointsFileFrom(pointsBackupFile);
    const diskUser = diskState?.users?.[userId];
    const currentXp = Math.max(user.xp, diskUser?.xp ?? 0);
    user.xp = currentXp + delta;
    user.lastXP = Date.now();
    if (delta >= XP_SPIKE_THRESHOLD && shouldLogAnomaly(`xp_spike:${userId}`)) {
        appendAnomalyEvent("xp_spike", {
            userId,
            delta,
            threshold: XP_SPIKE_THRESHOLD,
            xpBefore: currentXp,
            xpAfter: user.xp
        });
    }
    // Keep in-memory user XP monotonic in case another caller still holds an older object reference.
    exports.points[userId].xp = Math.max(exports.points[userId].xp, user.xp);
    exports.points[userId].lastXP = Math.max(exports.points[userId].lastXP, user.lastXP);
    grantProgressAchievements(user);
    persistXpHighWater(userId, user.xp);
    savePoints();
    return user.xp;
}
exports.XP_LEVEL_CAP = 100;
exports.XP_PROGRESSION_CAP = 500000000;
const XP_FIRST_LEVEL_THRESHOLD = 120000;
const XP_CURVE_FACTOR = (exports.XP_PROGRESSION_CAP - XP_FIRST_LEVEL_THRESHOLD * exports.XP_LEVEL_CAP)
    / (exports.XP_LEVEL_CAP * (exports.XP_LEVEL_CAP - 1));
exports.XP_LEVEL_THRESHOLDS = Array.from({ length: exports.XP_LEVEL_CAP }, (_, index) => {
    const level = index + 1;
    return Math.round(XP_FIRST_LEVEL_THRESHOLD * level
        + XP_CURVE_FACTOR * level * (level - 1));
});
function getXPLevel(xp) {
    for (let i = exports.XP_LEVEL_THRESHOLDS.length - 1; i >= 0; i--) {
        if (xp >= exports.XP_LEVEL_THRESHOLDS[i])
            return i + 1;
    }
    return 0;
}
function formatProgressPercent(ratio) {
    const pct = Math.max(0, Math.min(100, ratio * 100));
    if (pct === 0 || pct === 100)
        return `${Math.round(pct)}%`;
    if (pct < 1)
        return `${pct.toFixed(2)}%`;
    if (pct < 10)
        return `${pct.toFixed(1)}%`;
    return `${Math.round(pct)}%`;
}
function xpBar(xp) {
    const level = getXPLevel(xp);
    const thresholds = [0, ...exports.XP_LEVEL_THRESHOLDS];
    const current = thresholds[level] ?? thresholds[thresholds.length - 1];
    const next = thresholds[level + 1] ?? current;
    const denom = Math.max(1, next - current);
    const ratio = level >= exports.XP_LEVEL_THRESHOLDS.length
        ? 1
        : Math.max(0, Math.min(1, (xp - current) / denom));
    const width = 14;
    const filled = ratio > 0 && ratio < 1
        ? Math.max(1, Math.round(ratio * width))
        : Math.round(ratio * width);
    const solidGreen = "🟩".repeat(filled);
    const emptySlots = "⬜".repeat(width - filled);
    return `${solidGreen}${emptySlots} ${formatProgressPercent(ratio)}`;
}
exports.PMC_LEVEL_CAP = 50000;
exports.PMC_PRESTIGE_LEVEL_REQUIREMENT = 20000;
exports.PMC_PRESTIGE_CAP = 10;
exports.PMC_TIER_MILESTONES = [
    { level: 1000, badge: "🛡️", label: "Iron Vanguard", bonusScalar: 0.004 },
    { level: 4000, badge: "⚔️", label: "Steel Warlord", bonusScalar: 0.009 },
    { level: 8000, badge: "👑", label: "Apex Sovereign", bonusScalar: 0.015 },
    { level: 12000, badge: "🔥", label: "Cataclysm Marshal", bonusScalar: 0.023 },
    { level: 20000, badge: "🌌", label: "Mythic Overlord", bonusScalar: 0.034 },
    { level: 25000, badge: "🌀", label: "Void Commander", bonusScalar: 0.039 },
    { level: 30000, badge: "💠", label: "Rift General", bonusScalar: 0.044 },
    { level: 35000, badge: "🗿", label: "Eternal Warden", bonusScalar: 0.049 },
    { level: 40000, badge: "☄️", label: "Astral Conqueror", bonusScalar: 0.054 },
    { level: 45000, badge: "🔱", label: "Paragon Prime", bonusScalar: 0.059 },
    { level: 50000, badge: "✨", label: "Ascendant Legend", bonusScalar: 0.064 }
];
exports.PMC_PRESTIGE_TIERS = [
    { rank: 0, numeral: "0", label: "Unprestiged", badge: "🐻‍❄️🎅" },
    { rank: 1, numeral: "I", label: "Veteran", badge: "🎖️" },
    { rank: 2, numeral: "II", label: "Elite Veteran", badge: "⚔️" },
    { rank: 3, numeral: "III", label: "Vanguard", badge: "🛡️" },
    { rank: 4, numeral: "IV", label: "Warlord", badge: "🔥" },
    { rank: 5, numeral: "V", label: "Mythic", badge: "💎" },
    { rank: 6, numeral: "VI", label: "Voidforged", badge: "🌀" },
    { rank: 7, numeral: "VII", label: "Star Marshal", badge: "☄️" },
    { rank: 8, numeral: "VIII", label: "Eternal", badge: "🌠" },
    { rank: 9, numeral: "IX", label: "Transcendent", badge: "🔱" },
    { rank: 10, numeral: "X", label: "Celestial", badge: "🌌" }
];
function getPmcPrestigeTier(prestige) {
    const rank = Math.max(0, Math.min(exports.PMC_PRESTIGE_CAP, Math.floor(prestige || 0)));
    return exports.PMC_PRESTIGE_TIERS[rank] || exports.PMC_PRESTIGE_TIERS[0];
}
function getPmcPrestigeBonuses(prestige) {
    const rank = getPmcPrestigeTier(prestige).rank;
    return {
        successBonus: rank * 0.0015,
        tokenBonus: rank * 0.003,
        defenseBonus: rank * 0.002,
        xpBonus: rank * 0.015
    };
}
exports.PMC_LEVEL_THRESHOLDS = (() => {
    const thresholds = [];
    let total = 0;
    for (let level = 1; level <= exports.PMC_LEVEL_CAP; level++) {
        const scaledCore = 200 + Math.floor(level * 7.5) + Math.floor(Math.pow(level, 1.25) * 1.85);
        const tierPressure = (level > 1000 ? 900 + Math.floor(Math.pow(level - 1000, 1.08) * 2.8) : 0)
            + (level > 4000 ? 1800 + Math.floor(Math.pow(level - 4000, 1.14) * 3.9) : 0)
            + (level > 8000 ? 4200 + Math.floor(Math.pow(level - 8000, 1.22) * 6.6) : 0)
            + (level > 12000 ? 7000 + Math.floor(Math.pow(level - 12000, 1.28) * 8.2) : 0);
        const overlevel = Math.max(0, level - exports.PMC_PRESTIGE_LEVEL_REQUIREMENT);
        const requirement = overlevel > 0
            ? 250000 + (overlevel * 25)
            : scaledCore + tierPressure;
        total += requirement;
        thresholds.push(total);
    }
    return thresholds;
})();
function getPmcTierForLevel(level) {
    const lv = Math.max(0, Math.floor(level));
    let current = null;
    for (const tier of exports.PMC_TIER_MILESTONES) {
        if (lv >= tier.level)
            current = tier;
        else
            break;
    }
    return current;
}
function getPmcLevel(pmcXP) {
    const value = Math.max(0, Math.floor(pmcXP));
    let lower = 0;
    let upper = exports.PMC_LEVEL_THRESHOLDS.length;
    while (lower < upper) {
        const middle = Math.floor((lower + upper) / 2);
        if (value >= exports.PMC_LEVEL_THRESHOLDS[middle])
            lower = middle + 1;
        else
            upper = middle;
    }
    return lower;
}
function getPmcProgress(pmcXP) {
    const xp = Math.max(0, Math.floor(pmcXP));
    const level = getPmcLevel(xp);
    const capped = level >= exports.PMC_LEVEL_CAP;
    const currentThreshold = level <= 0 ? 0 : exports.PMC_LEVEL_THRESHOLDS[level - 1] || 0;
    const nextThreshold = capped ? currentThreshold : (exports.PMC_LEVEL_THRESHOLDS[level] || currentThreshold);
    const span = Math.max(1, nextThreshold - currentThreshold);
    const intoLevel = capped ? 0 : Math.max(0, xp - currentThreshold);
    const needForNext = capped ? 0 : Math.max(0, nextThreshold - xp);
    const progressPct = capped ? 100 : Math.round(Math.max(0, Math.min(1, intoLevel / span)) * 100);
    return {
        level,
        capped,
        currentThreshold,
        nextThreshold,
        progressPct,
        intoLevel,
        needForNext
    };
}
function pmcBar(pmcXP) {
    const p = getPmcProgress(pmcXP);
    const width = 16;
    const filled = p.capped ? width : Math.round((p.progressPct / 100) * width);
    const solid = "🟩".repeat(filled);
    const open = "⬛".repeat(Math.max(0, width - filled));
    return `${solid}${open} ${p.progressPct}%`;
}
function getPmcBuffs(level, prestige = 0) {
    const lv = Math.max(0, Math.min(exports.PMC_LEVEL_CAP, Math.floor(level)));
    const progress = Math.max(0, Math.min(1, lv / exports.PMC_PRESTIGE_LEVEL_REQUIREMENT));
    const progressionScale = Math.pow(progress, 0.74);
    const tier = getPmcTierForLevel(lv);
    const tierBonus = tier?.bonusScalar || 0;
    const prestigeBonuses = getPmcPrestigeBonuses(prestige);
    return {
        successBonus: Math.min(0.15, (0.052 * progressionScale) + tierBonus + prestigeBonuses.successBonus),
        tokenBonus: Math.min(0.15, (0.044 * progressionScale) + (tierBonus * 0.9) + prestigeBonuses.tokenBonus),
        defenseBonus: Math.min(0.125, (0.04 * progressionScale) + (tierBonus * 0.85) + prestigeBonuses.defenseBonus),
        xpBonus: Math.min(0.3, (0.048 * progressionScale) + (tierBonus * 0.75) + prestigeBonuses.xpBonus)
    };
}
function getPmcBuffsForXP(pmcXP, prestige = 0) {
    return getPmcBuffs(getPmcLevel(pmcXP), prestige);
}
function getPmcPrestigePreview(xp, prestige) {
    const level = getPmcLevel(xp);
    const capped = prestige >= exports.PMC_PRESTIGE_CAP;
    const nextPrestige = Math.min(exports.PMC_PRESTIGE_CAP, prestige + 1);
    return {
        level,
        capped,
        eligible: !capped && level >= exports.PMC_PRESTIGE_LEVEL_REQUIREMENT,
        xpRemaining: capped ? 0 : Math.max(0, exports.PMC_LEVEL_THRESHOLDS[exports.PMC_PRESTIGE_LEVEL_REQUIREMENT - 1] - xp),
        nextTier: getPmcPrestigeTier(nextPrestige),
        currentBonuses: getPmcPrestigeBonuses(prestige),
        nextBonuses: getPmcPrestigeBonuses(nextPrestige),
        currentBuffs: getPmcBuffs(level, prestige),
        resetBuffs: getPmcBuffs(0, nextPrestige)
    };
}
function performPmcPrestige(userId, expectedPrestige) {
    const user = ensureUser(userId);
    const currentPrestige = Math.max(0, Math.floor(user.pmcPrestige || 0));
    if (expectedPrestige !== undefined && expectedPrestige !== currentPrestige)
        return { error: "This prestige confirmation is out of date. Open your PMC profile for a fresh preview." };
    if (currentPrestige >= exports.PMC_PRESTIGE_CAP)
        return { error: "Maximum PMC Prestige X has already been achieved." };
    if (getPmcLevel(user.pmcXP) < exports.PMC_PRESTIGE_LEVEL_REQUIREMENT) {
        return { error: `PMC Level ${exports.PMC_PRESTIGE_LEVEL_REQUIREMENT.toLocaleString()} is required to prestige.` };
    }
    user.pmcPrestige = currentPrestige + 1;
    user.pmcXP = 0;
    user.rxp = 0;
    const tier = getPmcPrestigeTier(user.pmcPrestige);
    const follower = ensureSirGruFollower(user);
    user.pmcPrestigePerks = Array.from(new Set([...user.pmcPrestigePerks, `prestige_${user.pmcPrestige}_raid_mastery`]));
    user.achievements.push(`${tier.badge} PMC Prestige ${tier.numeral}: ${tier.label}`);
    if (follower && !user.achievements.includes("Sir Gru joined your PMC as a Prestige I follower.")) {
        user.achievements.push("Sir Gru joined your PMC as a Prestige I follower.");
    }
    savePoints();
    return { prestige: user.pmcPrestige, tier };
}
function getRandomInt(min, max) {
    const lo = Math.ceil(min);
    const hi = Math.floor(max);
    return Math.floor(Math.random() * (hi - lo + 1)) + lo;
}
function getInventoryCount(userId, itemId) {
    const user = ensureUser(userId);
    return user.inventory[itemId] || 0;
}
function addInventoryItem(userId, itemId, qty) {
    if (!Number.isSafeInteger(qty) || qty < 0)
        throw new Error("Inventory quantity must be a non-negative whole number.");
    const user = ensureUser(userId);
    const total = (user.inventory[itemId] || 0) + qty;
    if (!Number.isSafeInteger(total))
        throw new Error("Inventory quantity exceeds the supported safe range.");
    user.inventory[itemId] = total;
    savePoints();
    return user.inventory[itemId];
}
function removeInventoryItem(userId, itemId, qty) {
    if (!Number.isSafeInteger(qty) || qty < 0)
        throw new Error("Inventory quantity must be a non-negative whole number.");
    const user = ensureUser(userId);
    const next = (user.inventory[itemId] || 0) - qty;
    if (next <= 0) {
        delete user.inventory[itemId];
        savePoints();
        return 0;
    }
    user.inventory[itemId] = next;
    savePoints();
    return next;
}
function recordGameResult(userId, game, outcome, bet, payout, roundId) {
    const user = ensureUser(userId);
    if (roundId) {
        if (!/^[0-9a-z-]{1,64}$/i.test(roundId))
            throw new Error("Invalid casino round receipt.");
        if (user.settledCasinoRoundIds?.includes(roundId))
            throw new Error("This casino round has already been settled.");
    }
    const entry = user.gameStats[game] || defaultGameStatEntry();
    entry.played += 1;
    if (outcome === "win")
        entry.wins += 1;
    else if (outcome === "loss")
        entry.losses += 1;
    else
        entry.pushes += 1;
    const cleanBet = Math.max(0, Math.floor(bet));
    const cleanPayout = Math.max(0, Math.floor(payout));
    entry.wagered += cleanBet;
    entry.payout += cleanPayout;
    entry.net += cleanPayout - cleanBet;
    user.gameStats[game] = entry;
    if (game !== "raid") {
        const net = cleanPayout - cleanBet;
        const history = Array.isArray(user.casinoHistory) ? user.casinoHistory : [];
        user.casinoHistory = [...history, { ...(roundId ? { id: roundId } : {}), timestamp: Date.now(), game, outcome, bet: cleanBet, payout: cleanPayout }].slice(-50);
        if (roundId)
            user.settledCasinoRoundIds = [...(user.settledCasinoRoundIds || []), roundId].slice(-500);
        const records = user.casinoRecords || { biggestWin: 0, biggestPayout: 0, biggestBet: 0 };
        user.casinoRecords = {
            biggestWin: Math.max(records.biggestWin, net),
            biggestPayout: Math.max(records.biggestPayout, cleanPayout),
            biggestBet: Math.max(records.biggestBet, cleanBet)
        };
        user.casinoJackpotContribution += Math.max(0, Math.floor(cleanBet * 0.01));
        user.casinoXP += Math.max(1, Math.floor(cleanBet / 10)) + (outcome === "win" ? 8 : 0);
        user.casinoVipLevel = Math.min(10, Math.floor(user.casinoXP / 5000));
        if (outcome === "win") {
            user.casinoStreak += 1;
            user.casinoBestStreak = Math.max(user.casinoBestStreak, user.casinoStreak);
        }
        else if (outcome === "loss") {
            user.casinoStreak = 0;
            const day = new Date().toISOString().slice(0, 10);
            if (user.casinoLossDay !== day) {
                user.casinoLossDay = day;
                user.casinoLossToday = 0;
            }
            user.casinoLossToday += Math.max(0, -net);
        }
        if (entry.played === 1)
            user.casinoAchievements.push(`🎰 First ${game} session`);
        if (user.casinoStreak > 0 && user.casinoStreak % 10 === 0)
            user.casinoAchievements.push(`🔥 Casino win streak ${user.casinoStreak}`);
        grantProgressAchievements(user);
    }
    savePoints();
    return entry;
}
function getCasinoVipTier(userId) {
    const user = ensureUser(userId);
    const level = Math.min(10, Math.max(0, Math.floor(user.casinoVipLevel || 0)));
    const labels = ["Visitor", "Bronze", "Silver", "Gold", "Platinum", "Diamond", "Obsidian", "Apex", "Mythic", "Royal", "House Legend"];
    return { level, label: labels[level], xpToNext: level >= 10 ? 0 : Math.max(0, ((level + 1) * 5000) - user.casinoXP) };
}
function getCasinoSessionSummary(userId, now = Date.now()) {
    const history = [...(ensureUser(userId).casinoHistory || [])].sort((a, b) => a.timestamp - b.timestamp);
    if (!history.length || now - history[history.length - 1].timestamp > 60 * 60000) {
        return { rounds: 0, wagered: 0, payout: 0, net: 0, wins: 0, losses: 0, pushes: 0, startedAt: 0, endedAt: 0 };
    }
    const recent = history.length ? [history[history.length - 1]] : [];
    for (let index = history.length - 2; index >= 0 && recent.length; index--) {
        if (recent[0].timestamp - history[index].timestamp > 30 * 60000)
            break;
        recent.unshift(history[index]);
    }
    return recent.reduce((summary, round) => ({
        rounds: summary.rounds + 1,
        wagered: summary.wagered + round.bet,
        payout: summary.payout + round.payout,
        net: summary.net + round.payout - round.bet,
        wins: summary.wins + (round.outcome === "win" ? 1 : 0),
        losses: summary.losses + (round.outcome === "loss" ? 1 : 0),
        pushes: summary.pushes + (round.outcome === "push" ? 1 : 0),
        startedAt: summary.startedAt || round.timestamp,
        endedAt: round.timestamp
    }), { rounds: 0, wagered: 0, payout: 0, net: 0, wins: 0, losses: 0, pushes: 0, startedAt: 0, endedAt: 0 });
}
function getCasinoResponsiblePlayStatus(userId, now = Date.now()) {
    const user = ensureUser(userId);
    const day = new Date(now).toISOString().slice(0, 10);
    const lossUsed = user.casinoLossDay === day ? Math.max(0, user.casinoLossToday) : 0;
    return {
        maxBet: user.casinoLimits.maxBet,
        dailyLossLimit: user.casinoLimits.dailyLossLimit,
        lossUsed,
        lossRemaining: user.casinoLimits.dailyLossLimit === null
            ? null : Math.max(0, user.casinoLimits.dailyLossLimit - lossUsed)
    };
}
function setCasinoResponsibleLimits(userId, input) {
    return withCasinoTransaction(userId, user => {
        if (input.maxBet !== undefined) {
            if (input.maxBet !== null && (!Number.isSafeInteger(input.maxBet) || input.maxBet < exports.MIN_CASINO_LIMIT)) {
                throw new Error(`Maximum wager must be a whole number of at least ${exports.MIN_CASINO_LIMIT} or left blank.`);
            }
            user.casinoLimits.maxBet = input.maxBet;
        }
        if (input.dailyLossLimit !== undefined) {
            if (input.dailyLossLimit !== null && (!Number.isSafeInteger(input.dailyLossLimit)
                || input.dailyLossLimit < exports.MIN_CASINO_LIMIT)) {
                throw new Error(`Daily loss limit must be a whole number of at least ${exports.MIN_CASINO_LIMIT} or left blank.`);
            }
            user.casinoLimits.dailyLossLimit = input.dailyLossLimit;
        }
        return { ...user.casinoLimits };
    });
}
function getCasinoJackpotAccounting() {
    let contributed = 0;
    let contributors = 0;
    for (const user of Object.values(exports.points)) {
        const amount = Math.max(0, Math.floor(user.casinoJackpotContribution || 0));
        if (amount > 0)
            contributors++;
        contributed = Math.min(Number.MAX_SAFE_INTEGER, contributed + amount);
    }
    return { contributed, contributors, awards: 0, reserve: contributed };
}
function claimCasinoDaily(userId) {
    const user = ensureUser(userId);
    const now = Date.now();
    if (now - user.casinoDailyClaimedAt < 24 * 60 * 60 * 1000)
        return { error: "Daily casino reward is still recharging." };
    user.casinoDailyClaimedAt = now;
    user.casinoStreak += 1;
    user.casinoBestStreak = Math.max(user.casinoBestStreak, user.casinoStreak);
    const reward = 40 + Math.min(300, user.casinoStreak * 12) + user.casinoVipLevel * 15;
    user.fnTokens += reward;
    savePoints();
    return { reward, streak: user.casinoStreak };
}
function getGameStatsSummary(userId) {
    const user = ensureUser(userId);
    const raid = user.gameStats.raid || defaultGameStatEntry();
    let totalPlayed = 0;
    let wins = 0;
    let losses = 0;
    let pushes = 0;
    let wagered = 0;
    let payout = 0;
    let net = 0;
    let casinoPlayed = 0;
    for (const key of exports.GAME_STAT_KEYS) {
        const entry = user.gameStats[key] || defaultGameStatEntry();
        totalPlayed += entry.played;
        wins += entry.wins;
        losses += entry.losses;
        pushes += entry.pushes;
        wagered += entry.wagered;
        payout += entry.payout;
        net += entry.net;
        if (key !== "raid")
            casinoPlayed += entry.played;
    }
    return { totalPlayed, wins, losses, pushes, wagered, payout, net, raid, casinoPlayed };
}
function getBossProgressEntry(userId, bossName) {
    const user = ensureUser(userId);
    const existing = user.bossProgress[bossName];
    const normalized = {
        encounters: Math.max(0, Math.floor(existing?.encounters || 0)),
        kills: Math.max(0, Math.floor(existing?.kills || 0)),
        currentStreak: Math.max(0, Math.floor(existing?.currentStreak || 0)),
        bestStreak: Math.max(0, Math.floor(existing?.bestStreak || 0)),
        intelLevel: Math.max(0, Math.min(5, Math.floor(existing?.intelLevel || 0))),
        heartUpgradeLevel: Math.max(0, Math.min(3, Math.floor(existing?.heartUpgradeLevel || 0))),
        alternateFormUnlocked: Boolean(existing?.alternateFormUnlocked)
    };
    user.bossProgress[bossName] = normalized;
    return normalized;
}
function recordBossProgress(userId, bossName, defeated) {
    const entry = getBossProgressEntry(userId, bossName);
    entry.encounters += 1;
    entry.intelLevel = Math.min(5, Math.floor(entry.encounters / 2));
    if (defeated) {
        entry.kills += 1;
        entry.currentStreak += 1;
        entry.bestStreak = Math.max(entry.bestStreak, entry.currentStreak);
        entry.heartUpgradeLevel = Math.min(3, Math.floor(entry.kills / 3));
        entry.alternateFormUnlocked = entry.kills >= 5;
    }
    else {
        entry.currentStreak = 0;
    }
    return entry;
}
function getPmcMasteryLevel(pmcXP) {
    const capXp = exports.PMC_LEVEL_THRESHOLDS[exports.PMC_LEVEL_CAP - 1] || 0;
    return Math.max(0, Math.floor(Math.max(0, pmcXP - capXp) / 1000000));
}
function applyPmcMilestoneRewards(userId) {
    const user = ensureUser(userId);
    const level = getPmcLevel(user.pmcXP);
    const claimed = [];
    const previous = Math.max(0, Math.floor(user.pmcMasteryLevel || 0));
    const currentMastery = getPmcMasteryLevel(user.pmcXP);
    for (let milestone = 1000; milestone <= level; milestone += 1000) {
        const marker = `PMC Milestone ${milestone}`;
        if (user.pmcMilestonesClaimed.includes(milestone))
            continue;
        user.achievements.push(`${milestone >= exports.PMC_LEVEL_CAP ? "🌌" : "🏅"} ${marker} secured`);
        user.inventory.upgrade_core = (user.inventory.upgrade_core || 0) + (milestone % 5000 === 0 ? 2 : 1);
        user.pmcMilestonesClaimed.push(milestone);
        claimed.push(milestone);
    }
    if (currentMastery > previous) {
        for (let mastery = previous + 1; mastery <= currentMastery; mastery++) {
            user.achievements.push(`✦ Post-Cap Mastery ${mastery} achieved`);
            user.inventory.upgrade_core = (user.inventory.upgrade_core || 0) + 2;
        }
        user.pmcMasteryLevel = currentMastery;
    }
    if (claimed.length || currentMastery > previous)
        savePoints();
    return { claimed, masteryLevel: currentMastery };
}
function getSirGruUnlockedAbilities(follower) {
    if (!follower)
        return [];
    const level = getSirGruProgress(follower).level;
    return exports.SIR_GRU_ABILITIES.filter(ability => level >= ability.level);
}
function rollSirGruRaidAssist(follower, input) {
    const unlockedAbilities = getSirGruUnlockedAbilities(follower);
    const triggeredAbilities = [];
    const random = input.random || Math.random;
    let successBonus = 0;
    let tokenBonus = 0;
    let defenseBonus = 0;
    let xpBonus = 0;
    let bossKillBonus = 0;
    let bonusLootRolls = 0;
    let flatFailureMitigation = 0;
    const hasAbility = (name) => unlockedAbilities.some(ability => ability.name === name);
    if (hasAbility("Scout Ahead")) {
        successBonus += 0.004;
        triggeredAbilities.push("Scout Ahead: safer route marked");
    }
    if (hasAbility("Ammo Runner") && input.success === true && random() < 0.16) {
        tokenBonus += 0.035;
        triggeredAbilities.push("Ammo Runner: bonus munitions sold");
    }
    if (hasAbility("Guardian Intercept") && input.success === false) {
        defenseBonus += 0.018;
        flatFailureMitigation += Math.max(1, Math.floor(input.bet * 0.04));
        triggeredAbilities.push("Guardian Intercept: extraction loss reduced");
    }
    if (hasAbility("Boss Mark") && input.bossSpawned) {
        bossKillBonus += 0.022;
        triggeredAbilities.push("Boss Mark: weak point called out");
    }
    if (hasAbility("Cache Sniffer") && input.success && random() < 0.2) {
        bonusLootRolls += 1;
        triggeredAbilities.push("Cache Sniffer: extra cache located");
    }
    if (hasAbility("Gru's Last Stand")) {
        successBonus += 0.006;
        tokenBonus += input.success === true ? 0.02 : 0;
        defenseBonus += 0.012;
        xpBonus += 0.025;
        bossKillBonus += input.bossSpawned ? 0.014 : 0;
        bonusLootRolls += input.success === true ? 1 : 0;
        triggeredAbilities.push("Gru's Last Stand: max-level perk active");
    }
    return { unlockedAbilities, triggeredAbilities, successBonus, tokenBonus, defenseBonus, xpBonus, bossKillBonus, bonusLootRolls, flatFailureMitigation };
}
