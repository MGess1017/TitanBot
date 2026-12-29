import assert from "node:assert/strict";
import { PermissionFlagsBits } from "discord.js";
import { authorizeModerationAction } from "../bot/moderation/quotas";
import { buildSlashCommands } from "../commands/slashCatalog";
import {
    MODERATOR_ACCESS_POINT_THRESHOLD, createModerationAppeal, createModerationCase,
    ensureModerationCaseState, findModerationRejoinPrior, listModerationCases,
    parseModerationAppealOutcome, resolveModerationAppealByTicket, type ModerationCaseState
} from "../features/moderationCases";

async function testAccessPointBanAuthorization(): Promise<void> {
    let administrator = false;
    let actorPosition = 4;
    let botPosition = 6;
    let botPermission = true;
    const actor = {
        id: "actor",
        permissions: { has: (permission: bigint) => administrator && permission === PermissionFlagsBits.Administrator },
        roles: { highest: { comparePositionTo: () => actorPosition } }
    };
    const target = {
        id: "target",
        roles: { highest: {} },
        bannable: true,
        kickable: true
    };
    const guild = {
        id: "guild",
        ownerId: "owner",
        fetch: async () => guild,
        members: {
            fetch: async ({ user }: { user: string }) => user === "actor" ? actor : target,
            fetchMe: async () => ({
                id: "bot",
                permissions: { has: () => botPermission },
                roles: { highest: { comparePositionTo: () => botPosition } }
            })
        }
    };
    const interaction = { guild, user: { id: "actor" } } as unknown as Parameters<typeof authorizeModerationAction>[0];

    const tooFew = await authorizeModerationAction(interaction, "target", "ban", MODERATOR_ACCESS_POINT_THRESHOLD - 1);
    assert.ok("error" in tooFew);
    assert.match(tooFew.error, /Access Points/);

    const permitted = await authorizeModerationAction(interaction, "target", "ban", MODERATOR_ACCESS_POINT_THRESHOLD);
    assert.ok("member" in permitted);
    assert.equal(permitted.actorMode, "access-points");
    assert.equal(permitted.actorAccessPoints, MODERATOR_ACCESS_POINT_THRESHOLD);

    assert.ok("error" in await authorizeModerationAction(interaction, "target", "kick", 10_000),
        "AP moderators must not inherit kick permission");
    assert.ok("error" in await authorizeModerationAction(interaction, "actor", "ban", 10_000));
    assert.ok("error" in await authorizeModerationAction(interaction, "owner", "ban", 10_000));

    actorPosition = 0;
    assert.ok("error" in await authorizeModerationAction(interaction, "target", "ban", 10_000));
    actorPosition = 4;
    botPosition = 0;
    assert.ok("error" in await authorizeModerationAction(interaction, "target", "ban", 10_000));
    botPosition = 6;
    botPermission = false;
    assert.ok("error" in await authorizeModerationAction(interaction, "target", "ban", 10_000));
    botPermission = true;

    administrator = true;
    const admin = await authorizeModerationAction(interaction, "target", "ban", 0);
    assert.ok("member" in admin);
    assert.equal(admin.actorMode, "administrator");
}

function testBanCommandContract(): void {
    const ban = buildSlashCommands({
        raidConditionChoices: [],
        raidMapChoices: []
    }).find(command => command.name === "ban")?.toJSON();
    assert.ok(ban, "ban command must remain registered");
    assert.equal(ban.default_member_permissions, undefined,
        "AP moderators must be able to invoke the bot ban command");
    const reason = ban.options?.find(option => option.name === "reason");
    assert.ok(reason?.required, "every bot ban must include an accountability reason");
    assert.equal(reason.max_length, 500);
}

function testCasesAndAppeals(): void {
    const now = Date.parse("2026-12-24T12:00:00Z");
    const state: ModerationCaseState = { nextCaseId: 1 };
    const ban = createModerationCase(state, {
        guildId: "guild",
        targetId: "member",
        actorId: "moderator",
        actorMode: "access-points",
        actorAccessPoints: 1_250,
        action: "ban",
        reason: "Repeated invite spam with evidence",
        status: "active",
        durationMs: null,
        requestId: "interaction-1",
        quotaReservationId: "quota-1",
        relatedCaseId: null,
        appealTicketId: null,
        evidence: "https://discord.test/evidence",
        now
    });
    assert.equal(ban.id, 1);
    assert.equal(ban.actorAccessPoints, 1_250);
    assert.equal(listModerationCases(state, { guildId: "guild", targetId: "member" }).length, 1);
    assert.equal(findModerationRejoinPrior(state, "guild", "member", now + 86_400_000)?.id, ban.id);
    assert.equal(findModerationRejoinPrior(state, "guild", "member", now + 31 * 86_400_000), null);

    const appeal = createModerationAppeal(state, {
        id: "appeal-1",
        guildId: "guild",
        caseId: ban.id,
        appellantId: "member",
        ticketId: 44,
        reason: "The screenshots are from a compromised session.",
        evidence: "https://discord.test/appeal",
        now: now + 1_000
    });
    assert.equal(appeal.status, "pending");
    assert.equal(listModerationCases(state, { guildId: "guild", targetId: "member" })[0].appealTicketId, 44);
    assert.throws(() => createModerationAppeal(state, {
        ...appeal,
        id: "appeal-2",
        ticketId: 45
    }), /already has a pending appeal/i);
    assert.throws(() => createModerationAppeal(state, {
        ...appeal,
        id: "appeal-other",
        appellantId: "other",
        ticketId: 46
    }), /own moderation case/i);
    assert.equal(parseModerationAppealOutcome("Approved: account recovered"), "approved");
    assert.equal(parseModerationAppealOutcome("Denied: evidence supports the action"), "denied");
    assert.equal(parseModerationAppealOutcome("Discussed with staff"), null);
    const resolved = resolveModerationAppealByTicket(
        state, "guild", 44, "handler", "Approved: account recovery verified", now + 5_000
    );
    assert.equal(resolved?.status, "approved");
    assert.equal(listModerationCases(state, { guildId: "guild", targetId: "member" })[0].status, "reversed");
    assert.equal(resolved?.reviewedById, "handler");
    assert.equal(ensureModerationCaseState(state).appeals.length, 1);
}

void (async () => {
    testBanCommandContract();
    testCasesAndAppeals();
    await testAccessPointBanAuthorization();
    console.log("Moderation cases, appeals, rejoin linkage, and AP ban accountability checks passed.");
})().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
