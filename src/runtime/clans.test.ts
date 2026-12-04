import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { ClanStore, CLAN_XP_REQUIREMENT, validateClanCustomization } from "../features/clans";
import { buildClanWorkspace } from "../features/clanPanel";
import { flushJsonWrites } from "./jsonPersistence";
import { renderProgressionCard } from "../features/progressionCard";

async function runClanTests(): Promise<void> {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), "titan-clans-"));
    const file = path.join(directory, "clans.json");
    try {
        assert.equal(CLAN_XP_REQUIREMENT, 1_000_000);
        const valid = validateClanCustomization({
            name: "  Void Walkers ", tag: "vw", badge: "◆", color: "#8b5cf6",
            description: "No member limit.", motto: "Leave no signal behind.", joinPolicy: "open"
        });
        assert.equal(valid.name, "Void Walkers");
        assert.equal(valid.tag, "VW");
        assert.equal(valid.color, "#8B5CF6");
        assert.throws(() => validateClanCustomization({ ...valid, tag: "!" }), /tag/i);
        assert.throws(() => validateClanCustomization({ ...valid, color: "purple" }), /hex/i);

        const store = new ClanStore(file);
        const leaderId = "111111111111111111";
        const memberId = "222222222222222222";
        const otherId = "333333333333333333";
        const clan = store.create("999999999999999999", leaderId, valid, "clan-one", 1000);
        assert.deepEqual(clan.memberIds, [leaderId]);
        assert.throws(() => store.create(clan.guildId, leaderId, valid, "clan-two"), /current clan/i);

        store.join(clan.id, memberId);
        store.setOfficer(clan.id, leaderId, memberId, true);
        assert.throws(() => store.removeMember(clan.id, memberId, leaderId), /leader/i);
        assert.throws(() => store.disband(clan.id, memberId), /leader/i);

        const hidden = store.setMemberBadge(clan.id, leaderId, memberId, false);
        assert.equal(hidden.hiddenBadgeUserIds.includes(memberId), true);
        store.setMemberBadge(clan.id, leaderId, memberId, true);
        assert.equal(store.get(clan.id)?.hiddenBadgeUserIds.includes(memberId), false);

        store.update(clan.id, leaderId, { ...valid, name: "Void Operatives", tag: "VOPS", joinPolicy: "invite" });
        assert.throws(() => store.join(clan.id, otherId), /invite-only/i);
        store.invite(clan.id, leaderId, otherId);
        store.join(clan.id, otherId);
        assert.equal(store.get(clan.id)?.memberIds.length, 3, "membership must remain unbounded in the store");

        const workspace = buildClanWorkspace(store.get(clan.id)!, leaderId);
        assert.equal(workspace.embeds[0].data.title, "◆ Void Operatives [VOPS]");
        assert.equal(workspace.components.length, 3, "leaders receive their full control set");
        const card = await renderProgressionCard({
            kind: "xp", name: "Clan Tester", level: 10, xp: 1_000_000, prestige: "0",
            progress: 0.5, next: "Keep climbing", stats: [],
            appearance: { clan: { emoji: "◆", tag: "VOPS", name: "Void Operatives", color: "#8B5CF6" } }
        });
        assert.ok(card.length > 10_000, "XP card rendering must include the dedicated clan insignia");
        store.transfer(clan.id, leaderId, memberId);
        assert.equal(store.get(clan.id)?.leaderId, memberId);
        assert.equal(store.get(clan.id)?.officerIds.includes(leaderId), true);

        store.setSeniorOfficer(clan.id, memberId, otherId, true);
        assert.equal(store.get(clan.id)?.seniorOfficerIds.includes(otherId), true);
        store.update(clan.id, memberId, { ...valid, name: "Void Operatives", tag: "VOPS", joinPolicy: "application" });
        const applicantId = "444444444444444444";
        store.apply(clan.id, applicantId, "I can contribute daily clan activity.");
        assert.throws(() => store.reviewApplication(clan.id, "555555555555555555", applicantId, true), /senior/i);
        store.reviewApplication(clan.id, memberId, applicantId, true, 1_100_000);
        assert.equal(store.get(clan.id)?.memberIds.includes(applicantId), true);
        store.ban(clan.id, memberId, applicantId);
        assert.equal(store.get(clan.id)?.bannedUserIds.includes(applicantId), true);
        assert.equal(store.get(clan.id)?.memberIds.includes(applicantId), false);

        store.disband(clan.id, memberId);
        assert.equal(store.get(clan.id), null);

        await flushJsonWrites();
        const restored = new ClanStore(file);
        assert.equal(restored.list(clan.guildId).length, 0);
    } finally {
        fs.rmSync(directory, { recursive: true, force: true });
    }
}

void runClanTests().then(() => {
    console.log("Clan system tests passed");
}).catch(error => {
    console.error(error);
    process.exitCode = 1;
});
