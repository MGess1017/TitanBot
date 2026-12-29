import assert from "node:assert/strict";
import { DiscordAPIError, EmbedBuilder, MessageFlags } from "discord.js";
import { recordExternalRequest, runtimeExternalSummary, runtimeMetrics } from "../bot/core/metrics";
import { privateReplyPayload, upsertManagedPanel } from "../bot/ui/panels";

async function runReliabilityTests(): Promise<void> {
    const originalPersistSetting = process.env.VERIFY_RUNTIME_NO_PERSIST;
    process.env.VERIFY_RUNTIME_NO_PERSIST = "1";
    const dependency = `test-dependency-${Date.now()}`;
    try {
        recordExternalRequest(dependency, false, 120, 0, true, new Error("HTTP 503"));
        recordExternalRequest(dependency, true, 80, 1, false);
        const external = runtimeMetrics.external[dependency];
        assert.equal(external.total, 2);
        assert.equal(external.failed, 1);
        assert.equal(external.retries, 1);
        assert.match(runtimeExternalSummary(), new RegExp(dependency));
        delete runtimeMetrics.external[dependency];
    } finally {
        delete runtimeMetrics.external[dependency];
        if (originalPersistSetting === undefined) {
            delete process.env.VERIFY_RUNTIME_NO_PERSIST;
        } else {
            process.env.VERIFY_RUNTIME_NO_PERSIST = originalPersistSetting;
        }
    }

    const privatePayload = privateReplyPayload({
        embeds: [new EmbedBuilder().setTitle("Private")],
        components: []
    });
    assert.deepEqual(privatePayload.allowedMentions, { parse: [] });

    let sends = 0;
    let edits = 0;
    const existing = {
        id: "existing",
        author: { id: "bot" },
        embeds: [{ title: "Reliability Panel" }],
        components: [],
        edit: async () => { edits++; return existing; }
    } as const;
    const channel = {
        guild: { client: { user: { id: "bot" } } },
        messages: {
            fetch: async (input: unknown) => {
                if (typeof input === "string") {
                    if (input === "missing") throw new DiscordAPIError(
                        { code: 10008, message: "Unknown Message" }, 10008, 404, "GET", "https://discord.test", {});
                    return existing;
                }
                return { find: (predicate: (message: typeof existing) => boolean) => predicate(existing) ? existing : undefined };
            }
        },
        send: async () => { sends++; return existing; }
    } as unknown as import("discord.js").TextChannel;
    await upsertManagedPanel(channel, "Reliability Panel", "existing", { embeds: [] });
    assert.equal(edits, 1, "stored panels should update in place");
    await upsertManagedPanel(channel, "Reliability Panel", "missing", { embeds: [] });
    assert.equal(edits, 2, "deleted stored panels should recover by title");
    assert.equal(sends, 0, "recovered managed panels should not duplicate");

    assert.equal(MessageFlags.Ephemeral > 0, true);
}

void runReliabilityTests().then(() => {
    console.log("Reliability and managed-panel E2E checks passed");
}).catch(error => {
    console.error(error);
    process.exitCode = 1;
});
