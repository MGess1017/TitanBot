import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
    JOIN_ATTACHMENT_NAME, MemberJoinLogStore, buildMemberJoinLogEmbed, memberJoinAttachmentPath
} from "../features/memberJoinLog";

async function run(): Promise<void> {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), "fnt-member-log-"));
    try {
        const file = path.join(directory, "member-joins.json");
        const store = new MemberJoinLogStore(file);
        const joinedAt = Date.parse("2026-12-25T22:47:00.000Z");
        const member = {
            id: "402639384756879360",
            displayName: "GzaWizZ",
            joinedTimestamp: joinedAt,
            guild: { id: "1491266115933048914" },
            user: { username: "GzaWizZ", bot: false }
        };
        const first = store.record(member as never, joinedAt + 100);
        assert.equal(first.created, true);
        const duplicate = store.record(member as never, joinedAt + 200);
        assert.equal(duplicate.created, false, "the same join event must be idempotent");
        assert.equal(duplicate.record.id, first.record.id);
        assert.equal(store.markPosted(first.record.id, "message-1"), true);
        assert.equal(store.find(first.record.id)?.messageId, "message-1");

        const restored = new MemberJoinLogStore(file);
        assert.equal(restored.forUser(member.guild.id, member.id).length, 1);
        assert.equal(restored.record(member as never, joinedAt + 300).created, false);
        const embed = buildMemberJoinLogEmbed(restored.find(first.record.id)!, Date.parse("2026-12-25T23:05:00.000Z")).toJSON();
        assert.equal(embed.title, "FNT • VAULT ENTRY LOG");
        assert.equal(embed.image?.url, `attachment://${JOIN_ATTACHMENT_NAME}`);
        assert.match(JSON.stringify(embed.fields), /402639384756879360/);
        assert.match(embed.footer?.text || "", /Current:/);
        assert.ok(embed.timestamp);
        assert.equal(fs.existsSync(memberJoinAttachmentPath()), true);
        assert.ok(fs.statSync(memberJoinAttachmentPath()).size > 0);
        assert.ok(fs.statSync(memberJoinAttachmentPath()).size < 8 * 1024 * 1024);
        assert.equal(fs.readFileSync(memberJoinAttachmentPath()).subarray(0, 6).toString("ascii"), "GIF89a");
        console.log("Member join ledger, idempotency, timestamps, and vault GIF checks passed.");
    } finally {
        fs.rmSync(directory, { recursive: true, force: true });
    }
}

void run().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
