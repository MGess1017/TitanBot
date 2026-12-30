/* eslint-disable no-console */
require("dotenv/config");
require("ts-node/register/transpile-only");
const fs = require("node:fs");
const path = require("node:path");
const { REST, Routes } = require("discord.js");
const { XP_ROLE_TIERS } = require("../src/bot/xp/roles");

const pointsFile = path.resolve(__dirname, "..", "src", "data", "points.json");
const guildId = process.env.DISCORD_GUILD_ID || "1491266115933048914";
const apply = process.argv.includes("--apply");
const syncRoles = process.argv.includes("--sync-roles");

function readPoints() {
    const raw = JSON.parse(fs.readFileSync(pointsFile, "utf8"));
    return { raw, users: raw.users || raw, wrapped: Boolean(raw.users) };
}

async function listMembers(rest) {
    const members = [];
    let last = "";
    while (true) {
        const query = new URLSearchParams({ limit: "1000" });
        if (last) query.set("after", last);
        const batch = await rest.get(Routes.guildMembers(guildId), { query });
        if (!batch.length) break;
        members.push(...batch);
        last = batch[batch.length - 1].user.id;
        if (batch.length < 1000) break;
    }
    return members;
}

async function main() {
    if (!process.env.DISCORD_TOKEN) throw new Error("DISCORD_TOKEN is required for live role verification.");
    const rest = new REST({ version: "10" }).setToken(process.env.DISCORD_TOKEN);
    const tierByRole = new Map(XP_ROLE_TIERS.map(tier => [tier.roleId, tier]));
    const members = await listMembers(rest);
    const { raw, users, wrapped } = readPoints();
    const updates = [];
    for (const member of members) {
        if (member.user.bot) continue;
        const tiers = (member.roles || []).map(roleId => tierByRole.get(roleId)).filter(Boolean);
        const tier = tiers.sort((left, right) => right.xp - left.xp)[0];
        if (!tier) continue;
        const current = Number(users[member.user.id]?.xp) || 0;
        if (current >= tier.xp) continue;
        updates.push({
            id: member.user.id,
            before: current,
            after: tier.xp,
            roleId: tier.roleId,
            roleName: tier.name
        });
    }
    console.log(JSON.stringify({
        apply,
        syncRoles,
        memberCount: members.length,
        recoveryCount: updates.length,
        updates
    }, null, 2));
    if (!apply) return;
    if (updates.length) {
        const backup = `${pointsFile}.pre-xp-recovery-${Date.now()}.json`;
        fs.copyFileSync(pointsFile, backup);
        const now = Date.now();
        for (const update of updates) {
            const existing = users[update.id] && typeof users[update.id] === "object" ? users[update.id] : {};
            existing.xp = update.after;
            existing.xpRoleUnlocks = Array.isArray(existing.xpRoleUnlocks) ? existing.xpRoleUnlocks : [];
            if (!existing.xpRoleUnlocks.some(entry => entry?.roleId === update.roleId)) {
                existing.xpRoleUnlocks.push({
                    xp: update.after,
                    roleName: update.roleName,
                    roleId: update.roleId,
                    unlockedAt: now
                });
            }
            users[update.id] = existing;
        }
        if (wrapped) raw.users = users;
        const temp = `${pointsFile}.${process.pid}.tmp`;
        fs.writeFileSync(temp, JSON.stringify(raw, null, 2));
        fs.renameSync(temp, pointsFile);
        console.log(`Saved recovery to ${pointsFile}; original snapshot: ${backup}`);
    }
    if (syncRoles) {
        const guildRoles = await rest.get(Routes.guildRoles(guildId));
        const roleIds = new Set(guildRoles.map(role => role.id));
        const managedTiers = XP_ROLE_TIERS.filter(tier => roleIds.has(tier.roleId));
        let changed = 0;
        for (const member of members) {
            if (member.user.bot) continue;
            const xp = Math.max(0, Math.floor(Number(users[member.user.id]?.xp) || 0));
            const expected = managedTiers.filter(tier => xp >= tier.xp).pop();
            const currentTierIds = managedTiers.filter(tier => member.roles.includes(tier.roleId)).map(tier => tier.roleId);
            const nextTierIds = expected ? [expected.roleId] : [];
            if ([...currentTierIds].sort().join(",") === [...nextTierIds].sort().join(",")) continue;
            const managedSet = new Set(managedTiers.map(tier => tier.roleId));
            const nextRoles = member.roles.filter(roleId => !managedSet.has(roleId)).concat(nextTierIds);
            await rest.patch(Routes.guildMember(guildId, member.user.id), { body: { roles: nextRoles } });
            changed++;
        }
        console.log(`Synchronized XP roles for ${changed} member(s).`);
    }
}

main().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
