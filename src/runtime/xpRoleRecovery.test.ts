import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import ts from "typescript";
import { buildSlashCommands } from "../commands/slashCatalog";
import { ALL_ACHIEVEMENTS, ALL_ACHIEVEMENT_BY_ID, CASINO_ACHIEVEMENTS, getNewProgressAchievements, MESSAGE_ACHIEVEMENTS, VOICE_ACHIEVEMENTS, XP_ACHIEVEMENTS } from "../game/achievements";
import { RAID_CONDITIONS, RAID_MAP_CHOICES } from "../raid/domain";
import { accrueVoiceXp, isVoiceXpEligible } from "./voiceXp";
import {
    addXP, ensureUser, getXPLevel, mergeXpHighWater, points, syncProgressAchievements,
    XP_LEVEL_CAP, XP_LEVEL_THRESHOLDS, XP_PROGRESSION_CAP
} from "../utils";
const { readBotSource } = require("../../scripts/lib/bot-source") as { readBotSource: () => string };

async function verifyThresholdRoleApplication(botSource: string): Promise<void> {
    const source = ts.createSourceFile("bot.ts", botSource, ts.ScriptTarget.ES2020, true);
    const functionNames = new Set(["awardEngagementXp", "awardConnectedVoiceXp", "syncMemberXpRoles"]);
    const functions = source.statements.filter(statement =>
        ts.isFunctionDeclaration(statement) && functionNames.has(statement.name?.text || "")
    );
    assert.equal(functions.length, functionNames.size, "shared XP and role sync helpers must exist");

    const roleEntries = [
        { xp: 100, roleId: "role-100", name: "Tier 100" },
        { xp: 200, roleId: "role-200", name: "Tier 200" }
    ];
    const roles = new Map(roleEntries.map((entry, index) => [entry.roleId, { id: entry.roleId, position: index + 1 }]));
    const heldRoles = new Set<string>();
    const users = new Map<string, { xp: number }>();
    const queued: Array<{ guild: unknown; userId: string; xp: number }> = [];
    const syncMetrics = { added: 0, removed: 0, failed: 0 };
    let member: any;
    const botMember = { permissions: { has: () => true }, roles: { highest: { position: 10 } } };
    const guild = {
        id: "test-guild",
        roles: { cache: roles, fetch: async () => roles },
        members: {
            me: botMember,
            fetchMe: async () => botMember,
            fetch: async () => member
        }
    };
    member = {
        id: "test-user",
        guild,
        roles: {
            cache: { has: (roleId: string) => heldRoles.has(roleId) },
            add: async (roleId: string) => { heldRoles.add(roleId); },
            remove: async (roleIds: string[]) => { for (const roleId of roleIds) heldRoles.delete(roleId); }
        }
    };

    const context = vm.createContext({
        recordEngagementProgress: () => undefined,
        PermissionFlagsBits: { ManageRoles: "ManageRoles" },
        ensureUser: (userId: string) => {
            if (!users.has(userId)) users.set(userId, { xp: 0 });
            return users.get(userId)!;
        },
        addXP: (userId: string, amount: number) => {
            const user = users.get(userId) || { xp: 0 };
            user.xp += amount;
            users.set(userId, user);
            return user.xp;
        },
        getEffectiveXpRoleEntries: () => roleEntries,
        enqueueXpRoleSync: (targetGuild: unknown, userId: string, xp: number) => queued.push({ guild: targetGuild, userId, xp }),
        runAsyncWithBoundary: (_context: string, task: () => Promise<unknown>) => { void task().catch(() => undefined); },
        notifyXpThresholdUnlock: async () => undefined,
        scheduleXpLeaderboardUpdate: () => undefined,
        CLAN_XP_REQUIREMENT: 1_000_000,
        syncClanAccessForMember: async () => undefined,
        onPetEngagementXp: () => undefined,
        onPetEggDiscovery: () => undefined,
        isFeatureEnabled: () => true,
        accrueVoiceXp,
        getCurrentVoiceXpMultiplier: () => 1,
        appendAuditEvent: () => undefined,
        updateXpRoleSyncMetrics: (update: (metrics: typeof syncMetrics) => void) => update(syncMetrics)
    });
    vm.runInContext(ts.transpileModule(functions.map(statement => statement.getText(source)).join("\n"), {
        compilerOptions: { target: ts.ScriptTarget.ES2020 }
    }).outputText, context);
    const helpers = context as unknown as {
        awardEngagementXp: (guild: unknown, userId: string, amount: number) => { totalXp: number };
        awardConnectedVoiceXp: (session: { guild: unknown; userId: string; connected: boolean; lastAccruedAt: number; remainderMs: number; updatedAt: number }, now: number) => void;
        syncMemberXpRoles: (member: unknown, xp: number, entries: typeof roleEntries) => Promise<void>;
    };

    helpers.awardEngagementXp(guild, "test-user", 99);
    assert.equal(queued.length, 0, "no XP role should sync before its threshold");
    helpers.awardEngagementXp(guild, "test-user", 1);
    assert.equal(queued.at(-1)?.xp, 100, "message XP crossing a tier must enqueue role sync");
    await helpers.syncMemberXpRoles(member, queued.at(-1)!.xp, roleEntries);
    assert.ok(heldRoles.has("role-100"), "crossing the first threshold must apply its configured role");

    helpers.awardEngagementXp(guild, "test-user", 100);
    assert.equal(queued.at(-1)?.xp, 200, "crossing the next threshold must enqueue the higher tier");
    await helpers.syncMemberXpRoles(member, queued.at(-1)!.xp, roleEntries);
    assert.ok(heldRoles.has("role-200"), "crossing the next threshold must apply its configured role");
    assert.ok(!heldRoles.has("role-100"), "rank roles remain mutually exclusive after promotion");

    const voiceSession = { guild, userId: "voice-user", connected: true, lastAccruedAt: 0, remainderMs: 0, updatedAt: 0 };
    helpers.awardConnectedVoiceXp(voiceSession, 60_000);
    assert.equal(users.get("voice-user")?.xp, 100, "one voice minute must contribute 100 total XP");
    assert.equal(queued.at(-1)?.userId, "voice-user", "voice XP crossing a tier must enqueue role sync");
    await helpers.syncMemberXpRoles(member, queued.at(-1)!.xp, roleEntries);
    assert.ok(heldRoles.has("role-100"), "voice XP threshold crossing must apply the configured role");
}

async function runXpRoleRecoveryTests(): Promise<void> {
    const journalRecovery = {
        version: 1 as const,
        users: {
            stale: { xp: 25_000, updatedAt: 20 },
            corrected: { xp: 50_000, updatedAt: 10 },
            current: { xp: 10_000, updatedAt: 30 }
        }
    };
    const journalUsers = {
        stale: { xp: 3_000, lastXP: 20, ownerValueChanges: [] },
        corrected: { xp: 5_000, lastXP: 0, ownerValueChanges: [{ field: "xp", at: 40 }] },
        current: { xp: 12_000, lastXP: 30, ownerValueChanges: [] }
    } as any;
    const restored = mergeXpHighWater(journalUsers, journalRecovery);
    assert.equal(journalUsers.stale.xp, 25_000, "a stale disk XP snapshot must recover from the independent high-water journal");
    assert.equal(journalUsers.corrected.xp, 5_000, "a newer owner XP correction must win over an older journal floor");
    assert.equal(journalUsers.current.xp, 12_000, "the newer authoritative points XP must not be reduced by the journal");
    assert.deepEqual(restored, [{ userId: "stale", before: 3_000, after: 25_000 }]);
    assert.equal(XP_LEVEL_CAP, 100);
    assert.equal(XP_LEVEL_THRESHOLDS.length, XP_LEVEL_CAP);
    assert.equal(XP_LEVEL_THRESHOLDS[0], 120_000);
    assert.equal(XP_LEVEL_THRESHOLDS.at(-1), XP_PROGRESSION_CAP);
    const gaps = XP_LEVEL_THRESHOLDS.map((threshold, index) =>
        threshold - (index === 0 ? 0 : XP_LEVEL_THRESHOLDS[index - 1]));
    for (let index = 1; index < gaps.length; index++) {
        assert.ok(gaps[index] > gaps[index - 1], "each higher level must require a larger XP increment");
    }
    assert.equal(getXPLevel(0), 0);
    assert.equal(getXPLevel(XP_LEVEL_THRESHOLDS[0] - 1), 0);
    assert.equal(getXPLevel(XP_LEVEL_THRESHOLDS[24]), 25);
    assert.equal(getXPLevel(XP_PROGRESSION_CAP - 1), 99);
    assert.equal(getXPLevel(XP_PROGRESSION_CAP), XP_LEVEL_CAP);

    const botSource = readBotSource();
    const temporaryVoiceSource = fs.readFileSync(path.resolve(__dirname, "../features/temporaryVoice.ts"), "utf8");
    const commands = buildSlashCommands({
        raidConditionChoices: RAID_CONDITIONS.map(condition => ({ name: condition.label, value: condition.key })),
        raidMapChoices: RAID_MAP_CHOICES
    }).map(command => command.toJSON());

    const xprolesync = commands.find(command => command.name === "xprolesync");
    assert.ok(xprolesync, "xprolesync command must exist");
    const optionNames = new Set((xprolesync.options || []).map(option => option.name));
    const configXpOption = (xprolesync.options || []).find(option => option.name === "config_xp");
    assert.equal(configXpOption?.max_value, 500_000_000, "admin role configuration must be capped at 500M XP");
    for (const name of ["pause", "retry", "config_xp", "config_role", "config_name"]) {
        assert.ok(optionNames.has(name), `xprolesync must expose ${name}`);
    }

    const rolesanity = commands.find(command => command.name === "rolesanity");
    assert.ok(rolesanity, "rolesanity command must exist");
    assert.ok((rolesanity.options || []).some(option => option.name === "dry_run"), "rolesanity dry_run option must remain available");

    assert.match(botSource, /XP_ROLE_METRICS_FILE/, "XP role metrics must have a persistent file");
    assert.match(botSource, /readJsonWithBackup\(XP_ROLE_METRICS_FILE/, "XP role metrics must load from disk");
    assert.match(botSource, /writeJsonAtomic\(XP_ROLE_METRICS_FILE/, "XP role metrics must save atomically");
    assert.match(botSource, /clearXpRoleDeadLetter\(guild\.id, userId\)/, "successful sync must clear recovered dead letters");
    assert.match(botSource, /await retryXpRoleDeadLetters\(\);/, "startup must replay XP role dead letters");
    assert.match(botSource, /xp_role_post_mutation_verify_failed/, "role mutations must be verified after Discord writes");
    assert.match(botSource, /Dry-Run Member Diff/, "rolesanity must show member-level dry-run diffs");
    assert.match(botSource, /formatXpRoleUnlocks\(interaction\.user\.id, 5\)/, "xpstats must show recent XP role unlocks");

    assert.match(botSource, /const MESSAGE_XP_GAIN = 100;/, "each message must award 100 XP");
    assert.match(botSource, /GatewayIntentBits\.GuildVoiceStates/, "voice XP tracking requires the voice-state gateway intent");
    assert.match(botSource, /const TEMP_VOICE_CATEGORY_ID = "1523417152441421888";/, "temporary voice rooms must use the configured category");
    assert.match(botSource, /setCustomId\(TEMP_VOICE_PANEL_BUTTON_ID\)/, "the VC panel must expose its create button");
    assert.match(botSource, /Create your room anytime\. If disconnected, use the room link in the response to join; connected members are moved automatically\./, "the panel must explain create-first and direct-join behavior");
    assert.match(botSource, /const currentSourceChannelId = guild\.voiceStates\.cache\.get\(member\.id\)/, "voice presence must be checked after the room exists");
    assert.match(botSource, /Your room is ready: <#\$\{room\.id\}>\. Discord cannot connect a disconnected member automatically, so use the room link to join\./, "disconnected users must retain their room and receive the direct-join link");
    assert.match(botSource, /if \(code === "40032"\)/, "disconnect races must be handled without an unhandled move failure");
    assert.match(botSource, /findOrCreateTemporaryVoiceRoom\(guild, member, category\.id\)/, "room creation must use the temporary voice feature module's owner-tagged name");
    assert.match(temporaryVoiceSource, /getTemporaryVoiceOwnerId\(channel\.name\) === member\.id/, "room reuse must remain tied to its owner if their display name changes");
    assert.match(botSource, /sourceChannel\.permissionsFor\(botMember\).*PermissionFlagsBits\.MoveMembers/, "source-channel move permission must be checked");
    assert.match(botSource, /member\.voice\.setChannel\(room\.id/, "the creator must be moved into their room");
    assert.match(botSource, /channel\.members\.size > 0\) return/, "non-empty temporary rooms must remain open");
    assert.match(botSource, /channel\.delete\("Temporary voice room is empty"\)/, "empty temporary rooms must be deleted");

    const partialVoiceMinute = accrueVoiceXp({ lastAccruedAt: 0, remainderMs: 0 }, 30_000);
    assert.equal(partialVoiceMinute.xp, 0, "partial voice minutes must not award XP early");
    assert.equal(partialVoiceMinute.state.remainderMs, 30_000, "partial voice time must be retained");
    const resumedVoiceMinute = accrueVoiceXp({ lastAccruedAt: 90_000, remainderMs: partialVoiceMinute.state.remainderMs }, 120_000);
    assert.equal(resumedVoiceMinute.xp, 100, "one accumulated connected minute must award 100 XP");
    assert.equal(resumedVoiceMinute.state.remainderMs, 0, "awarded voice minutes must clear their remainder");
    const longVoiceSession = accrueVoiceXp({ lastAccruedAt: 0, remainderMs: 0 }, 180_000);
    assert.equal(longVoiceSession.xp, 300, "voice accrual must award every complete minute");
    assert.equal(isVoiceXpEligible("voice-1", false), true);
    assert.equal(isVoiceXpEligible("afk-1", false), true, "all voice channels must accrue XP without an AFK penalty");
    assert.equal(isVoiceXpEligible(null, false), false, "disconnected users must not accrue voice XP");
    assert.equal(isVoiceXpEligible("voice-1", true), false, "bot accounts must not accrue voice XP");

    const tierMatches = Array.from(botSource.matchAll(/\{ xp: (\d+), roleId: "(\d+)", name: "([^"]+)" \}/g));
    assert.equal(tierMatches.length, 53, "expected 43 existing and 10 endgame XP role tiers");
    const tiers = tierMatches.map(match => ({ xp: Number(match[1]), roleId: match[2], name: match[3] }));
    for (let i = 1; i < tiers.length; i++) {
        assert.ok(tiers[i].xp > tiers[i - 1].xp, `tier thresholds must strictly increase (${tiers[i - 1].name} -> ${tiers[i].name})`);
    }
    const roleDirectoryFunction = ts.createSourceFile("bot.ts", botSource, ts.ScriptTarget.ES2020, true).statements.find(statement =>
        ts.isFunctionDeclaration(statement) && statement.name?.text === "buildThemedRoleSections"
    );
    assert.ok(roleDirectoryFunction, "XP role directory grouping helper must exist");
    const roleDirectoryContext = vm.createContext({});
    vm.runInContext(ts.transpileModule(roleDirectoryFunction.getText(), { compilerOptions: { target: ts.ScriptTarget.ES2020 } }).outputText, roleDirectoryContext);
    const roleSections = (roleDirectoryContext as unknown as { buildThemedRoleSections: (lines: string[]) => Array<{ value: string }> })
        .buildThemedRoleSections(tiers.map(tier => `${tier.xp} XP -> ${tier.name}`));
    assert.equal(roleSections.length, 11, "all 53 XP roles must appear in the role directory");
    assert.equal(roleSections.flatMap(section => section.value.split("\n")).length, 53, "role directory must not hide upper tiers");
    const recruitOne = tiers.find(tier => tier.name === "Recruit I");
    const titanCommander = tiers.find(tier => tier.name === "Titan Commander");
    assert.equal(recruitOne?.xp, 360000, "Recruit I must require 360,000 XP (3x the prior threshold)");
    assert.equal(titanCommander?.xp, 2520000, "Titan Commander must require 2,520,000 XP (3x the prior threshold)");
    const roleIds = new Set(tiers.map(tier => tier.roleId));
    assert.equal(roleIds.size, 53, "tier role IDs must remain unique so existing Discord roles are reused, not duplicated");
    const newTierThresholds = tiers.filter(tier => tier.xp > 2520000).map(tier => tier.xp);
    assert.deepEqual(newTierThresholds, [
        3000000, 7000000, 11000000, 15000000, 19000000, 23000000, 27000000, 31000000, 35000000,
        39000000, 44000000, 50000000, 75000000, 100000000, 150000000, 200000000, 250000000,
        300000000, 350000000, 400000000, 450000000, 500000000
    ]);
    const parsedBotSource = ts.createSourceFile("bot.ts", botSource, ts.ScriptTarget.ES2020, true);
    const buildRoleSections = parsedBotSource.statements.find(statement =>
        ts.isFunctionDeclaration(statement) && statement.name?.text === "buildThemedRoleSections"
    );
    assert.ok(buildRoleSections, "XP role directory section builder must exist");
    const roleSectionContext = vm.createContext({});
    vm.runInContext(ts.transpileModule(buildRoleSections.getText(), { compilerOptions: { target: ts.ScriptTarget.ES2020 } }).outputText, roleSectionContext);
    const sections = (roleSectionContext as unknown as { buildThemedRoleSections: (lines: string[]) => Array<{ value: string }> })
        .buildThemedRoleSections(tiers.map(tier => `${tier.xp} XP -> ${tier.name}`));
    assert.equal(sections.length, 11, "all 53 XP roles must be displayed in the role directory");
    assert.equal(sections.flatMap(section => section.value.split("\n")).length, tiers.length, "no XP role tiers may be hidden");
    assert.match(botSource, /const MAX_XP_ROLE_THRESHOLD = 500_000_000;/);
    assert.match(botSource, /entry\.xp <= MAX_XP_ROLE_THRESHOLD/);
    assert.equal(XP_ACHIEVEMENTS.length, 40, "exactly 40 engagement XP achievements must be defined");
    assert.equal(VOICE_ACHIEVEMENTS.length, 40, "40 voice-time achievements must be defined");
    assert.equal(new Set(XP_ACHIEVEMENTS.map(achievement => achievement.id)).size, 40);
    assert.equal(ALL_ACHIEVEMENT_BY_ID.size, ALL_ACHIEVEMENTS.length, "achievement IDs must not collide across categories");
    const equippable = [...XP_ACHIEVEMENTS, ...VOICE_ACHIEVEMENTS, ...MESSAGE_ACHIEVEMENTS, ...CASINO_ACHIEVEMENTS];
    assert.equal(new Set(equippable.map(achievement => achievement.title.toLowerCase())).size,
        equippable.length, "equippable titles must be unambiguous");
    const originalVoiceThresholds: Record<string, number> = {
        voice_15m: 15, voice_1h: 60, voice_3h: 180, voice_6h: 360, voice_12h: 720,
        voice_25h: 1_500, voice_50h: 3_000, voice_100h: 6_000, voice_200h: 12_000, voice_25000m: 25_000
    };
    for (const [id, threshold] of Object.entries(originalVoiceThresholds)) {
        assert.equal(VOICE_ACHIEVEMENTS.find(item => item.id === id)?.threshold, threshold);
    }
    for (const achievementSet of [XP_ACHIEVEMENTS, VOICE_ACHIEVEMENTS]) {
        for (let index = 1; index < achievementSet.length; index++) {
            assert.ok(achievementSet[index].threshold > achievementSet[index - 1].threshold, "achievement thresholds must increase strictly");
        }
    }
    assert.equal(XP_ACHIEVEMENTS.at(-1)?.threshold, 500000000, "the final XP achievement must cap progression at 500M");
    assert.equal(getNewProgressAchievements(49999999, 0, []).some(achievement => achievement.id === "xp_50000000"), false);
    assert.equal(getNewProgressAchievements(50000000, 0, []).some(achievement => achievement.id === "xp_50000000"), true);
    assert.equal(getNewProgressAchievements(0, 24999, []).some(achievement => achievement.id === "voice_25000m"), false);
    assert.equal(getNewProgressAchievements(0, 25000, []).some(achievement => achievement.id === "voice_25000m"), true);
    for (const achievement of VOICE_ACHIEVEMENTS) {
        assert.equal(getNewProgressAchievements(0, achievement.threshold - 1, []).some(item => item.id === achievement.id), false);
        assert.equal(getNewProgressAchievements(0, achievement.threshold, []).some(item => item.id === achievement.id), true);
    }
    assert.match(botSource, /function mergeXpRoleEntries\(/, "new defaults must merge into already persisted XP role tiers");

    const achievementTestUserId = "__progress_achievement_test__";
    const previousUser = points[achievementTestUserId];
    const previousNoSave = process.env.RUNTIME_TEST_NO_POINTS_SAVE;
    process.env.RUNTIME_TEST_NO_POINTS_SAVE = "1";
    delete points[achievementTestUserId];
    try {
        const user = ensureUser(achievementTestUserId);
        user.xp = 99;
        user.voiceMinutes = 14;
        addXP(achievementTestUserId, 1);
        assert.ok(user.achievementIds.includes("xp_100"), "shared XP awards must unlock XP achievements");
        user.voiceMinutes = 15;
        syncProgressAchievements(achievementTestUserId);
        assert.ok(user.achievementIds.includes("voice_15m"), "voice duration must unlock voice achievements");
        const earnedCount = user.achievementIds.length;
        syncProgressAchievements(achievementTestUserId);
        assert.equal(user.achievementIds.length, earnedCount, "achievement unlocks must be one-time");
        user.voiceMinutes = 25_000;
        const previousIds = [...user.achievementIds];
        const pointsBefore = user.progression.achievementPoints;
        const backfilled = syncProgressAchievements(achievementTestUserId);
        const expectedVoice = VOICE_ACHIEVEMENTS.filter(item => item.threshold <= user.voiceMinutes && !previousIds.includes(item.id));
        assert.deepEqual(backfilled.filter(item => item.id.startsWith("voice_")).map(item => item.id), expectedVoice.map(item => item.id));
        assert.equal(user.progression.achievementPoints - pointsBefore, expectedVoice.length * 10);
        const pointsAfter = user.progression.achievementPoints;
        assert.equal(syncProgressAchievements(achievementTestUserId).length, 0, "backfill is idempotent");
        assert.equal(user.progression.achievementPoints, pointsAfter);
        user.progression.lifetime.messages = 10_000;
        const messageBackfill = syncProgressAchievements(achievementTestUserId);
        assert.deepEqual(messageBackfill.filter(item => item.id.startsWith("activity_")).map(item => item.id),
            MESSAGE_ACHIEVEMENTS.filter(item => item.threshold <= 10_000).map(item => item.id));
        assert.equal(syncProgressAchievements(achievementTestUserId).filter(item => MESSAGE_ACHIEVEMENTS.some(message => message.id === item.id)).length, 0, "message backfill is idempotent");
        addXP(achievementTestUserId, 500_000_000);
        assert.ok(user.achievementIds.includes("xp_500000000"), "500M XP must award the capstone achievement");
    } finally {
        if (previousUser) points[achievementTestUserId] = previousUser;
        else delete points[achievementTestUserId];
        if (previousNoSave === undefined) delete process.env.RUNTIME_TEST_NO_POINTS_SAVE;
        else process.env.RUNTIME_TEST_NO_POINTS_SAVE = previousNoSave;
    }

    await verifyThresholdRoleApplication(botSource);

    assert.match(botSource, /function formatXpTierDisplayName\(entry: XpRoleEntry\): string \{\s*return `\$\{entry\.name\} \[\$\{entry\.xp\.toLocaleString\(\)\} XP\]`;/, "display name helper must format thresholds with thousands separators");
    assert.match(botSource, /if \(role\.name !== displayName\) \{/, "ensureXpTierRoles must detect a stale Discord role name");
    assert.match(botSource, /role\.setName\(displayName, `XP tier threshold updated to \$\{entry\.xp\}`\)/, "ensureXpTierRoles must rename the live Discord role when the threshold changes");
}

void runXpRoleRecoveryTests().then(() => {
    console.log("XP role recovery tests passed");
}).catch(error => {
    console.error(error);
    process.exitCode = 1;
});
