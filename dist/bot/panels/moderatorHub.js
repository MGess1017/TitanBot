"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildModeratorHub = buildModeratorHub;
exports.handleModeratorHubInteraction = handleModeratorHubInteraction;
const node_crypto_1 = require("node:crypto");
const discord_js_1 = require("discord.js");
const staffHub_1 = require("../../features/staffHub");
const ids_1 = require("../ui/ids");
const config_1 = require("../core/config");
const audit_1 = require("../core/audit");
const restart_1 = require("../core/restart");
const staffDesk_1 = require("../staff/staffDesk");
const safety_1 = require("../staff/safety");
const utils_1 = require("../../utils");
const store_1 = require("../tickets/store");
const settings_1 = require("../core/settings");
const roles_1 = require("../xp/roles");
const views_1 = require("../raid/views");
const help_1 = require("../ui/help");
const confirmations = new Map();
const CONFIRMATION_MS = 60000;
function buildModeratorHub(isOwner) {
    const embed = new discord_js_1.EmbedBuilder().setColor(0x9b59b6).setTitle("FNTCORD | Staff Workspace")
        .setDescription([
        "Private shortcuts to existing staff tools. Every destination retains its own access checks.",
        "**Command center:** live server overview, XP/community leaderboards and full rank directory.",
        "**Cases & support:** case history, knowledge base, ticket queue and 24-hour spam activity.",
        "**Operations:** health check, panel repair, bot settings, feature controls and XP-role synchronization.",
        `**Reports:** <#${config_1.REPORT_LOG_CHANNEL_ID}>. **Player adjustments and owner controls:** <#${config_1.OWNER_PANEL_CHANNEL_ID}>.`,
        "**Moderation:** use the existing `/warn`, `/timeout`, `/kick`, `/ban`, `/purge` and channel-management commands; their existing administrator and quota checks still apply."
    ].join("\n"))
        .setFooter({ text: "PRIVATE / STAFF AUTHORIZATION REQUIRED / OWNER CONTROLS REMAIN RESTRICTED" });
    const buttons = [
        new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.ButtonBuilder().setCustomId("modhub:desk").setLabel("Staff Desk").setStyle(discord_js_1.ButtonStyle.Primary), new discord_js_1.ButtonBuilder().setCustomId(staffHub_1.STAFF_IDS.caseLookup).setLabel("Case Lookup").setStyle(discord_js_1.ButtonStyle.Secondary), new discord_js_1.ButtonBuilder().setCustomId(ids_1.TICKET_IDS.queue).setLabel("Support Queue").setStyle(discord_js_1.ButtonStyle.Secondary), new discord_js_1.ButtonBuilder().setCustomId(staffHub_1.STAFF_IDS.kbSearch).setLabel("Help Articles").setStyle(discord_js_1.ButtonStyle.Secondary)),
        new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.ButtonBuilder().setCustomId(staffHub_1.STAFF_IDS.health).setLabel("Health Check").setStyle(discord_js_1.ButtonStyle.Secondary), new discord_js_1.ButtonBuilder().setCustomId(staffHub_1.STAFF_IDS.incidents).setLabel("Spam Alerts").setStyle(discord_js_1.ButtonStyle.Secondary), new discord_js_1.ButtonBuilder().setCustomId(`${staffHub_1.STAFF_IDS.settings}:channels`).setLabel("Bot Settings").setStyle(discord_js_1.ButtonStyle.Secondary), new discord_js_1.ButtonBuilder().setCustomId("modhub:refresh").setLabel("Refresh").setStyle(discord_js_1.ButtonStyle.Secondary)),
        new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.ButtonBuilder().setCustomId("modhub:overview").setLabel("Live Overview").setEmoji("📡").setStyle(discord_js_1.ButtonStyle.Primary), new discord_js_1.ButtonBuilder().setCustomId("modhub:leaderboard").setLabel("Leaderboards").setEmoji("🏆").setStyle(discord_js_1.ButtonStyle.Secondary), new discord_js_1.ButtonBuilder().setCustomId("modhub:xproles").setLabel("XP Role Directory").setEmoji("🎖️").setStyle(discord_js_1.ButtonStyle.Secondary), new discord_js_1.ButtonBuilder().setCustomId("modhub:repair").setLabel("Repair Panels").setEmoji("🛠️").setStyle(discord_js_1.ButtonStyle.Secondary))
    ];
    if (isOwner)
        buttons.push(new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.ButtonBuilder().setCustomId("modhub:syncroles").setLabel("Force-Sync XP Roles").setEmoji("🔄").setStyle(discord_js_1.ButtonStyle.Primary), new discord_js_1.ButtonBuilder().setCustomId("modhub:restart").setLabel("Restart Bot").setStyle(discord_js_1.ButtonStyle.Danger)));
    return { embeds: [embed], components: buttons, allowedMentions: { parse: [] } };
}
async function handleModeratorHubInteraction(interaction) {
    if (!interaction.isButton() || !interaction.customId.startsWith("modhub:"))
        return false;
    if (!interaction.guild || (!(0, staffDesk_1.isStaffWorkspaceMember)(interaction.member) && !config_1.OWNER_PANEL_USER_IDS.includes(interaction.user.id))) {
        await interaction.reply({ content: "This workspace is for authorized staff only.", flags: discord_js_1.MessageFlags.Ephemeral });
        return true;
    }
    const guild = interaction.guild;
    const isOwner = config_1.OWNER_PANEL_USER_IDS.includes(interaction.user.id);
    try {
        const [, action, token] = interaction.customId.split(":");
        if (action === "open") {
            await interaction.reply({ ...buildModeratorHub(isOwner), flags: discord_js_1.MessageFlags.Ephemeral });
        }
        else if (action === "refresh") {
            await interaction.update(buildModeratorHub(isOwner));
        }
        else if (action === "desk") {
            await interaction.update({ ...(0, staffDesk_1.buildStaffHomeFor)(guild.id, interaction.channelId), allowedMentions: { parse: [] } });
        }
        else if (action === "overview") {
            const trackedPlayers = Object.keys(utils_1.points).length;
            const totalXp = Object.values(utils_1.points).reduce((sum, user) => sum + Math.max(0, user.xp || 0), 0);
            const openTickets = store_1.ticketStore.tickets.filter(ticket => ticket.guildId === guild.id && !["closed", "resolved"].includes(ticket.status)).length;
            const recentIncidents = settings_1.antiRaidIncidents.recent(guild.id, 100).filter(incident => Date.now() - incident.at <= 24 * 60 * 60000).length;
            const settings = settings_1.botSettingsStore.get();
            await interaction.update({
                embeds: [new discord_js_1.EmbedBuilder().setColor(0x9b59b6).setTitle("📡 FNTCORD | Live Leadership Overview")
                        .setDescription("Current server operations snapshot. Refresh for the latest figures.")
                        .addFields({ name: "Community", value: `Tracked players **${trackedPlayers.toLocaleString()}**\nTotal server XP **${totalXp.toLocaleString()}**\nVoice leaders and achievements available in Leaderboards.`, inline: true }, { name: "Support & Safety", value: `Open tickets **${openTickets.toLocaleString()}**\nSpam alerts (24h) **${recentIncidents.toLocaleString()}**`, inline: true }, { name: "Configuration", value: `XP roles **${(0, roles_1.getEffectiveXpRoleEntries)().length}**\nEnabled features **${Object.values(settings.features).filter(Boolean).length}/${Object.keys(settings.features).length}**`, inline: true }, { name: "XP Role Sync", value: `Processed **${roles_1.XP_ROLE_SYNC_METRICS.processed}** • Failures **${roles_1.XP_ROLE_SYNC_METRICS.failed}**\nAdded **${roles_1.XP_ROLE_SYNC_METRICS.added}** • Removed **${roles_1.XP_ROLE_SYNC_METRICS.removed}**`, inline: false }).setFooter({ text: "LIVE / BOT-TRACKED / OWNER CONTROLS REMAIN RESTRICTED" }).setTimestamp()],
                components: buildModeratorHub(isOwner).components
            });
        }
        else if (action === "leaderboard") {
            const payload = JSON.parse((0, views_1.buildLeaderboardPayload)());
            await interaction.update({ ...payload, components: buildModeratorHub(isOwner).components, allowedMentions: { parse: [] } });
        }
        else if (action === "xproles") {
            const sections = (0, help_1.buildThemedRoleSections)(await (0, help_1.resolveXpRoleLines)(guild));
            await interaction.update({
                embeds: [new discord_js_1.EmbedBuilder().setColor(0x9b59b6).setTitle("🎖️ FNTCORD | Leadership XP Directory")
                        .setDescription("Current Discord role IDs, thresholds and names. Synchronization remains owner-controlled.")
                        .addFields(sections).setTimestamp()],
                components: buildModeratorHub(isOwner).components
            });
        }
        else if (action === "repair") {
            await interaction.deferUpdate();
            const result = await (0, safety_1.runStaffHealthCheck)(`moderator_hub:${interaction.user.id}`);
            await interaction.editReply({
                content: result.issues.length ? `Health repair completed with **${result.issues.length}** issue(s).` : "Health check and panel repair completed. No active issues found.",
                ...buildModeratorHub(isOwner)
            });
        }
        else if (action === "syncroles") {
            if (!isOwner)
                throw new Error("Only authorized Owner Control users can force-sync XP roles.");
            await interaction.deferUpdate();
            const result = await (0, roles_1.runGuildXpRoleSyncJob)(guild, interaction.channelId, interaction.user.id);
            await interaction.editReply({
                content: `XP roles synchronized: **${result.synced} changed**, ${result.processed} processed, ${result.skipped} skipped.`,
                ...buildModeratorHub(isOwner)
            });
        }
        else if (action === "restart") {
            if (!isOwner)
                throw new Error("Only authorized Owner Control users can restart the bot.");
            await guild.members.fetch({ user: interaction.user.id, force: true });
            if (!/^\d+$/.test(String(process.env.pm_id || "").trim()))
                throw new Error("Restart unavailable: this bot is not running under PM2.");
            const now = Date.now();
            for (const [id, pending] of confirmations)
                if (pending.expiresAt <= now)
                    confirmations.delete(id);
            const id = (0, node_crypto_1.randomUUID)();
            confirmations.set(id, { actorId: interaction.user.id, guildId: guild.id, expiresAt: now + CONFIRMATION_MS });
            await interaction.reply({
                content: "Restart the **bot process only**? Active interactions may be interrupted. Data will be checkpointed first. Confirmation expires in 60 seconds.",
                components: [new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.ButtonBuilder().setCustomId(`modhub:confirm:${id}`).setLabel("Confirm Bot Restart").setStyle(discord_js_1.ButtonStyle.Danger), new discord_js_1.ButtonBuilder().setCustomId(`modhub:cancel:${id}`).setLabel("Cancel").setStyle(discord_js_1.ButtonStyle.Secondary))], flags: discord_js_1.MessageFlags.Ephemeral, allowedMentions: { parse: [] }
            });
        }
        else if (action === "confirm" || action === "cancel") {
            if (!isOwner)
                throw new Error("Only authorized Owner Control users can restart the bot.");
            const pending = confirmations.get(token);
            if (!pending || pending.actorId !== interaction.user.id || pending.guildId !== guild.id || pending.expiresAt <= Date.now()) {
                throw new Error("This confirmation expired or belongs to someone else.");
            }
            await guild.members.fetch({ user: interaction.user.id, force: true });
            confirmations.delete(token);
            if (action === "cancel") {
                await interaction.update({ content: "Bot restart canceled.", components: [] });
                return true;
            }
            (0, audit_1.appendAuditEvent)("hub_bot_restart_confirmed", { guildId: guild.id, userId: interaction.user.id });
            await interaction.update({ content: "Checkpointing data and requesting a PM2 bot restart. Check PM2 logs if the bot does not return.", components: [] });
            try {
                await (0, restart_1.requestManagedRestart)("moderator_hub", interaction.user.id, true);
            }
            catch (error) {
                console.error("[moderatorHub] Restart failed:", error);
                await interaction.followUp({
                    content: `Bot restart failed: ${error instanceof Error ? error.message : "Unknown error"}`,
                    flags: discord_js_1.MessageFlags.Ephemeral, allowedMentions: { parse: [] }
                });
            }
        }
        else {
            throw new Error("This staff control is invalid. Reopen the workspace.");
        }
    }
    catch (error) {
        console.error("[moderatorHub]", error);
        const content = error instanceof Error ? error.message : "The staff workspace failed.";
        if (interaction.replied || interaction.deferred)
            await interaction.followUp({ content, flags: discord_js_1.MessageFlags.Ephemeral });
        else
            await interaction.reply({ content, flags: discord_js_1.MessageFlags.Ephemeral });
    }
    return true;
}
