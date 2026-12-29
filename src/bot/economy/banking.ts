import { randomInt, randomUUID } from "node:crypto";
import { clanBanks, ensureUser, getXPLevel, points, withBankTransaction } from "../../utils";
import type { Clan } from "../../features/clans";
import type { BankRaidReceipt, ClanBankState, PersonalRaidState } from "../../game/bankingTypes";

const BANK_COOLDOWN = 6 * 60 * 60 * 1000;
const WALLET_COOLDOWN = 30 * 60 * 1000;
const HISTORY_LIMIT = 50;
const disbanding = new Set<string>();

function personal(userId: string, guildId: string): PersonalRaidState {
    const user = ensureUser(userId);
    user.bankRaids ||= {};
    const state = user.bankRaids[guildId] ||= { enabled: false, bankReadyAt: 0, walletReadyAt: 0, history: [] };
    if (typeof state.enabled !== "boolean" || !Number.isSafeInteger(state.bankReadyAt) || state.bankReadyAt < 0
        || !Number.isSafeInteger(state.walletReadyAt) || state.walletReadyAt < 0 || !Array.isArray(state.history)) {
        throw new Error("Personal raid settings are invalid. Contact an administrator.");
    }
    return state;
}

function bank(clan: Clan): ClanBankState {
    if (disbanding.has(clan.id)) throw new Error("This clan is being disbanded. Try again shortly.");
    const state = clanBanks[clan.id] ||= { guildId: clan.guildId, balance: 0, enabled: false, bankReadyAt: 0, history: [] };
    if (state.guildId !== clan.guildId || !Number.isSafeInteger(state.balance) || state.balance < 0) {
        throw new Error("Clan treasury data is invalid. Contact an administrator.");
    }
    return state;
}

export function beginClanBankDisband(clan: Clan): void {
    if (disbanding.has(clan.id)) throw new Error("This clan is already being disbanded.");
    const state = clanBanks[clan.id];
    if (state && (state.guildId !== clan.guildId || checkedBalance(state.balance) !== 0)) {
        throw new Error("Withdraw all clan treasury funds before disbanding.");
    }
    disbanding.add(clan.id);
}

export function endClanBankDisband(clanId: string): void {
    disbanding.delete(clanId);
}

function checkAmount(amount: number): void {
    if (!Number.isSafeInteger(amount) || amount <= 0) throw new Error("Enter a positive whole-number amount.");
}

function checkedBalance(balance: number): number {
    if (!Number.isSafeInteger(balance) || balance < 0) throw new Error("An account balance is invalid. Contact an administrator.");
    return balance;
}

function requireMember(clan: Clan, actorId: string): void {
    if (!clan.memberIds.includes(actorId)) throw new Error("You must be a member of this clan.");
}

function requireTreasurer(clan: Clan, actorId: string): void {
    if (clan.leaderId !== actorId && !clan.seniorOfficerIds.includes(actorId)) {
        throw new Error("Only the clan leader or a senior officer can manage the treasury.");
    }
}

function addReceipt(state: { history: BankRaidReceipt[] }, receipt: BankRaidReceipt): void {
    state.history = [...state.history, receipt].slice(-HISTORY_LIMIT);
}

export function bankingStatus(guildId: string, userId: string, clan: Clan | null) {
    const user = ensureUser(userId);
    const state = user.bankRaids?.[guildId] || { enabled: false, bankReadyAt: 0, walletReadyAt: 0, history: [] };
    const treasury = clan ? clanBanks[clan.id] || { guildId, balance: 0, enabled: false, bankReadyAt: 0, history: [] } : null;
    if (treasury && treasury.guildId !== guildId) throw new Error("Clan treasury belongs to another server.");
    return { wallet: user.fnTokens, bank: user.bankTokens, personal: structuredClone(state), treasury: structuredClone(treasury) };
}

export function setPersonalRaidEnabled(guildId: string, userId: string, enabled: boolean): void {
    withBankTransaction([userId], [], () => { personal(userId, guildId).enabled = enabled; });
}

export function setClanRaidEnabled(clan: Clan, actorId: string, enabled: boolean): void {
    requireMember(clan, actorId);
    requireTreasurer(clan, actorId);
    withBankTransaction([], [clan.id], () => { bank(clan).enabled = enabled; });
}

export function transferClanFunds(clan: Clan, actorId: string, amount: number, direction: "deposit" | "withdraw"): { wallet: number; treasury: number } {
    checkAmount(amount);
    requireMember(clan, actorId);
    if (direction === "withdraw") requireTreasurer(clan, actorId);
    return withBankTransaction([actorId], [clan.id], () => {
        const user = ensureUser(actorId);
        const treasury = bank(clan);
        const wallet = checkedBalance(user.fnTokens);
        const balance = checkedBalance(treasury.balance);
        const source = direction === "deposit" ? wallet : balance;
        const destination = direction === "deposit" ? balance : wallet;
        if (source < amount) throw new Error("Insufficient funds for this transfer.");
        if (!Number.isSafeInteger(destination + amount)) throw new Error("The destination balance is too large.");
        if (direction === "deposit") { user.fnTokens -= amount; treasury.balance += amount; }
        else { treasury.balance -= amount; user.fnTokens += amount; }
        treasury.transfers = [...(treasury.transfers || []), { id: randomUUID(), at: Date.now(), actorId, direction, amount }].slice(-HISTORY_LIMIT);
        return { wallet: user.fnTokens, treasury: treasury.balance };
    });
}

function clanXp(clan: Clan): number {
    return clan.memberIds.reduce((total, id) => total + Math.max(0, points[id]?.xp || 0), 0);
}

export function raidSuccessChance(attackerXp: number, defenderXp: number): number {
    const attack = 1 + getXPLevel(attackerXp);
    const defense = 1 + getXPLevel(defenderXp);
    return Math.max(0.1, Math.min(0.9, attack / (attack + defense)));
}

export type RaidTarget = { kind: "player"; userId: string } | { kind: "clan"; clan: Clan };

export function conductBankRaid(input: {
    guildId: string; actorId: string; attackerClan: Clan | null; target: RaidTarget; kind: "bank" | "wallet";
}, now = Date.now(), roll = () => randomInt(1_000_000) / 1_000_000): BankRaidReceipt {
    const { guildId, actorId, attackerClan, target, kind } = input;
    if (attackerClan) {
        if (attackerClan.guildId !== guildId) throw new Error("Your clan belongs to another server.");
        requireMember(attackerClan, actorId);
    }
    if (kind === "wallet" && (attackerClan || target.kind !== "player")) throw new Error("Wallet PvP is player versus player only.");
    if (target.kind === "player" && target.userId === actorId) throw new Error("You cannot raid yourself.");
    if (target.kind === "clan" && (target.clan.guildId !== guildId || target.clan.memberIds.includes(actorId))) {
        throw new Error("Choose another clan in this server.");
    }
    const userIds = [actorId, ...(target.kind === "player" ? [target.userId] : [])];
    const clanIds = [...(attackerClan ? [attackerClan.id] : []), ...(target.kind === "clan" ? [target.clan.id] : [])];
    return withBankTransaction(userIds, clanIds, () => {
        const actor = ensureUser(actorId);
        const attackerState = personal(actorId, guildId);
        if (!attackerState.enabled) throw new Error("Opt in to raids before attacking.");
        const attackerBank = attackerClan ? bank(attackerClan) : null;
        if (attackerBank && !attackerBank.enabled) throw new Error("Your clan must opt in to raids first.");
        const defender = target.kind === "player" ? ensureUser(target.userId) : null;
        const defenderBank = target.kind === "clan" ? bank(target.clan) : null;
        const defenderState = target.kind === "player" ? personal(target.userId, guildId) : defenderBank;
        if (!defenderState) throw new Error("The target account is unavailable.");
        if (!defenderState.enabled) throw new Error("The target has not opted in to raids.");
        const readyAt = kind === "wallet" ? attackerState.walletReadyAt : Math.max(attackerState.bankReadyAt, attackerBank?.bankReadyAt || 0);
        if (readyAt > now) throw new Error(`Attacker cooldown active until <t:${Math.ceil(readyAt / 1000)}:R>.`);
        let defenderBalance: number;
        let defenderXp: number;
        if (target.kind === "clan") {
            if (!defenderBank) throw new Error("The target treasury is unavailable.");
            defenderBalance = checkedBalance(defenderBank.balance);
            defenderXp = clanXp(target.clan);
        } else {
            if (!defender) throw new Error("The target player is unavailable.");
            defenderBalance = checkedBalance(kind === "wallet" ? defender.fnTokens : defender.bankTokens);
            defenderXp = defender.xp;
        }
        const attackerBalance = checkedBalance(attackerBank ? attackerBank.balance : actor.fnTokens);
        const maximum = Math.floor(defenderBalance / 10);
        if (maximum < 1) throw new Error("The target needs at least 10 FN Token$ in that account.");
        if (!Number.isSafeInteger(attackerBalance + maximum)) throw new Error("The destination balance is too large.");
        const chance = raidSuccessChance(attackerClan ? clanXp(attackerClan) : actor.xp, defenderXp);
        const success = roll() < chance;
        const amount = success ? maximum : 0;
        if (defender) {
            if (kind === "wallet") defender.fnTokens -= amount;
            else { defender.bankTokens -= amount; defender.bankUpdatedAt = now; }
        } else {
            if (!defenderBank) throw new Error("The target treasury is unavailable.");
            defenderBank.balance -= amount;
        }
        if (attackerBank) attackerBank.balance += amount;
        else actor.fnTokens += amount;
        if (kind === "wallet") attackerState.walletReadyAt = now + WALLET_COOLDOWN;
        else {
            attackerState.bankReadyAt = now + BANK_COOLDOWN;
            if (attackerBank) attackerBank.bankReadyAt = now + BANK_COOLDOWN;
        }
        const receipt: BankRaidReceipt = {
            id: randomUUID(), at: now, actorId, attacker: attackerClan ? `clan:${attackerClan.id}` : `player:${actorId}`,
            target: target.kind === "clan" ? `clan:${target.clan.id}` : `player:${target.userId}`, kind, success, amount, chance
        };
        addReceipt(attackerState, receipt);
        if (attackerBank) addReceipt(attackerBank, receipt);
        addReceipt(defenderState, receipt);
        return receipt;
    });
}
