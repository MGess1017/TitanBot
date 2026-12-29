import assert from "node:assert/strict";
import type { ChatInputCommandInteraction, MessageCreateOptions } from "discord.js";
import { ownerMessageCommands } from "../bot/commands/ownerMessage";
import { PRIVATE_SLASH_COMMANDS } from "../bot/ui/ids";
import { buildSlashCommands } from "../commands/slashCatalog";

async function main() {
    const previous = process.env.VERIFY_RUNTIME_NO_PERSIST;
    process.env.VERIFY_RUNTIME_NO_PERSIST = "1";
    try {
        const owner = "123456789012345678", recipientId = "234567890123456789";
        const sends: Array<{ destination: string; payload: MessageCreateOptions }> = [];
        let currentOwner = owner;
        let failDm = false;
        const user = { id: recipientId, tag: "recipient", send: async (payload: MessageCreateOptions) => {
            if (failDm) throw new Error("Cannot send messages to this user");
            sends.push({ destination: "dm", payload });
            return { id: "dm-message" };
        } };
        let failChannel = false;
        const channel = { id: "345678901234567890", isTextBased: () => true, send: async (payload: MessageCreateOptions) => {
            if (failChannel) throw new Error("Missing Permissions");
            sends.push({ destination: "channel", payload });
            return { id: "channel-message" };
        } };
        let availableChannel: typeof channel | null = channel;
        const guild = { id: "guild", fetch: async () => ({ id: "guild", ownerId: currentOwner, channels: {
            fetch: async () => availableChannel
        } }) };
        const options: { message: string; user: typeof user | null; user_id: string | null; channel: { id: string } | null } = {
            message: "Plain text\n@everyone", user: null, user_id: null, channel: null
        };
        const interaction = {
            guild, user: { id: owner }, client: { users: { fetch: async (id: string) => {
                assert.equal(id, recipientId); return user;
            } } },
            options: {
                getString: (name: "message" | "user_id") => options[name],
                getUser: () => options.user,
                getChannel: () => options.channel
            }
        } as unknown as ChatInputCommandInteraction;
        const run = () => ownerMessageCommands.botmessage(interaction);

        assert.ok(PRIVATE_SLASH_COMMANDS.has("botmessage"));
        const command = buildSlashCommands({ raidConditionChoices: [], raidMapChoices: [] })
            .find(item => item.name === "botmessage")?.toJSON();
        assert.ok(command);
        assert.equal(command.options?.find(option => option.name === "message")?.required, true);

        await assert.rejects(run, /exactly one destination/);
        options.user_id = recipientId;
        assert.match(await run(), /Direct message sent/);
        assert.deepEqual(sends[0], { destination: "dm", payload: { content: options.message, allowedMentions: { parse: [] } } });
        options.user_id = null;
        options.user = user;
        await run();
        assert.equal(sends[1].destination, "dm");
        options.channel = { id: channel.id };
        await assert.rejects(run, /exactly one destination/);
        options.user = null;
        assert.match(await run(), /Message sent/);
        assert.deepEqual(sends[2], { destination: "channel", payload: { content: options.message, allowedMentions: { parse: [] } } });
        availableChannel = null;
        await assert.rejects(run, /unavailable/);
        availableChannel = channel;
        failChannel = true;
        await assert.rejects(run, /Missing Permissions/);
        failChannel = false;
        options.channel = null;
        options.user_id = "bad-id";
        await assert.rejects(run, /valid Discord user ID/);
        options.user_id = recipientId;
        options.message = "   ";
        await assert.rejects(run, /1 and 2,000/);
        options.message = "x".repeat(2001);
        await assert.rejects(run, /1 and 2,000/);
        options.message = "Hello";
        currentOwner = "someone-else";
        await assert.rejects(run, /current Discord server owner/);
        assert.equal(sends.length, 3, "a former owner must not send after ownership changes");
        currentOwner = owner;
        failDm = true;
        await assert.rejects(run, /Cannot send messages/);
        assert.equal(sends.length, 3);
        await assert.rejects(() => ownerMessageCommands.botmessage({ ...interaction, guild: null } as ChatInputCommandInteraction), /only be used in a server/);
    } finally {
        if (previous === undefined) delete process.env.VERIFY_RUNTIME_NO_PERSIST;
        else process.env.VERIFY_RUNTIME_NO_PERSIST = previous;
    }
}

main().then(() => console.log("owner messaging tests passed")).catch(error => {
    console.error(error);
    process.exitCode = 1;
});
