import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import ts from "typescript";
import { MessageFlags, PermissionFlagsBits } from "discord.js";
import { BannedWordStore, containsBannedWord } from "../features/bannedWords";

async function main(): Promise<void> {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "titan-word-filter-"));
    try {
        const file = path.join(dir, "words.json");
        const store = new BannedWordStore(file);
        store.add("123", "Bad Word");
        store.add("456", "other");
        assert.deepEqual(new BannedWordStore(file).list("123"), ["bad word"]);
        assert.equal(containsBannedWord("A BAD   WORD!", store.list("123")), true);
        assert.equal(containsBannedWord("notbad word", store.list("123")), false);
        assert.equal(containsBannedWord("bad words", store.list("123")), false);
        assert.equal(containsBannedWord("bad word", store.list("456")), false);
        assert.equal(containsBannedWord("f.o", ["f.o"]), true);
        assert.equal(containsBannedWord("fao", ["f.o"]), false);
        assert.throws(() => store.add("123", "bad word"), /already/);
        store.remove("123", "BAD WORD");
        assert.deepEqual(new BannedWordStore(file).list("123"), []);
        assert.throws(() => store.remove("123", "bad word"), /not in/);
        fs.writeFileSync(file, "{");
        assert.throws(() => new BannedWordStore(file), SyntaxError);

        const source = ts.createSourceFile("bannedWords.ts", fs.readFileSync(path.join(__dirname, "../bot/moderation/bannedWords.ts"), "utf8"), ts.ScriptTarget.ES2020, true);
        const fn = source.statements.find(statement => ts.isFunctionDeclaration(statement) && statement.name?.text === "filterBannedMessage");
        assert.ok(fn);
        let deleted = 0;
        const events: string[] = [];
        const ctx = vm.createContext({
            store: { list: () => ["bad word"] }, containsBannedWord, PermissionFlagsBits, console,
            appendAuditEvent: (event: string) => events.push(event)
        });
        vm.runInContext(ts.transpileModule(fn.getText(source).replace(/^export /, ""), { compilerOptions: { target: ts.ScriptTarget.ES2020 } }).outputText, ctx);
        const filter = ctx.filterBannedMessage as (message: object) => Promise<boolean>;
        const guild = { id: "123", ownerId: "owner", members: { fetch: async () => ({ permissions: { has: () => false } }) } };
        const base = {
            partial: false, guild, content: "BAD WORD!", channelId: "channel", id: "message",
            author: { id: "player", bot: false }, member: { permissions: { has: () => false } },
            delete: async () => { deleted++; }
        };
        assert.equal(await filter(base), true);
        assert.equal(deleted, 1);
        assert.deepEqual(events, ["banned_word_message_deleted"]);
        assert.equal(await filter({ ...base, author: { id: "owner", bot: false } }), false);
        assert.equal(await filter({ ...base, member: { permissions: { has: () => true } } }), false);
        assert.equal(await filter({ ...base, content: "notbad word" }), false);
        assert.equal(deleted, 1);

        const handler = source.statements.find(statement => ts.isFunctionDeclaration(statement) && statement.name?.text === "handleBannedWordsInteraction");
        assert.ok(handler);
        const handlerContext = vm.createContext({ PREFIX: "bannedwords:", PermissionFlagsBits, MessageFlags });
        vm.runInContext(ts.transpileModule(handler.getText(source).replace(/^export /, ""), { compilerOptions: { target: ts.ScriptTarget.ES2020 } }).outputText, handlerContext);
        let denied = "";
        assert.equal(await handlerContext.handleBannedWordsInteraction({
            isButton: () => true, isModalSubmit: () => false, customId: "bannedwords:open", guild,
            user: { id: "player" }, memberPermissions: { has: () => false },
            reply: async (value: { content: string }) => { denied = value.content; }
        }), true);
        assert.match(denied, /Only the server owner or an administrator/);
    } finally {
        fs.rmSync(dir, { recursive: true, force: true });
    }
    console.log("banned-word filter tests passed");
}

void main();
