import fs from "fs-extra";
import path from "path";
import { getJsonSaveHealth, queueJsonWrite, readJsonSnapshot, writeJsonSnapshotSync } from "./runtime/jsonPersistence";
import { OWNER_VALUE_FIELDS, previewOwnerValue, type OwnerValueChange } from "./game/ownerControls";
import {
    getAchievementPointValue, getNewExtendedAchievements, getNewProgressAchievements,
    type AchievementMetrics, type ProgressAchievement
} from "./game/achievements";
import { isXpCrateReward, type XpCrateReward } from "./game/xpCrates";
import { normalizeCheckpointProfile, type CheckpointProfile } from "./game/checkpointRating";
import {
    BOT_OWNER_BADGE_ID, defaultCosmeticState, defaultProfilePreferences, getCosmetic, grantEngagementCosmetics, normalizeCosmeticState, normalizeProfilePreferences,
    type CosmeticState, type ProfilePreferences
} from "./game/cosmetics";
import { BOT_OWNER_USER_ID } from "./bot/core/config";
import {
    defaultPlayerIdentity, normalizePlayerIdentity, type PlayerIdentityState
} from "./game/profileIdentity";
import {
    awardAchievementPoints, defaultPlayerProgression, normalizePlayerProgression, type PlayerProgressionState
} from "./game/playerProgression";
import {
    defaultInventoryMetadata, grantUniversalReward, normalizeInventoryMetadata, type InventoryMetadataState
} from "./game/universalInventory";
import type { BlackjackRound } from "./game/blackjack";
import type { ClanBankState, PersonalRaidState } from "./game/bankingTypes";

export const MIN_CASINO_LIMIT = 1;
const xpHighWaterFile = path.resolve(__dirname, "../src/data/xp-high-water.json");

export type XpHighWaterEntry = { xp: number; updatedAt: number };
export type XpHighWaterSnapshot = { version: 1; users: Record<string, XpHighWaterEntry> };

export type UserState = {
    ownerValueChanges?: OwnerValueChange[];
    modPoints: number;
    xp: number;
    rxp: number;
    pmcXP: number;
    pmcRaids: number;
    pmcRaidWins: number;
    pmcBossKills: number;
    pmcPrestige: number;
    pmcMasteryLevel: number;
    pmcPrestigePerks: string[];
    pmcMilestonesClaimed: number[];
    followers: Record<string, FollowerState>;
    pmcCallsign: string;
    pmcBanner: string;
    lastXP: number;
    prestige: number;
    lastDaily: number;
    latestXpCrate: XpCrateReward | null;
    checkpointProfile: CheckpointProfile | null;
    cosmetics: CosmeticState;
    identity: PlayerIdentityState;
    progression: PlayerProgressionState;
    preferences: ProfilePreferences;
    dailyStreak: number;
    achievements: string[];
    achievementIds: string[];
    achievementTitleId: string | null;
    voiceMinutes: number;
    bossHeartClaims: string[];
    fnTokens: number;
    bankTokens: number;
    bankUpdatedAt: number;
    bankRaids?: Record<string, PersonalRaidState>;
    selectedCharacter: string | null;
    mapReputation: Record<string, MapReputationEntry>;
    bossProgress: Record<string, BossProgressEntry>;
    gearDurability: Record<string, number>;
    insuredGear: Record<string, number>;
    gearLoadouts: Record<string, { weaponId: string | null; armorId: string | null; ammoId: string | null }>;
    ammo: Record<string, number>;
    vendorReputation: number;
    casinoXP: number;
    casinoStreak: number;
    casinoBestStreak: number;
    casinoVipLevel: number;
    casinoDailyClaimedAt: number;
    casinoLossDay: string;
    casinoLossToday: number;
    casinoJackpotContribution: number;
    casinoLimits: { maxBet: number | null; dailyLossLimit: number | null };
    settledCasinoRoundIds?: string[];
    casinoAchievements: string[];
    blackjackRound?: BlackjackRound | null;
    casinoHistory?: Array<{ id?: string; timestamp: number; game: Exclude<GameStatKey, "raid">; outcome: "win" | "loss" | "push"; bet: number; payout: number }>;
    casinoRecords?: { biggestWin: number; biggestPayout: number; biggestBet: number };
    xpRoleUnlocks: Array<{ xp: number; roleName: string; roleId: string; unlockedAt: number }>;
    raidHistory: Array<{
        timestamp: number;
        tension: string;
        map?: string;
        mapKey?: string;
        condition?: string;
        approach?: string;
        extractionRoute?: string;
        branchDecision?: string;
        mapEvent?: string;
        bet: number;
        success: boolean;
        rewardTokens: number;
        net: number;
        rxpGain: number;
        bossSpawned?: boolean;
        bossDefeated?: boolean;
        bossName?: string;
        bossTraits?: string[];
        bossPhasesReached?: number;
        bossPhaseCount?: number;
        bossBonusXp?: number;
        mapReputationGain?: number;
        mapReputationPoints?: number;
        loot: Array<{ id: string; qty: number }>;
        successChance: number;
    }>;
    lastRaid: number;
    inventory: Record<string, number>;
    inventoryMeta: InventoryMetadataState;
    gameStats: Record<GameStatKey, GameStatEntry>;
};

export type FollowerState = {
    id: string;
    name: string;
    level: number;
    xp: number;
    unlockedAt: number;
    raids: number;
    bossAssists: number;
    maxPerkUnlocked: boolean;
    supportRole?: FollowerSupportRole;
};

export type SirGruAbility = { level: number; name: string; desc: string };

export const FOLLOWER_SUPPORT_ROLES = {
    balanced: { label: "Balanced", description: "Standard support across all raid bonuses." },
    scout: { label: "Scout", description: "25% stronger follower extraction bonus; 25% less follower token bonus." },
    guardian: { label: "Guardian", description: "25% stronger follower mitigation; 25% less follower boss bonus." },
    quartermaster: { label: "Quartermaster", description: "25% stronger follower token bonus; 25% less follower extraction bonus." }
} as const;
export type FollowerSupportRole = keyof typeof FOLLOWER_SUPPORT_ROLES;

export function getFollowerSupportRole(follower: FollowerState | undefined): FollowerSupportRole {
    return follower?.supportRole && Object.prototype.hasOwnProperty.call(FOLLOWER_SUPPORT_ROLES, follower.supportRole) ? follower.supportRole : "balanced";
}

export type SirGruRaidAssist = {
    unlockedAbilities: SirGruAbility[];
    triggeredAbilities: string[];
    successBonus: number;
    tokenBonus: number;
    defenseBonus: number;
    xpBonus: number;
    bossKillBonus: number;
    bonusLootRolls: number;
    flatFailureMitigation: number;
};

export type MapReputationEntry = {
    points: number;
    raids: number;
    extracts: number;
    bossEncounters: number;
    bossKills: number;
    lastRaidAt: number;
};

export type BossProgressEntry = {
    encounters: number;
    kills: number;
    currentStreak: number;
    bestStreak: number;
    intelLevel: number;
    heartUpgradeLevel: number;
    alternateFormUnlocked: boolean;
};

export type GameStatKey = "raid" | "dice" | "roulette" | "blackjack" | "crash" | "magicslots" | "coinflip" | "baccarat" | "hilo" | "keno";

export type GameStatEntry = {
    played: number;
    wins: number;
    losses: number;
    pushes: number;
    wagered: number;
    payout: number;
    net: number;
};

export const GAME_STAT_KEYS: GameStatKey[] = [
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

export const SIR_GRU_FOLLOWER_ID = "sir_gru";
export const SIR_GRU_MAX_LEVEL = 100;
export const SIR_GRU_ABILITIES: SirGruAbility[] = [
    { level: 1, name: "Scout Ahead", desc: "Sir Gru marks safer lanes for a small raid success boost." },
    { level: 15, name: "Ammo Runner", desc: "Successful raids can gain extra token yield from recovered munitions." },
    { level: 30, name: "Guardian Intercept", desc: "Failed raids receive extra mitigation when Sir Gru pulls the team out." },
    { level: 50, name: "Boss Mark", desc: "Boss encounters gain a higher takedown chance." },
    { level: 75, name: "Cache Sniffer", desc: "Successful raids can gain an additional loot roll." },
    { level: 100, name: "Gru's Last Stand", desc: "Max-level Sir Gru improves every raid bonus and always adds an extra cache roll on success." }
];

export function getSirGruLevelXp(level: number): number {
    const safeLevel = Math.max(1, Math.min(SIR_GRU_MAX_LEVEL, Math.floor(level)));
    return Math.floor(Math.pow(safeLevel - 1, 2) * 40);
}

export function getSirGruLevelFromXp(xp: number): number {
    const safeXp = Math.max(0, Math.floor(xp));
    return Math.min(SIR_GRU_MAX_LEVEL, 1 + Math.floor(Math.sqrt(safeXp / 40)));
}

export function getSirGruProgress(follower: FollowerState): { level: number; xp: number; currentThreshold: number; nextThreshold: number; intoLevel: number; needForNext: number; capped: boolean } {
    const xp = Math.max(0, Math.floor(follower.xp || 0));
    const level = getSirGruLevelFromXp(xp);
    const currentThreshold = getSirGruLevelXp(level);
    const capped = level >= SIR_GRU_MAX_LEVEL;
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

export function getSirGruStats(level: number): { scouting: number; firepower: number; guard: number; loyalty: number } {
    const safeLevel = Math.max(1, Math.min(SIR_GRU_MAX_LEVEL, Math.floor(level)));
    return {
        scouting: 4 + Math.floor(safeLevel * 0.55),
        firepower: 3 + Math.floor(safeLevel * 0.5),
        guard: 3 + Math.floor(safeLevel * 0.45),
        loyalty: 5 + Math.floor(safeLevel * 0.6)
    };
}

export function getSirGruRaidBonuses(follower: FollowerState | undefined): { successBonus: number; tokenBonus: number; defenseBonus: number; xpBonus: number; bossKillBonus: number; maxPerkActive: boolean } {
    if (!follower) return { successBonus: 0, tokenBonus: 0, defenseBonus: 0, xpBonus: 0, bossKillBonus: 0, maxPerkActive: false };
    const level = getSirGruProgress(follower).level;
    const scale = level / SIR_GRU_MAX_LEVEL;
    const maxPerkActive = level >= SIR_GRU_MAX_LEVEL;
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

export function ensureSirGruFollower(user: UserState, now = Date.now()): FollowerState | null {
    if ((user.pmcPrestige || 0) < 1) return null;
    if (!user.followers || typeof user.followers !== "object") user.followers = {};
    const existing = user.followers[SIR_GRU_FOLLOWER_ID];
    if (existing) {
        existing.id = SIR_GRU_FOLLOWER_ID;
        existing.name = "Sir Gru";
        existing.xp = Math.max(0, Math.floor(existing.xp || 0));
        existing.level = getSirGruLevelFromXp(existing.xp);
        existing.unlockedAt = Math.max(0, Math.floor(existing.unlockedAt || now));
        existing.raids = Math.max(0, Math.floor(existing.raids || 0));
        existing.bossAssists = Math.max(0, Math.floor(existing.bossAssists || 0));
        existing.maxPerkUnlocked = existing.maxPerkUnlocked || existing.level >= SIR_GRU_MAX_LEVEL;
        existing.supportRole = getFollowerSupportRole(existing);
        return existing;
    }
    user.followers[SIR_GRU_FOLLOWER_ID] = {
        id: SIR_GRU_FOLLOWER_ID,
        name: "Sir Gru",
        level: 1,
        xp: 0,
        unlockedAt: now,
        raids: 0,
        bossAssists: 0,
        maxPerkUnlocked: false
    };
    return user.followers[SIR_GRU_FOLLOWER_ID];
}

export function awardSirGruRaidXp(user: UserState, input: { success: boolean; bossSpawned: boolean; bossDefeated: boolean; tension: string; mapDifficulty: string }): { follower: FollowerState | null; xpGained: number; levelBefore: number; levelAfter: number; maxPerkUnlocked: boolean } {
    const follower = ensureSirGruFollower(user);
    if (!follower) return { follower: null, xpGained: 0, levelBefore: 0, levelAfter: 0, maxPerkUnlocked: false };
    const before = getSirGruProgress(follower).level;
    const difficultyBonus = input.mapDifficulty === "Cataclysmic" ? 5 : input.mapDifficulty === "Brutal" ? 4 : input.mapDifficulty === "Elite" ? 3 : input.mapDifficulty === "Hard" ? 2 : 1;
    const tensionBonus = input.tension === "high" ? 4 : input.tension === "medium" ? 2 : 0;
    const xpGained = 8 + difficultyBonus + tensionBonus + (input.success ? 5 : 1) + (input.bossSpawned ? 4 : 0) + (input.bossDefeated ? 12 : 0);
    follower.xp = Math.max(0, Math.floor(follower.xp + xpGained));
    follower.raids += 1;
    if (input.bossDefeated) follower.bossAssists += 1;
    follower.level = getSirGruLevelFromXp(follower.xp);
    const maxPerkUnlocked = !follower.maxPerkUnlocked && follower.level >= SIR_GRU_MAX_LEVEL;
    if (maxPerkUnlocked) follower.maxPerkUnlocked = true;
    return { follower, xpGained, levelBefore: before, levelAfter: follower.level, maxPerkUnlocked };
}

function defaultGameStatEntry(): GameStatEntry {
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

function defaultGameStats(): Record<GameStatKey, GameStatEntry> {
    const stats = {} as Record<GameStatKey, GameStatEntry>;
    for (const key of GAME_STAT_KEYS) {
        stats[key] = defaultGameStatEntry();
    }
    return stats;
}

type PointsFileShape = {
    users: Record<string, UserState>;
    clanBanks: Record<string, ClanBankState>;
};

const pointsFile = path.resolve(__dirname, "../src/data/points.json");
const pointsBackupFile = `${pointsFile}.bak`;
const anomalyLogFile = path.resolve(__dirname, "../src/data/anomalies.jsonl");
const TOKEN_SPIKE_THRESHOLD = Math.max(1, Number(process.env.TOKEN_SPIKE_THRESHOLD || 25000));
const XP_SPIKE_THRESHOLD = Math.max(1, Number(process.env.XP_SPIKE_THRESHOLD || 5000));
const ANOMALY_COOLDOWN_MS = Math.max(5000, Number(process.env.ANOMALY_COOLDOWN_MS || 60000));
const ANOMALY_RETENTION_MS = Math.max(60 * 60 * 1000, ANOMALY_COOLDOWN_MS * 8);
const anomalyLastLogged = new Map<string, number>();

function shouldLogAnomaly(key: string): boolean {
    const now = Date.now();
    for (const [entryKey, ts] of anomalyLastLogged.entries()) {
        if (now - ts > ANOMALY_RETENTION_MS) anomalyLastLogged.delete(entryKey);
    }
    const last = anomalyLastLogged.get(key) || 0;
    if (now - last < ANOMALY_COOLDOWN_MS) return false;
    anomalyLastLogged.set(key, now);
    return true;
}

function appendAnomalyEvent(type: string, payload: Record<string, unknown>): void {
    try {
        fs.ensureDirSync(path.dirname(anomalyLogFile));
        const line = JSON.stringify({ ts: new Date().toISOString(), type, ...payload });
        fs.appendFileSync(anomalyLogFile, `${line}\n`, "utf8");
    } catch (error) {
        console.error("[persistence] Anomaly log append failed:", error);
    }
}

function defaultUserState(): UserState {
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
        cosmetics: defaultCosmeticState(),
        identity: defaultPlayerIdentity(),
        progression: defaultPlayerProgression(),
        preferences: defaultProfilePreferences(),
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
        inventoryMeta: defaultInventoryMetadata(),
        gameStats: defaultGameStats()
    };
}

function parsePointsShape(raw: unknown): PointsFileShape | null {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;

    const candidate = raw as Partial<PointsFileShape>;
    if (candidate.users && typeof candidate.users === "object" && !Array.isArray(candidate.users)) {
        if (candidate.clanBanks !== undefined && (!candidate.clanBanks || typeof candidate.clanBanks !== "object" || Array.isArray(candidate.clanBanks))) return null;
        const clanBanks = candidate.clanBanks || {};
        for (const bank of Object.values(clanBanks)) {
            if (!bank || typeof bank.guildId !== "string" || !Number.isSafeInteger(bank.balance) || bank.balance < 0
                || typeof bank.enabled !== "boolean" || !Number.isSafeInteger(bank.bankReadyAt) || bank.bankReadyAt < 0
                || !Array.isArray(bank.history) || (bank.transfers !== undefined && !Array.isArray(bank.transfers))) return null;
        }
        return { users: candidate.users as Record<string, UserState>, clanBanks };
    }
    if ("users" in raw) return null;

    // Backward-compat: old format used top-level object as user map.
    return { users: raw as Record<string, UserState>, clanBanks: {} };
}

function readPointsFileFrom(filePath: string): PointsFileShape | null {
    if (!fs.existsSync(filePath)) return null;
    try {
        const raw = fs.readJsonSync(filePath) as unknown;
        return parsePointsShape(raw);
    } catch (error) {
        console.error(`[persistence] Cannot read XP snapshot ${filePath}:`, error);
        return null;
    }
}

function writePointsFileAtomic(data: PointsFileShape): void {
    queueJsonWrite(pointsFile, data);
}

function readPointsFile(): PointsFileShape {
    return readJsonSnapshot(pointsFile, parsePointsShape, { users: {}, clanBanks: {} });
}

function parseXpHighWater(raw: unknown): XpHighWaterSnapshot | null {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    const source = raw as Partial<XpHighWaterSnapshot>;
    if (!source.users || typeof source.users !== "object" || Array.isArray(source.users)) return null;
    const users: Record<string, XpHighWaterEntry> = {};
    for (const [userId, value] of Object.entries(source.users)) {
        if (!value || typeof value !== "object") continue;
        const entry = value as Partial<XpHighWaterEntry>;
        if (!Number.isSafeInteger(entry.xp) || Number(entry.xp) < 0) continue;
        users[userId] = {
            xp: Number(entry.xp),
            updatedAt: Number.isSafeInteger(entry.updatedAt) ? Number(entry.updatedAt) : 0
        };
    }
    return { version: 1, users };
}

function readXpHighWater(): XpHighWaterSnapshot {
    return readJsonSnapshot(xpHighWaterFile, parseXpHighWater, { version: 1, users: {} });
}

export function mergeXpHighWater(
    users: Record<string, UserState>,
    journal: XpHighWaterSnapshot
): Array<{ userId: string; before: number; after: number }> {
    const recovered: Array<{ userId: string; before: number; after: number }> = [];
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
export const points: Record<string, UserState> = store.users;
export const clanBanks: Record<string, ClanBankState> = store.clanBanks;
mergeXpHighWater(points, xpHighWater);

function pointsSnapshot(): PointsFileShape {
    return { users: points, clanBanks };
}

function shouldSkipPointsPersistence(): boolean {
    return process.env.RUNTIME_TEST_NO_POINTS_SAVE === "1";
}

function persistXpHighWater(userId: string, xp: number, authoritative = false): void {
    if (shouldSkipPointsPersistence()) return;
    const safeXp = Math.max(0, Math.floor(xp));
    const existing = xpHighWater.users[userId];
    if (!authoritative && existing && existing.xp >= safeXp) return;
    xpHighWater.users[userId] = { xp: safeXp, updatedAt: Date.now() };
    writeJsonSnapshotSync(xpHighWaterFile, xpHighWater);
}

let pointsSaveBatchDepth = 0;
let pointsSaveBatchDirty = false;
let deferredPointsSaves = 0;

export function savePoints(): void {
    if (pointsSaveBatchDepth > 0) {
        pointsSaveBatchDirty = true;
        deferredPointsSaves += 1;
        return;
    }

    // Runtime tests can disable disk writes to avoid polluting live JSON stores.
    if (shouldSkipPointsPersistence()) return;
    writePointsFileAtomic(pointsSnapshot());
}

/** Owner corrections and their receipt are one durable snapshot; never use the monotonic XP grant path. */
export function applyOwnerValueChange(change: OwnerValueChange): void {
    if (pointsSaveBatchDepth > 0) throw new Error("Player data is in a batch update. Please retry shortly.");
    if (![change.actorId, change.guildId, change.targetId].every(id => /^\d{17,21}$/.test(id))
        || !/^[0-9a-f-]{36}$/i.test(change.id) || !Number.isSafeInteger(change.at) || change.at <= 0) throw new Error("Invalid adjustment receipt.");
    if (!Object.prototype.hasOwnProperty.call(OWNER_VALUE_FIELDS, change.field)) throw new Error("Unknown player value.");
    if (!change.reason.trim() || change.reason.length > 300) throw new Error("A reason of 1-300 characters is required.");
    const user = ensureUser(change.targetId);
    if (user.ownerValueChanges?.some(receipt => receipt.id === change.id)) throw new Error("This adjustment has already been applied.");
    if (user[change.field] !== change.before) throw new Error("This player's value changed after the preview. Reopen the form to review the latest value.");
    if (previewOwnerValue(change.before, change.operation, change.amount) !== change.after) throw new Error("Invalid adjustment preview.");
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
                if (!user.pmcMilestonesClaimed.includes(milestone)) user.pmcMilestonesClaimed.push(milestone);
            }
            user.pmcMasteryLevel = Math.max(user.pmcMasteryLevel, getPmcMasteryLevel(change.after));
        }
        if (change.field === "bankTokens") user.bankUpdatedAt = Date.now();
        user.ownerValueChanges = [...(user.ownerValueChanges || []), change].slice(-50);
        if (!shouldSkipPointsPersistence()) {
            writeJsonSnapshotSync(pointsFile, pointsSnapshot());
            if (change.field === "xp") persistXpHighWater(change.targetId, change.after, true);
        }
    } catch (error) {
        for (const key of Object.keys(user) as Array<keyof UserState>) if (!(key in previous)) delete user[key];
        Object.assign(user, previous);
        throw error;
    }
}

export function getPointsSaveHealth(): ReturnType<typeof getJsonSaveHealth> {
    return getJsonSaveHealth(pointsFile);
}

export function withCasinoTransaction<T>(userId: string, operation: (user: UserState) => T): T {
    if (pointsSaveBatchDepth > 0) throw new Error("Player data is in a batch update. Please retry shortly.");
    const user = ensureUser(userId);
    const previous = structuredClone(user);
    pointsSaveBatchDepth++;
    try {
        const result = operation(user);
        if (!shouldSkipPointsPersistence()) writeJsonSnapshotSync(pointsFile, pointsSnapshot());
        pointsSaveBatchDirty = false;
        return result;
    } catch (error) {
        for (const key of Object.keys(user) as Array<keyof UserState>) if (!(key in previous)) delete user[key];
        Object.assign(user, previous);
        pointsSaveBatchDirty = false;
        throw error;
    } finally {
        pointsSaveBatchDepth--;
    }
}

export function withBankTransaction<T>(userIds: string[], clanIds: string[], operation: () => T): T {
    if (pointsSaveBatchDepth > 0) throw new Error("Player data is in a batch update. Please retry shortly.");
    const usersBefore = new Map([...new Set(userIds)].map(id => [id, points[id] ? structuredClone(points[id]) : null]));
    const banksBefore = new Map([...new Set(clanIds)].map(id => [id, clanBanks[id] ? structuredClone(clanBanks[id]) : null]));
    pointsSaveBatchDepth++;
    try {
        const result = operation();
        if (!shouldSkipPointsPersistence()) writeJsonSnapshotSync(pointsFile, pointsSnapshot());
        pointsSaveBatchDirty = false;
        return result;
    } catch (error) {
        for (const [id, previous] of usersBefore) {
            if (!previous) delete points[id];
            else if (!points[id]) points[id] = previous;
            else {
                for (const key of Object.keys(points[id]) as Array<keyof UserState>) if (!(key in previous)) delete points[id][key];
                Object.assign(points[id], previous);
            }
        }
        for (const [id, previous] of banksBefore) {
            if (!previous) delete clanBanks[id];
            else clanBanks[id] = previous;
        }
        pointsSaveBatchDirty = false;
        throw error;
    } finally {
        pointsSaveBatchDepth--;
    }
}

export function withDeferredPointsSave<T>(fn: () => T): T {
    pointsSaveBatchDepth += 1;
    try {
        return fn();
    } finally {
        pointsSaveBatchDepth -= 1;
        if (pointsSaveBatchDepth === 0 && pointsSaveBatchDirty) {
            pointsSaveBatchDirty = false;
            savePoints();
        }
    }
}

export function getPointsSaveDiagnostics(): { batchDepth: number; batchDirty: boolean; deferredSaves: number } {
    return { batchDepth: pointsSaveBatchDepth, batchDirty: pointsSaveBatchDirty, deferredSaves: deferredPointsSaves };
}

export type XpPersistenceSnapshot = {
    userId: string;
    memoryXp: number;
    memoryLastXp: number;
    primaryXp: number | null;
    primaryLastXp: number | null;
    backupXp: number | null;
    backupLastXp: number | null;
    pointsFileExists: boolean;
    pointsBackupExists: boolean;
    pointsFileSize: number;
    pointsBackupSize: number;
};

export function getXpPersistenceSnapshot(userId: string): XpPersistenceSnapshot {
    const memory = points[userId];
    const primary = readPointsFileFrom(pointsFile);
    const backup = readPointsFileFrom(pointsBackupFile);

    const primaryUser = primary?.users?.[userId];
    const backupUser = backup?.users?.[userId];

    const pointsFileExists = fs.existsSync(pointsFile);
    const pointsBackupExists = fs.existsSync(pointsBackupFile);

    const pointsFileSize = pointsFileExists ? fs.statSync(pointsFile).size : 0;
    const pointsBackupSize = pointsBackupExists ? fs.statSync(pointsBackupFile).size : 0;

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

const validatedCheckpointProfiles = new WeakSet<CheckpointProfile>();
const validatedCosmetics = new WeakSet<CosmeticState>();
const validatedIdentity = new WeakSet<PlayerIdentityState>();
const validatedProgression = new WeakSet<PlayerProgressionState>();
const validatedInventoryMeta = new WeakSet<InventoryMetadataState>();
const validatedPreferences = new WeakSet<ProfilePreferences>();

export function ensureUser(userId: string): UserState {
    if (!points[userId]) {
        points[userId] = defaultUserState();
        savePoints();
    }

    // Backward compatibility for partially populated records.
    const user = points[userId] as Partial<UserState>;
    if (user.modPoints === undefined) user.modPoints = 0;
    if (user.xp === undefined) user.xp = 0;
    if (user.rxp === undefined) user.rxp = 0;
    if (user.pmcXP === undefined) user.pmcXP = user.rxp || 0;
    if (user.pmcRaids === undefined) user.pmcRaids = 0;
    if (user.pmcRaidWins === undefined) user.pmcRaidWins = 0;
    if (user.pmcBossKills === undefined) user.pmcBossKills = 0;
    if (user.pmcPrestige === undefined) user.pmcPrestige = 0;
    if (user.pmcMasteryLevel === undefined) user.pmcMasteryLevel = 0;
    if (!Array.isArray(user.pmcPrestigePerks)) user.pmcPrestigePerks = [];
    if (!Array.isArray(user.pmcMilestonesClaimed)) user.pmcMilestonesClaimed = [];
    if (!user.followers || typeof user.followers !== "object") user.followers = {};
    if ((user.pmcPrestige || 0) >= 1) {
        const hadSirGru = Boolean(user.followers[SIR_GRU_FOLLOWER_ID]);
        ensureSirGruFollower(user as UserState);
        if (!hadSirGru) savePoints();
    }
    if (user.pmcCallsign === undefined) user.pmcCallsign = "Rookie";
    if (user.pmcBanner === undefined) user.pmcBanner = "standard";
    if (user.lastXP === undefined) user.lastXP = 0;
    if (user.prestige === undefined) user.prestige = 0;
    if (user.lastDaily === undefined) user.lastDaily = 0;
    if (user.latestXpCrate === undefined) user.latestXpCrate = null;
    if (user.latestXpCrate !== null && !isXpCrateReward(user.latestXpCrate)) {
        throw new Error(`Invalid persisted XP crate for user ${userId}`);
    }
    if (user.checkpointProfile === undefined) {
        user.checkpointProfile = null;
    } else if (user.checkpointProfile !== null && !validatedCheckpointProfiles.has(user.checkpointProfile)) {
        user.checkpointProfile = normalizeCheckpointProfile(user.checkpointProfile);
        if (user.checkpointProfile) validatedCheckpointProfiles.add(user.checkpointProfile);
    }
    if (!user.cosmetics || !validatedCosmetics.has(user.cosmetics)) {
        user.cosmetics = normalizeCosmeticState(user.cosmetics);
        validatedCosmetics.add(user.cosmetics);
    }
    if (userId === BOT_OWNER_USER_ID && !user.cosmetics.owned.includes(BOT_OWNER_BADGE_ID)) {
        user.cosmetics.owned.push(BOT_OWNER_BADGE_ID);
        user.cosmetics.badgeIds = [BOT_OWNER_BADGE_ID, ...user.cosmetics.badgeIds.filter(id => id !== BOT_OWNER_BADGE_ID)].slice(0, 3);
        savePoints();
    } else if (userId === BOT_OWNER_USER_ID && user.cosmetics.badgeIds[0] !== BOT_OWNER_BADGE_ID) {
        user.cosmetics.badgeIds = [BOT_OWNER_BADGE_ID, ...user.cosmetics.badgeIds.filter(id => id !== BOT_OWNER_BADGE_ID)].slice(0, 3);
        savePoints();
    }
    if (!user.identity || !validatedIdentity.has(user.identity)) {
        user.identity = normalizePlayerIdentity(user.identity);
        validatedIdentity.add(user.identity);
    }
    if (!user.progression || !validatedProgression.has(user.progression)) {
        user.progression = normalizePlayerProgression(user.progression);
        validatedProgression.add(user.progression);
    }
    if (!user.inventoryMeta || !validatedInventoryMeta.has(user.inventoryMeta)) {
        user.inventoryMeta = normalizeInventoryMetadata(user.inventoryMeta);
        validatedInventoryMeta.add(user.inventoryMeta);
    }
    if (!user.preferences || !validatedPreferences.has(user.preferences)) {
        user.preferences = normalizeProfilePreferences(user.preferences);
        validatedPreferences.add(user.preferences);
    }
    if (user.dailyStreak === undefined) user.dailyStreak = 0;
    if (!Array.isArray(user.achievements)) user.achievements = [];
    if (!Array.isArray(user.achievementIds)) user.achievementIds = [];
    if (typeof user.achievementTitleId !== "string") user.achievementTitleId = null;
    user.achievementIds = user.achievementIds.filter(id => typeof id === "string");
    if (typeof user.voiceMinutes !== "number" || !Number.isFinite(user.voiceMinutes)) user.voiceMinutes = 0;
    user.voiceMinutes = Math.max(0, Math.floor(user.voiceMinutes));
    if (!Array.isArray(user.bossHeartClaims)) user.bossHeartClaims = [];
    if (user.fnTokens === undefined) user.fnTokens = 50;
    if (user.bankTokens === undefined) user.bankTokens = 0;
    if (user.bankUpdatedAt === undefined) user.bankUpdatedAt = Date.now();
    if (user.selectedCharacter === undefined) user.selectedCharacter = null;
    if (!user.mapReputation || typeof user.mapReputation !== "object") user.mapReputation = {};
    if (!user.bossProgress || typeof user.bossProgress !== "object") user.bossProgress = {};
    if (!user.gearDurability || typeof user.gearDurability !== "object") user.gearDurability = {};
    if (!user.insuredGear || typeof user.insuredGear !== "object") user.insuredGear = {};
    if (!user.gearLoadouts || typeof user.gearLoadouts !== "object") user.gearLoadouts = {};
    if (!user.ammo || typeof user.ammo !== "object") user.ammo = {};
    if (user.vendorReputation === undefined) user.vendorReputation = 0;
    if (user.casinoXP === undefined) user.casinoXP = 0;
    if (user.casinoStreak === undefined) user.casinoStreak = 0;
    if (user.casinoBestStreak === undefined) user.casinoBestStreak = 0;
    if (user.casinoVipLevel === undefined) user.casinoVipLevel = Math.min(10, Math.floor(user.casinoXP / 5000));
    if (user.casinoDailyClaimedAt === undefined) user.casinoDailyClaimedAt = 0;
    if (user.casinoLossDay === undefined) user.casinoLossDay = "";
    if (user.casinoLossToday === undefined) user.casinoLossToday = 0;
    if (user.casinoJackpotContribution === undefined) user.casinoJackpotContribution = 0;
    const limits: Partial<UserState["casinoLimits"]> = user.casinoLimits && typeof user.casinoLimits === "object" ? user.casinoLimits : {};
    user.casinoLimits = {
        maxBet: Number.isSafeInteger(limits.maxBet) && Number(limits.maxBet) >= MIN_CASINO_LIMIT
            ? Number(limits.maxBet) : null,
        dailyLossLimit: Number.isSafeInteger(limits.dailyLossLimit) && Number(limits.dailyLossLimit) >= MIN_CASINO_LIMIT
            ? Number(limits.dailyLossLimit) : null
    };
    user.settledCasinoRoundIds = Array.isArray(user.settledCasinoRoundIds)
        ? [...new Set(user.settledCasinoRoundIds.filter((id): id is string => typeof id === "string" && /^[0-9a-z-]{1,64}$/i.test(id)))].slice(-500)
        : [];
    if (!Array.isArray(user.casinoAchievements)) user.casinoAchievements = [];
    if (!Array.isArray(user.xpRoleUnlocks)) user.xpRoleUnlocks = [];
    if (!Array.isArray(user.raidHistory)) user.raidHistory = [];
    if (user.lastRaid === undefined) user.lastRaid = 0;
    if (!user.inventory || typeof user.inventory !== "object") user.inventory = {};
    if (!user.gameStats || typeof user.gameStats !== "object") user.gameStats = defaultGameStats();

    for (const key of GAME_STAT_KEYS) {
        const entry = user.gameStats[key] as Partial<GameStatEntry> | undefined;
        if (!entry || typeof entry !== "object") {
            user.gameStats[key] = defaultGameStatEntry();
            continue;
        }
        if (entry.played === undefined) entry.played = 0;
        if (entry.wins === undefined) entry.wins = 0;
        if (entry.losses === undefined) entry.losses = 0;
        if (entry.pushes === undefined) entry.pushes = 0;
        if (entry.wagered === undefined) entry.wagered = 0;
        if (entry.payout === undefined) entry.payout = 0;
        if (entry.net === undefined) entry.net = 0;
        user.gameStats[key] = entry as GameStatEntry;
    }

    points[userId] = user as UserState;
    return points[userId];
}

export function getMapReputationEntry(userId: string, mapKey: string): MapReputationEntry {
    const user = ensureUser(userId);
    const existing = user.mapReputation[mapKey] as Partial<MapReputationEntry> | undefined;
    const normalized: MapReputationEntry = {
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

export function recordMapReputation(input: {
    userId: string;
    mapKey: string;
    points: number;
    success: boolean;
    bossSpawned: boolean;
    bossDefeated: boolean;
    timestamp: number;
}): { beforePoints: number; entry: MapReputationEntry } {
    const entry = getMapReputationEntry(input.userId, input.mapKey);
    const beforePoints = entry.points;
    entry.points += Math.max(0, Math.floor(input.points || 0));
    entry.raids += 1;
    if (input.success) entry.extracts += 1;
    if (input.bossSpawned) entry.bossEncounters += 1;
    if (input.bossDefeated) entry.bossKills += 1;
    entry.lastRaidAt = Math.max(entry.lastRaidAt, Math.floor(input.timestamp || 0));
    return { beforePoints, entry };
}

export function getPoints(userId: string): number {
    return ensureUser(userId).modPoints;
}

function grantProgressAchievements(user: UserState): ProgressAchievement[] {
    grantEngagementCosmetics(user.cosmetics, user.progression.lifetime.engagementXp);
    const cosmeticOwned = user.cosmetics.owned;
    const metrics: AchievementMetrics = {
        messages: user.progression.lifetime.messages,
        casinoPlayed: GAME_STAT_KEYS.filter(key => key !== "raid").reduce((total, key) => total + user.gameStats[key].played, 0),
        casinoWins: GAME_STAT_KEYS.filter(key => key !== "raid").reduce((total, key) => total + user.gameStats[key].wins, 0),
        commands: user.progression.lifetime.commands,
        helpedMembers: user.progression.lifetime.helpedMembers,
        events: user.progression.lifetime.events,
        raids: user.pmcRaids,
        raidWins: user.pmcRaidWins,
        bossKills: user.pmcBossKills,
        uniqueBosses: Object.values(user.bossProgress).filter(progress => progress.kills > 0).length,
        cosmetics: cosmeticOwned.length,
        badges: cosmeticOwned.filter(id => getCosmetic(id)?.kind === "badge").length,
        cards: cosmeticOwned.filter(id => getCosmetic(id)?.kind === "card").length,
        emojis: cosmeticOwned.filter(id => getCosmetic(id)?.kind === "emoji").length,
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
        ...getNewProgressAchievements(user.xp, user.voiceMinutes, user.achievementIds),
        ...getNewExtendedAchievements(metrics, user.achievementIds)
    ];
    for (const achievement of unlocked) {
        user.achievementIds.push(achievement.id);
        const badge = achievement.id.startsWith("voice_") ? "🎧" : "🏆";
        user.achievements.push(`${badge} ${achievement.title}`);
        awardAchievementPoints(user.progression, getAchievementPointValue(achievement));
        if ("reward" in achievement && achievement.reward) {
            const granted = grantUniversalReward(user, achievement.reward, `achievement:${achievement.id}`, "achievement");
            user.progression.reputation += granted.granted.reputation || 0;
            user.progression.communityScore += granted.granted.guildContribution || 0;
            user.progression.achievementPoints += granted.granted.achievementPoints || 0;
        }
    }
    return unlocked;
}

export function syncProgressAchievements(userId: string): ProgressAchievement[] {
    const user = ensureUser(userId);
    const ownedBefore = user.cosmetics.owned.length;
    const unlocked = grantProgressAchievements(user);
    persistXpHighWater(userId, user.xp);
    if (unlocked.length || user.cosmetics.owned.length !== ownedBefore) savePoints();
    return unlocked;
}

export function addPoints(userId: string, amount: number): number {
    const user = ensureUser(userId);
    user.modPoints += Math.max(0, Math.floor(amount));
    savePoints();
    return user.modPoints;
}

export function getTokens(userId: string): number {
    return ensureUser(userId).fnTokens;
}

export function getBankTokens(userId: string): number {
    return ensureUser(userId).bankTokens;
}

export function canAffordTokens(userId: string, amount: number): boolean {
    return Number.isSafeInteger(amount) && amount >= 0 && getTokens(userId) >= amount;
}

function requireTokenAmount(amount: number): number {
    if (!Number.isSafeInteger(amount) || amount < 0) {
        throw new Error("Token amount must be a non-negative safe integer.");
    }
    return amount;
}

function requireSafeTokenBalance(balance: number): number {
    if (!Number.isSafeInteger(balance) || balance < 0) {
        throw new Error("Token balance exceeds the supported safe range.");
    }
    return balance;
}

export function addTokens(userId: string, amount: number): number {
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

export function removeTokens(userId: string, amount: number): number {
    const delta = requireTokenAmount(amount);
    const user = ensureUser(userId);
    user.fnTokens = requireSafeTokenBalance(Math.max(0, user.fnTokens - delta));
    savePoints();
    return user.fnTokens;
}

export function depositToBank(userId: string, amount: number): { wallet: number; bank: number } {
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

export function withdrawFromBank(userId: string, amount: number): { wallet: number; bank: number } {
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

export function transferWalletTokens(fromUserId: string, toUserId: string, amount: number): { fromWallet: number; toWallet: number; moved: number } {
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

export function addXP(userId: string, amount: number): number {
    const delta = Math.max(0, Math.floor(amount));
    if (!delta) return ensureUser(userId).xp;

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
    points[userId].xp = Math.max(points[userId].xp, user.xp);
    points[userId].lastXP = Math.max(points[userId].lastXP, user.lastXP);
    grantProgressAchievements(user);
    persistXpHighWater(userId, user.xp);

    savePoints();
    return user.xp;
}

export const XP_LEVEL_CAP = 100;
export const XP_PROGRESSION_CAP = 500_000_000;
const XP_FIRST_LEVEL_THRESHOLD = 120_000;
const XP_CURVE_FACTOR = (XP_PROGRESSION_CAP - XP_FIRST_LEVEL_THRESHOLD * XP_LEVEL_CAP)
    / (XP_LEVEL_CAP * (XP_LEVEL_CAP - 1));

export const XP_LEVEL_THRESHOLDS = Array.from({ length: XP_LEVEL_CAP }, (_, index) => {
    const level = index + 1;
    return Math.round(
        XP_FIRST_LEVEL_THRESHOLD * level
        + XP_CURVE_FACTOR * level * (level - 1)
    );
});

export function getXPLevel(xp: number): number {
    for (let i = XP_LEVEL_THRESHOLDS.length - 1; i >= 0; i--) {
        if (xp >= XP_LEVEL_THRESHOLDS[i]) return i + 1;
    }
    return 0;
}

export function formatProgressPercent(ratio: number): string {
    const pct = Math.max(0, Math.min(100, ratio * 100));
    if (pct === 0 || pct === 100) return `${Math.round(pct)}%`;
    if (pct < 1) return `${pct.toFixed(2)}%`;
    if (pct < 10) return `${pct.toFixed(1)}%`;
    return `${Math.round(pct)}%`;
}

export function xpBar(xp: number): string {
    const level = getXPLevel(xp);
    const thresholds = [0, ...XP_LEVEL_THRESHOLDS];
    const current = thresholds[level] ?? thresholds[thresholds.length - 1];
    const next = thresholds[level + 1] ?? current;
    const denom = Math.max(1, next - current);
    const ratio = level >= XP_LEVEL_THRESHOLDS.length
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

export const PMC_LEVEL_CAP = 50000;
export const PMC_PRESTIGE_LEVEL_REQUIREMENT = 20000;
export const PMC_PRESTIGE_CAP = 10;

export type PmcTierMilestone = {
    level: number;
    badge: string;
    label: string;
    bonusScalar: number;
};

export const PMC_TIER_MILESTONES: PmcTierMilestone[] = [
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

export type PmcPrestigeTier = {
    rank: number;
    numeral: string;
    label: string;
    badge: string;
};

export const PMC_PRESTIGE_TIERS: PmcPrestigeTier[] = [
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

export function getPmcPrestigeTier(prestige: number): PmcPrestigeTier {
    const rank = Math.max(0, Math.min(PMC_PRESTIGE_CAP, Math.floor(prestige || 0)));
    return PMC_PRESTIGE_TIERS[rank] || PMC_PRESTIGE_TIERS[0];
}

export function getPmcPrestigeBonuses(prestige: number): {
    successBonus: number;
    tokenBonus: number;
    defenseBonus: number;
    xpBonus: number;
} {
    const rank = getPmcPrestigeTier(prestige).rank;
    return {
        successBonus: rank * 0.0015,
        tokenBonus: rank * 0.003,
        defenseBonus: rank * 0.002,
        xpBonus: rank * 0.015
    };
}

export const PMC_LEVEL_THRESHOLDS: number[] = (() => {
    const thresholds: number[] = [];
    let total = 0;
    for (let level = 1; level <= PMC_LEVEL_CAP; level++) {
        const scaledCore = 200 + Math.floor(level * 7.5) + Math.floor(Math.pow(level, 1.25) * 1.85);
        const tierPressure =
            (level > 1000 ? 900 + Math.floor(Math.pow(level - 1000, 1.08) * 2.8) : 0)
            + (level > 4000 ? 1800 + Math.floor(Math.pow(level - 4000, 1.14) * 3.9) : 0)
            + (level > 8000 ? 4200 + Math.floor(Math.pow(level - 8000, 1.22) * 6.6) : 0)
            + (level > 12000 ? 7000 + Math.floor(Math.pow(level - 12000, 1.28) * 8.2) : 0);
        const overlevel = Math.max(0, level - PMC_PRESTIGE_LEVEL_REQUIREMENT);
        const requirement = overlevel > 0
            ? 250000 + (overlevel * 25)
            : scaledCore + tierPressure;
        total += requirement;
        thresholds.push(total);
    }
    return thresholds;
})();

export function getPmcTierForLevel(level: number): PmcTierMilestone | null {
    const lv = Math.max(0, Math.floor(level));
    let current: PmcTierMilestone | null = null;
    for (const tier of PMC_TIER_MILESTONES) {
        if (lv >= tier.level) current = tier;
        else break;
    }
    return current;
}

export function getPmcLevel(pmcXP: number): number {
    const value = Math.max(0, Math.floor(pmcXP));
    let lower = 0;
    let upper = PMC_LEVEL_THRESHOLDS.length;
    while (lower < upper) {
        const middle = Math.floor((lower + upper) / 2);
        if (value >= PMC_LEVEL_THRESHOLDS[middle]) lower = middle + 1;
        else upper = middle;
    }
    return lower;
}

export function getPmcProgress(pmcXP: number): {
    level: number;
    capped: boolean;
    currentThreshold: number;
    nextThreshold: number;
    progressPct: number;
    intoLevel: number;
    needForNext: number;
} {
    const xp = Math.max(0, Math.floor(pmcXP));
    const level = getPmcLevel(xp);
    const capped = level >= PMC_LEVEL_CAP;
    const currentThreshold = level <= 0 ? 0 : PMC_LEVEL_THRESHOLDS[level - 1] || 0;
    const nextThreshold = capped ? currentThreshold : (PMC_LEVEL_THRESHOLDS[level] || currentThreshold);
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

export function pmcBar(pmcXP: number): string {
    const p = getPmcProgress(pmcXP);
    const width = 16;
    const filled = p.capped ? width : Math.round((p.progressPct / 100) * width);
    const solid = "🟩".repeat(filled);
    const open = "⬛".repeat(Math.max(0, width - filled));
    return `${solid}${open} ${p.progressPct}%`;
}

export function getPmcBuffs(level: number, prestige = 0): {
    successBonus: number;
    tokenBonus: number;
    defenseBonus: number;
    xpBonus: number;
} {
    const lv = Math.max(0, Math.min(PMC_LEVEL_CAP, Math.floor(level)));
    const progress = Math.max(0, Math.min(1, lv / PMC_PRESTIGE_LEVEL_REQUIREMENT));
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

export function getPmcBuffsForXP(pmcXP: number, prestige = 0) {
    return getPmcBuffs(getPmcLevel(pmcXP), prestige);
}

export function getPmcPrestigePreview(xp: number, prestige: number) {
    const level = getPmcLevel(xp);
    const capped = prestige >= PMC_PRESTIGE_CAP;
    const nextPrestige = Math.min(PMC_PRESTIGE_CAP, prestige + 1);
    return {
        level,
        capped,
        eligible: !capped && level >= PMC_PRESTIGE_LEVEL_REQUIREMENT,
        xpRemaining: capped ? 0 : Math.max(0, PMC_LEVEL_THRESHOLDS[PMC_PRESTIGE_LEVEL_REQUIREMENT - 1] - xp),
        nextTier: getPmcPrestigeTier(nextPrestige),
        currentBonuses: getPmcPrestigeBonuses(prestige),
        nextBonuses: getPmcPrestigeBonuses(nextPrestige),
        currentBuffs: getPmcBuffs(level, prestige),
        resetBuffs: getPmcBuffs(0, nextPrestige)
    };
}

export function performPmcPrestige(userId: string, expectedPrestige?: number): { error?: string; prestige?: number; tier?: PmcPrestigeTier } {
    const user = ensureUser(userId);
    const currentPrestige = Math.max(0, Math.floor(user.pmcPrestige || 0));
    if (expectedPrestige !== undefined && expectedPrestige !== currentPrestige) return { error: "This prestige confirmation is out of date. Open your PMC profile for a fresh preview." };
    if (currentPrestige >= PMC_PRESTIGE_CAP) return { error: "Maximum PMC Prestige X has already been achieved." };
    if (getPmcLevel(user.pmcXP) < PMC_PRESTIGE_LEVEL_REQUIREMENT) {
        return { error: `PMC Level ${PMC_PRESTIGE_LEVEL_REQUIREMENT.toLocaleString()} is required to prestige.` };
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

export function getRandomInt(min: number, max: number): number {
    const lo = Math.ceil(min);
    const hi = Math.floor(max);
    return Math.floor(Math.random() * (hi - lo + 1)) + lo;
}

export function getInventoryCount(userId: string, itemId: string): number {
    const user = ensureUser(userId);
    return user.inventory[itemId] || 0;
}

export function addInventoryItem(userId: string, itemId: string, qty: number): number {
    if (!Number.isSafeInteger(qty) || qty < 0) throw new Error("Inventory quantity must be a non-negative whole number.");
    const user = ensureUser(userId);
    const total = (user.inventory[itemId] || 0) + qty;
    if (!Number.isSafeInteger(total)) throw new Error("Inventory quantity exceeds the supported safe range.");
    user.inventory[itemId] = total;
    savePoints();
    return user.inventory[itemId];
}

export function removeInventoryItem(userId: string, itemId: string, qty: number): number {
    if (!Number.isSafeInteger(qty) || qty < 0) throw new Error("Inventory quantity must be a non-negative whole number.");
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

export function recordGameResult(
    userId: string,
    game: GameStatKey,
    outcome: "win" | "loss" | "push",
    bet: number,
    payout: number,
    roundId?: string
): GameStatEntry {
    const user = ensureUser(userId);
    if (roundId) {
        if (!/^[0-9a-z-]{1,64}$/i.test(roundId)) throw new Error("Invalid casino round receipt.");
        if (user.settledCasinoRoundIds?.includes(roundId)) throw new Error("This casino round has already been settled.");
    }
    const entry = user.gameStats[game] || defaultGameStatEntry();
    entry.played += 1;
    if (outcome === "win") entry.wins += 1;
    else if (outcome === "loss") entry.losses += 1;
    else entry.pushes += 1;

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
        if (roundId) user.settledCasinoRoundIds = [...(user.settledCasinoRoundIds || []), roundId].slice(-500);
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
        } else if (outcome === "loss") {
            user.casinoStreak = 0;
            const day = new Date().toISOString().slice(0, 10);
            if (user.casinoLossDay !== day) {
                user.casinoLossDay = day;
                user.casinoLossToday = 0;
            }
            user.casinoLossToday += Math.max(0, -net);
        }
        if (entry.played === 1) user.casinoAchievements.push(`🎰 First ${game} session`);
        if (user.casinoStreak > 0 && user.casinoStreak % 10 === 0) user.casinoAchievements.push(`🔥 Casino win streak ${user.casinoStreak}`);
        grantProgressAchievements(user);
    }
    savePoints();
    return entry;
}

export function getCasinoVipTier(userId: string): { level: number; label: string; xpToNext: number } {
    const user = ensureUser(userId);
    const level = Math.min(10, Math.max(0, Math.floor(user.casinoVipLevel || 0)));
    const labels = ["Visitor", "Bronze", "Silver", "Gold", "Platinum", "Diamond", "Obsidian", "Apex", "Mythic", "Royal", "House Legend"];
    return { level, label: labels[level], xpToNext: level >= 10 ? 0 : Math.max(0, ((level + 1) * 5000) - user.casinoXP) };
}

export type CasinoSessionSummary = {
    rounds: number;
    wagered: number;
    payout: number;
    net: number;
    wins: number;
    losses: number;
    pushes: number;
    startedAt: number;
    endedAt: number;
};

export function getCasinoSessionSummary(userId: string, now = Date.now()): CasinoSessionSummary {
    const history = [...(ensureUser(userId).casinoHistory || [])].sort((a, b) => a.timestamp - b.timestamp);
    if (!history.length || now - history[history.length - 1].timestamp > 60 * 60_000) {
        return { rounds: 0, wagered: 0, payout: 0, net: 0, wins: 0, losses: 0, pushes: 0, startedAt: 0, endedAt: 0 };
    }
    const recent = history.length ? [history[history.length - 1]] : [];
    for (let index = history.length - 2; index >= 0 && recent.length; index--) {
        if (recent[0].timestamp - history[index].timestamp > 30 * 60_000) break;
        recent.unshift(history[index]);
    }
    return recent.reduce<CasinoSessionSummary>((summary, round) => ({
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

export function getCasinoResponsiblePlayStatus(userId: string, now = Date.now()): {
    maxBet: number | null;
    dailyLossLimit: number | null;
    lossUsed: number;
    lossRemaining: number | null;
} {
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

export function setCasinoResponsibleLimits(
    userId: string,
    input: { maxBet?: number | null; dailyLossLimit?: number | null }
): UserState["casinoLimits"] {
    return withCasinoTransaction(userId, user => {
        if (input.maxBet !== undefined) {
            if (input.maxBet !== null && (!Number.isSafeInteger(input.maxBet) || input.maxBet < MIN_CASINO_LIMIT)) {
                throw new Error(`Maximum wager must be a whole number of at least ${MIN_CASINO_LIMIT} or left blank.`);
            }
            user.casinoLimits.maxBet = input.maxBet;
        }
        if (input.dailyLossLimit !== undefined) {
            if (input.dailyLossLimit !== null && (!Number.isSafeInteger(input.dailyLossLimit)
                || input.dailyLossLimit < MIN_CASINO_LIMIT)) {
                throw new Error(`Daily loss limit must be a whole number of at least ${MIN_CASINO_LIMIT} or left blank.`);
            }
            user.casinoLimits.dailyLossLimit = input.dailyLossLimit;
        }
        return { ...user.casinoLimits };
    });
}

export function getCasinoJackpotAccounting(): {
    contributed: number;
    contributors: number;
    awards: number;
    reserve: number;
} {
    let contributed = 0;
    let contributors = 0;
    for (const user of Object.values(points)) {
        const amount = Math.max(0, Math.floor(user.casinoJackpotContribution || 0));
        if (amount > 0) contributors++;
        contributed = Math.min(Number.MAX_SAFE_INTEGER, contributed + amount);
    }
    return { contributed, contributors, awards: 0, reserve: contributed };
}

export function claimCasinoDaily(userId: string): { error?: string; reward?: number; streak?: number } {
    const user = ensureUser(userId);
    const now = Date.now();
    if (now - user.casinoDailyClaimedAt < 24 * 60 * 60 * 1000) return { error: "Daily casino reward is still recharging." };
    user.casinoDailyClaimedAt = now;
    user.casinoStreak += 1;
    user.casinoBestStreak = Math.max(user.casinoBestStreak, user.casinoStreak);
    const reward = 40 + Math.min(300, user.casinoStreak * 12) + user.casinoVipLevel * 15;
    user.fnTokens += reward;
    savePoints();
    return { reward, streak: user.casinoStreak };
}

export function getGameStatsSummary(userId: string): {
    totalPlayed: number;
    wins: number;
    losses: number;
    pushes: number;
    wagered: number;
    payout: number;
    net: number;
    raid: GameStatEntry;
    casinoPlayed: number;
} {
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

    for (const key of GAME_STAT_KEYS) {
        const entry = user.gameStats[key] || defaultGameStatEntry();
        totalPlayed += entry.played;
        wins += entry.wins;
        losses += entry.losses;
        pushes += entry.pushes;
        wagered += entry.wagered;
        payout += entry.payout;
        net += entry.net;
        if (key !== "raid") casinoPlayed += entry.played;
    }

    return { totalPlayed, wins, losses, pushes, wagered, payout, net, raid, casinoPlayed };
}

export function getBossProgressEntry(userId: string, bossName: string): BossProgressEntry {
    const user = ensureUser(userId);
    const existing = user.bossProgress[bossName] as Partial<BossProgressEntry> | undefined;
    const normalized: BossProgressEntry = {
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

export function recordBossProgress(userId: string, bossName: string, defeated: boolean): BossProgressEntry {
    const entry = getBossProgressEntry(userId, bossName);
    entry.encounters += 1;
    entry.intelLevel = Math.min(5, Math.floor(entry.encounters / 2));
    if (defeated) {
        entry.kills += 1;
        entry.currentStreak += 1;
        entry.bestStreak = Math.max(entry.bestStreak, entry.currentStreak);
        entry.heartUpgradeLevel = Math.min(3, Math.floor(entry.kills / 3));
        entry.alternateFormUnlocked = entry.kills >= 5;
    } else {
        entry.currentStreak = 0;
    }
    return entry;
}

export function getPmcMasteryLevel(pmcXP: number): number {
    const capXp = PMC_LEVEL_THRESHOLDS[PMC_LEVEL_CAP - 1] || 0;
    return Math.max(0, Math.floor(Math.max(0, pmcXP - capXp) / 1000000));
}

export function applyPmcMilestoneRewards(userId: string): { claimed: number[]; masteryLevel: number } {
    const user = ensureUser(userId);
    const level = getPmcLevel(user.pmcXP);
    const claimed: number[] = [];
    const previous = Math.max(0, Math.floor(user.pmcMasteryLevel || 0));
    const currentMastery = getPmcMasteryLevel(user.pmcXP);
    for (let milestone = 1000; milestone <= level; milestone += 1000) {
        const marker = `PMC Milestone ${milestone}`;
        if (user.pmcMilestonesClaimed.includes(milestone)) continue;
        user.achievements.push(`${milestone >= PMC_LEVEL_CAP ? "🌌" : "🏅"} ${marker} secured`);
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
    if (claimed.length || currentMastery > previous) savePoints();
    return { claimed, masteryLevel: currentMastery };
}

export function getSirGruUnlockedAbilities(follower: FollowerState | undefined): SirGruAbility[] {
    if (!follower) return [];
    const level = getSirGruProgress(follower).level;
    return SIR_GRU_ABILITIES.filter(ability => level >= ability.level);
}

export function rollSirGruRaidAssist(follower: FollowerState | undefined, input: { bet: number; success?: boolean; bossSpawned: boolean; random?: () => number }): SirGruRaidAssist {
    const unlockedAbilities = getSirGruUnlockedAbilities(follower);
    const triggeredAbilities: string[] = [];
    const random = input.random || Math.random;
    let successBonus = 0;
    let tokenBonus = 0;
    let defenseBonus = 0;
    let xpBonus = 0;
    let bossKillBonus = 0;
    let bonusLootRolls = 0;
    let flatFailureMitigation = 0;

    const hasAbility = (name: string) => unlockedAbilities.some(ability => ability.name === name);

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