import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import ts from "typescript";
import { PRIVATE_SLASH_COMMANDS } from "../bot/ui/ids";
import { buildSlashCommands } from "../commands/slashCatalog";

async function main() {
    const calls: Array<{ name: string; args: unknown[] }> = [];
    const notifications: string[] = [];
    let revisionValid = true;
    const clan = { id: "c1", guildId: "guild", name: "One", tag: "ONE" };
    const targetClan = { id: "c2", guildId: "guild", name: "Two", tag: "TWO", leaderId: "leader" };
    const store = {
        forUser: () => clan,
        list: () => [clan, targetClan],
        flushStable: async () => 1,
        isRevision: () => revisionValid
    };
    const receipt = { id: "receipt", at: 1000, actorId: "actor", attacker: "clan:c1", target: "clan:c2",
        kind: "bank", success: true, amount: 10, chance: 0.5 };
    const exports: Record<string, unknown> = {};
    const context = vm.createContext({
        exports, module: { exports }, console,
        require: (id: string) => {
            if (id === "../core/clans") return { getClanStore: () => store };
            if (id === "../core/audit") return { appendAuditEvent: (...args: unknown[]) => calls.push({ name: "audit", args }) };
            if (id === "../core/metrics") return { runAsyncWithBoundary: (_name: string, operation: () => Promise<void>) => { void operation(); } };
            if (id === "../economy/banking") return {
                bankingStatus: () => ({ wallet: 100, bank: 50, personal: { enabled: false, bankReadyAt: 0, walletReadyAt: 0, history: [] }, treasury: null }),
                setPersonalRaidEnabled: (...args: unknown[]) => calls.push({ name: "personal", args }),
                setClanRaidEnabled: (...args: unknown[]) => calls.push({ name: "clan", args }),
                transferClanFunds: (...args: unknown[]) => { calls.push({ name: "transfer", args }); return { wallet: 90, treasury: 10 }; },
                conductBankRaid: (...args: unknown[]) => { calls.push({ name: "raid", args }); return receipt; }
            };
            throw new Error(`Unexpected dependency ${id}`);
        }
    });
    const file = path.resolve(__dirname, "..", "bot", "commands", "banking.ts");
    vm.runInContext(ts.transpileModule(fs.readFileSync(file, "utf8"), {
        compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS, esModuleInterop: true }
    }).outputText, context);
    const commands = exports.bankingCommands as { banking(interaction: unknown): Promise<string> };
    const values: Record<string, unknown> = { action: "personal_on", amount: null, user: null, clan_tag: null, as_clan: false };
    const interaction = {
        guild: { id: "guild", name: "Test", members: { fetch: async () => ({}) } }, user: { id: "actor" },
        client: { users: { fetch: async (id: string) => ({ send: async () => notifications.push(id) }) } },
        options: { getString: (name: string) => values[name], getInteger: (name: string) => values[name],
            getBoolean: (name: string) => values[name], getUser: (name: string) => values[name] }
    };
    assert.ok(PRIVATE_SLASH_COMMANDS.has("banking"));
    const command = buildSlashCommands({ raidConditionChoices: [], raidMapChoices: [] }).find(item => item.name === "banking")?.toJSON();
    assert.ok(command?.options?.find(option => option.name === "action")?.required);
    assert.match(await commands.banking(interaction), /enabled/);
    assert.deepEqual(calls.find(call => call.name === "personal")?.args, ["guild", "actor", true]);
    values.action = "deposit"; values.amount = 10;
    revisionValid = false;
    await assert.rejects(() => commands.banking(interaction), /changed/);
    assert.equal(calls.some(call => call.name === "transfer"), false);
    revisionValid = true;
    assert.match(await commands.banking(interaction), /Deposited/);
    values.action = "bank_raid"; values.clan_tag = "two"; values.as_clan = true;
    assert.match(await commands.banking(interaction), /Raid succeeded/);
    const raidInput = calls.find(call => call.name === "raid")?.args[0] as { attackerClan: typeof clan; target: { kind: string; clan: typeof targetClan } };
    assert.equal(raidInput.attackerClan.id, "c1");
    assert.equal(raidInput.target.clan.id, "c2");
    await Promise.resolve();
    assert.deepEqual(notifications, ["leader"]);
    values.user = { id: "user", bot: false };
    await assert.rejects(() => commands.banking(interaction), /exactly one target/);
    values.clan_tag = null;
    values.user = { id: "bot", bot: true };
    await assert.rejects(() => commands.banking(interaction), /Bot accounts/);
}

main().then(() => console.log("banking command tests passed")).catch(error => {
    console.error(error);
    process.exitCode = 1;
});
