import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { createRequire } from "node:module";
import ts from "typescript";
import * as persistence from "./jsonPersistence";
import type * as Utils from "../utils";
import type * as Banking from "../bot/economy/banking";
import type { Clan } from "../features/clans";

async function main() {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), "titan-banking-"));
    let failSave = false;
    try {
        const utilsFile = path.resolve(__dirname, "..", "utils.ts");
        const bankFile = path.resolve(__dirname, "..", "bot", "economy", "banking.ts");
        function load() {
            const utilsExports: Record<string, unknown> = {};
            const nativeUtils = createRequire(utilsFile);
            const utilsContext = vm.createContext({
                exports: utilsExports, module: { exports: utilsExports }, __dirname: path.join(directory, "src"),
                process: { env: { ...process.env, RUNTIME_TEST_NO_POINTS_SAVE: "0" } }, console, structuredClone, Buffer,
                require: (id: string) => id === "./runtime/jsonPersistence" ? {
                    ...persistence, writeJsonSnapshotSync: (file: string, value: unknown) => {
                        if (failSave) throw new Error("Injected save failure");
                        persistence.writeJsonSnapshotSync(file, value);
                    }
                } : nativeUtils(id)
            });
            vm.runInContext(ts.transpileModule(fs.readFileSync(utilsFile, "utf8"), {
                compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS, esModuleInterop: true }
            }).outputText, utilsContext);
            const utils = utilsExports as unknown as typeof Utils;
            const bankExports: Record<string, unknown> = {};
            const nativeBank = createRequire(bankFile);
            const bankContext = vm.createContext({
                exports: bankExports, module: { exports: bankExports }, console, structuredClone,
                require: (id: string) => id === "../../utils" ? utils : nativeBank(id)
            });
            vm.runInContext(ts.transpileModule(fs.readFileSync(bankFile, "utf8"), {
                compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS, esModuleInterop: true }
            }).outputText, bankContext);
            return { utils, banking: bankExports as unknown as typeof Banking };
        }

        const guild = "999999999999999999", actor = "111111111111111111";
        const defender = "222222222222222222", member = "333333333333333333";
        const clan = { id: "clan-one", guildId: guild, leaderId: actor, seniorOfficerIds: [], memberIds: [actor, member] } as Clan;
        const targetClan = { id: "clan-two", guildId: guild, leaderId: defender, seniorOfficerIds: [], memberIds: [defender] } as Clan;
        const { utils, banking } = load();
        utils.ensureUser(actor).fnTokens = 1000;
        utils.ensureUser(member).fnTokens = 500;
        utils.ensureUser(defender).fnTokens = 1000;
        utils.points[defender].bankTokens = 1000;
        utils.points[actor].xp = 120_000;
        utils.points[defender].xp = 120_000;
        banking.setPersonalRaidEnabled(guild, actor, true);
        assert.throws(() => banking.conductBankRaid({ guildId: guild, actorId: actor, attackerClan: null,
            target: { kind: "player", userId: defender }, kind: "bank" }, 10_000_000, () => 0), /not opted in/);
        banking.setPersonalRaidEnabled(guild, defender, true);
        banking.transferClanFunds(clan, member, 200, "deposit");
        assert.throws(() => banking.transferClanFunds(clan, member, 1, "withdraw"), /leader or a senior/);
        assert.throws(() => banking.setClanRaidEnabled(clan, member, true), /leader or a senior/);
        assert.throws(() => banking.transferClanFunds(clan, actor, 201, "withdraw"), /Insufficient/);
        assert.throws(() => banking.transferClanFunds(clan, actor, 0, "deposit"), /positive/);
        const seniorClan = { ...clan, seniorOfficerIds: [member] };
        banking.transferClanFunds(seniorClan, member, 10, "withdraw");
        banking.transferClanFunds(clan, member, 10, "deposit");
        assert.throws(() => banking.beginClanBankDisband(clan), /Withdraw all/);
        banking.setClanRaidEnabled(clan, actor, true);
        banking.transferClanFunds(targetClan, defender, 300, "deposit");
        banking.setClanRaidEnabled(targetClan, defender, true);

        const first = banking.conductBankRaid({ guildId: guild, actorId: actor, attackerClan: null,
            target: { kind: "player", userId: defender }, kind: "bank" }, 10_000_000, () => 0);
        assert.equal(first.amount, 100);
        assert.equal(first.chance, 0.5);
        assert.equal(utils.points[defender].bankTokens, 900);
        assert.equal(utils.points[actor].fnTokens, 1100);
        assert.throws(() => banking.conductBankRaid({ guildId: guild, actorId: actor, attackerClan: clan,
            target: { kind: "clan", clan: targetClan }, kind: "bank" }, 10_000_001, () => 0), /cooldown/);
        const wallet = banking.conductBankRaid({ guildId: guild, actorId: actor, attackerClan: null,
            target: { kind: "player", userId: defender }, kind: "wallet" }, 10_000_001, () => 0.99);
        assert.equal(wallet.success, false);
        assert.equal(wallet.amount, 0);
        assert.throws(() => banking.conductBankRaid({ guildId: guild, actorId: actor, attackerClan: null,
            target: { kind: "player", userId: defender }, kind: "wallet" }, 10_000_002, () => 0), /cooldown/);
        assert.throws(() => banking.conductBankRaid({ guildId: guild, actorId: actor, attackerClan: null,
            target: { kind: "clan", clan }, kind: "bank" }, 40_000_000, () => 0), /another clan/);

        const before = JSON.stringify({ users: utils.points, banks: utils.clanBanks });
        failSave = true;
        assert.throws(() => banking.conductBankRaid({ guildId: guild, actorId: actor, attackerClan: clan,
            target: { kind: "clan", clan: targetClan }, kind: "bank" }, 40_000_000, () => 0), /Injected/);
        assert.equal(JSON.stringify({ users: utils.points, banks: utils.clanBanks }), before, "failed persistence must roll back both accounts and cooldowns");
        failSave = false;
        const clanRaid = banking.conductBankRaid({ guildId: guild, actorId: actor, attackerClan: clan,
            target: { kind: "clan", clan: targetClan }, kind: "bank" }, 40_000_000, () => 0);
        assert.equal(clanRaid.amount, 30);
        assert.equal(utils.clanBanks[clan.id].balance, 230);
        assert.equal(utils.clanBanks[targetClan.id].balance, 270);
        assert.throws(() => banking.conductBankRaid({ guildId: guild, actorId: member, attackerClan: clan,
            target: { kind: "clan", clan: targetClan }, kind: "bank" }, 40_000_001, () => 0), /Opt in|cooldown/);
        banking.setPersonalRaidEnabled(guild, member, true);
        assert.throws(() => banking.conductBankRaid({ guildId: guild, actorId: member, attackerClan: clan,
            target: { kind: "clan", clan: targetClan }, kind: "bank" }, 40_000_001, () => 0), /cooldown/);

        await persistence.flushJsonWrites();
        const restored = load();
        assert.equal(restored.utils.clanBanks[clan.id].balance, 230);
        assert.equal(restored.utils.points[defender].bankTokens, 900);
        assert.equal(restored.utils.points[actor].bankRaids?.[guild].bankReadyAt, 40_000_000 + 6 * 60 * 60 * 1000);
        assert.equal(restored.utils.clanBanks[targetClan.id].history.at(-1)?.id, clanRaid.id);
        assert.equal(restored.utils.clanBanks[clan.id].transfers?.length, 3);
        restored.banking.transferClanFunds(clan, actor, 230, "withdraw");
        restored.banking.beginClanBankDisband(clan);
        assert.throws(() => restored.banking.transferClanFunds(clan, actor, 1, "deposit"), /being disbanded/);
        restored.banking.endClanBankDisband(clan.id);
        restored.utils.savePoints();
        await persistence.flushJsonWrites();
        assert.equal(load().utils.clanBanks[clan.id].balance, 0, "ordinary player saves must retain clan treasury data");
        assert.ok(banking.raidSuccessChance(500_000_000, 0) > banking.raidSuccessChance(0, 500_000_000));
        assert.equal(banking.raidSuccessChance(500_000_000, 0), 0.9);
        assert.equal(banking.raidSuccessChance(0, 500_000_000), 0.1);
    } finally {
        await persistence.flushJsonWrites();
        fs.rmSync(directory, { recursive: true, force: true });
    }
}

main().then(() => console.log("banking and raid tests passed")).catch(error => {
    console.error(error);
    process.exitCode = 1;
});
