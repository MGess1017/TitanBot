"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.resolveSelfRoleForGuild = resolveSelfRoleForGuild;
exports.upsertSelfRoleSelectorForGuild = upsertSelfRoleSelectorForGuild;
exports.handleRoleStudioInteraction = handleRoleStudioInteraction;
exports.ensureTemporaryVoicePanelForGuild = ensureTemporaryVoicePanelForGuild;
exports.cleanupEmptyTemporaryVoiceChannel = cleanupEmptyTemporaryVoiceChannel;
// Self-role selector and temporary voice panel.
const discord_js_1 = require("discord.js");
const config_1 = require("../core/config");
const store_1 = require("../moderation/store");
const embeds_1 = require("../ui/embeds");
const roleStudio_1 = require("../../features/roleStudio");
const audit_1 = require("../core/audit");
const countryRoleCreates = new Map();
async function resolveSelfRoleForGuild(guild, configuredRole, createIfMissing = false) {
    if (configuredRole.id) {
        return guild.roles.cache.get(configuredRole.id)
            || await guild.roles.fetch(configuredRole.id).catch(error => {
                console.warn(`[roleSelector] Could not fetch configured role ${configuredRole.id}:`, error);
                return null;
            });
    }
    if (!configuredRole.roleName)
        return null;
    let existing = guild.roles.cache.find(role => role.name.toLowerCase() === configuredRole.roleName?.toLowerCase()) || null;
    if (!existing) {
        const roles = await guild.roles.fetch().catch(error => {
            console.warn(`[roleSelector] Could not fetch roles for guild ${guild.id}:`, error);
            return null;
        });
        existing = roles?.find(role => role.name.toLowerCase() === configuredRole.roleName?.toLowerCase()) || null;
    }
    if (existing || !createIfMissing)
        return existing;
    return guild.roles.create({
        name: configuredRole.roleName,
        reason: "Provision self-selectable RuneScape 3 role"
    }).catch(error => {
        console.warn(`[roleSelector] Could not create role ${configuredRole.roleName} in guild ${guild.id}:`, error);
        return null;
    });
}
async function upsertSelfRoleSelectorForGuild(guild) {
    const channel = guild.channels.cache.get(config_1.ROLE_SELECTOR_CHANNEL_ID)
        || await guild.channels.fetch(config_1.ROLE_SELECTOR_CHANNEL_ID).catch(() => null);
    if (!channel || channel.type !== discord_js_1.ChannelType.GuildText) {
        console.warn(`Role selector skipped for guild ${guild.id}: configured channel is missing or is not a text channel.`);
        return;
    }
    await guild.roles.fetch().catch(() => undefined);
    for (const definition of roleStudio_1.SPECIAL_ROLES) {
        if (guild.roles.cache.some(role => role.name === definition.name))
            continue;
        const role = await guild.roles.create({
            name: definition.name,
            color: definition.color,
            hoist: false,
            mentionable: false,
            reason: `FNT Role Studio: provision ${definition.description}`
        }).catch(error => {
            console.warn(`[roleStudio] Could not provision ${definition.name}:`, error);
            return null;
        });
        if (role)
            (0, audit_1.appendAuditEvent)("role_studio_special_created", { guildId: guild.id, roleId: role.id, key: definition.id });
    }
    for (const definition of roleStudio_1.GAME_ROLES) {
        if (guild.roles.cache.some(role => role.name === definition.name))
            continue;
        const role = await guild.roles.create({
            name: definition.name,
            color: definition.color,
            hoist: false,
            mentionable: false,
            reason: `FNT Role Studio: provision cosmetic game role ${definition.description}`
        }).catch(error => {
            console.warn(`[roleStudio] Could not provision ${definition.name}:`, error);
            return null;
        });
        if (role)
            (0, audit_1.appendAuditEvent)("role_studio_game_created", { guildId: guild.id, roleId: role.id, key: definition.id });
    }
    const payload = (0, roleStudio_1.buildRoleStudioHome)();
    const storedMessageId = (0, store_1.getGuildPanelMessageId)(guild.id, "roleSelector");
    if (storedMessageId) {
        const stored = await channel.messages.fetch(storedMessageId).catch(() => null);
        const edited = await stored?.edit(payload).catch(() => null);
        if (edited)
            return;
        (0, store_1.setGuildPanelMessageId)(guild.id, "roleSelector", null);
    }
    const sent = await channel.send(payload).catch(() => null);
    if (!sent) {
        console.warn(`Role selector could not be posted in channel ${config_1.ROLE_SELECTOR_CHANNEL_ID}; check bot permissions.`);
        return;
    }
    (0, store_1.setGuildPanelMessageId)(guild.id, "roleSelector", sent.id);
}
async function resolveOrCreateCountryRole(guild, country) {
    const name = (0, roleStudio_1.countryRoleName)(country);
    const existing = guild.roles.cache.find(role => role.name === name);
    if (existing)
        return existing;
    const key = `${guild.id}:${country.code}`;
    const pending = countryRoleCreates.get(key);
    if (pending)
        return pending;
    const creation = guild.roles.fetch().then(() => {
        const afterFetch = guild.roles.cache.find(role => role.name === name);
        if (afterFetch)
            return afterFetch;
        return guild.roles.create({
            name,
            color: 0x475569,
            hoist: false,
            mentionable: false,
            reason: `FNT Role Studio: first selection for ${country.name}`
        });
    }).finally(() => countryRoleCreates.delete(key));
    countryRoleCreates.set(key, creation);
    return creation;
}
async function replyRoleStudio(interaction, payload, notice = "") {
    if (interaction.message.flags.has(discord_js_1.MessageFlags.Ephemeral)) {
        await interaction.update({ ...payload, content: notice });
        return;
    }
    await interaction.reply({ ...payload, content: notice, flags: discord_js_1.MessageFlags.Ephemeral });
}
async function handleRoleStudioInteraction(interaction) {
    if (!(interaction.isButton() || interaction.isStringSelectMenu())
        || !interaction.customId.startsWith(roleStudio_1.ROLE_STUDIO_PREFIX))
        return false;
    if (!interaction.guild) {
        await interaction.reply({ content: "The Role Studio is available inside the FNT server.", flags: discord_js_1.MessageFlags.Ephemeral });
        return true;
    }
    try {
        if (interaction.customId === roleStudio_1.ROLE_STUDIO_HOME_ID) {
            await replyRoleStudio(interaction, (0, roleStudio_1.buildRoleStudioHome)());
            return true;
        }
        if (interaction.customId === roleStudio_1.ROLE_STUDIO_REGION_ID && interaction.isStringSelectMenu()) {
            await replyRoleStudio(interaction, (0, roleStudio_1.buildRoleStudioRegion)(interaction.values[0]));
            return true;
        }
        if (interaction.customId.startsWith(roleStudio_1.ROLE_STUDIO_PAGE_PREFIX) && interaction.isButton()) {
            const [regionId, pageText] = interaction.customId.slice(roleStudio_1.ROLE_STUDIO_PAGE_PREFIX.length).split(":");
            await replyRoleStudio(interaction, (0, roleStudio_1.buildRoleStudioRegion)(regionId, Number(pageText)));
            return true;
        }
        if (interaction.customId === roleStudio_1.ROLE_STUDIO_SPECIAL_ID && interaction.isStringSelectMenu()) {
            const definition = roleStudio_1.SPECIAL_ROLES.find(role => role.id === interaction.values[0]);
            if (!definition)
                throw new Error("That FNT identity role is unavailable.");
            await guildRoleToggle(interaction, guild => guild.roles.cache.find(role => role.name === definition.name)
                ? Promise.resolve(guild.roles.cache.find(role => role.name === definition.name))
                : guild.roles.create({
                    name: definition.name,
                    color: definition.color,
                    hoist: false,
                    mentionable: false,
                    reason: `FNT Role Studio selection: ${definition.id}`
                }), definition.name);
            return true;
        }
        if (interaction.customId === roleStudio_1.ROLE_STUDIO_GAME_ID && interaction.isStringSelectMenu()) {
            const definition = roleStudio_1.GAME_ROLES.find(role => role.id === interaction.values[0]);
            if (!definition)
                throw new Error("That cosmetic game role is unavailable.");
            await guildRoleToggle(interaction, guild => guild.roles.cache.find(role => role.name === definition.name)
                ? Promise.resolve(guild.roles.cache.find(role => role.name === definition.name))
                : guild.roles.create({
                    name: definition.name,
                    color: definition.color,
                    hoist: false,
                    mentionable: false,
                    reason: `FNT Role Studio cosmetic game selection: ${definition.id}`
                }), definition.name);
            return true;
        }
        if (interaction.customId === roleStudio_1.ROLE_STUDIO_COUNTRY_ID && interaction.isStringSelectMenu()) {
            const country = roleStudio_1.COUNTRY_ROLES.find(entry => entry.code === interaction.values[0]);
            if (!country)
                throw new Error("That country role is unavailable.");
            await guildRoleToggle(interaction, guild => resolveOrCreateCountryRole(guild, country), (0, roleStudio_1.countryRoleName)(country));
            return true;
        }
    }
    catch (error) {
        const message = error instanceof Error ? error.message : "The role could not be changed.";
        if (interaction.replied || interaction.deferred)
            await interaction.followUp({ content: message, flags: discord_js_1.MessageFlags.Ephemeral });
        else
            await interaction.reply({ content: message, flags: discord_js_1.MessageFlags.Ephemeral });
    }
    return false;
}
async function guildRoleToggle(interaction, resolveRole, label) {
    const guild = interaction.guild;
    if (!guild)
        throw new Error("This role control requires a Discord server.");
    await interaction.deferReply({ flags: discord_js_1.MessageFlags.Ephemeral });
    const member = await guild.members.fetch({ user: interaction.user.id, force: true });
    const role = await resolveRole(guild);
    const removing = member.roles.cache.has(role.id);
    if (removing)
        await member.roles.remove(role, `FNT Role Studio toggle by ${interaction.user.id}`);
    else
        await member.roles.add(role, `FNT Role Studio toggle by ${interaction.user.id}`);
    (0, audit_1.appendAuditEvent)(removing ? "role_studio_role_removed" : "role_studio_role_added", {
        guildId: guild.id, userId: interaction.user.id, roleId: role.id, roleName: label
    });
    await interaction.editReply({
        content: removing ? `${label} removed.` : `${label} added. Select it again anytime to remove it.`,
        allowedMentions: { parse: [] }
    });
}
function buildTemporaryVoicePanelPayload() {
    const embed = (0, embeds_1.brandLiveEmbed)(new discord_js_1.EmbedBuilder()
        .setColor(0x0f766e)
        .setTitle("Create Your VC")
        .setDescription("Create your room anytime. If disconnected, use the room link in the response to join; connected members are moved automatically. Empty rooms close automatically."), "Temporary Voice Access", "Private room controls");
    const button = new discord_js_1.ButtonBuilder()
        .setCustomId(config_1.TEMP_VOICE_PANEL_BUTTON_ID)
        .setLabel("Create my VC")
        .setEmoji("🔊")
        .setStyle(discord_js_1.ButtonStyle.Success);
    return {
        embeds: [embed],
        components: [new discord_js_1.ActionRowBuilder().addComponents(button)],
        allowedMentions: { parse: [] }
    };
}
async function ensureTemporaryVoicePanelForGuild(guild) {
    const category = guild.channels.cache.get(config_1.TEMP_VOICE_CATEGORY_ID)
        || await guild.channels.fetch(config_1.TEMP_VOICE_CATEGORY_ID).catch(() => null);
    if (!category || category.type !== discord_js_1.ChannelType.GuildCategory) {
        console.warn(`Temporary voice panel skipped for guild ${guild.id}: category ${config_1.TEMP_VOICE_CATEGORY_ID} was not found.`);
        return;
    }
    let panelChannel = guild.channels.cache.find(channel => channel.type === discord_js_1.ChannelType.GuildText
        && channel.parentId === category.id
        && channel.name === config_1.TEMP_VOICE_PANEL_CHANNEL_NAME) || null;
    if (!panelChannel) {
        panelChannel = await guild.channels.create({
            name: config_1.TEMP_VOICE_PANEL_CHANNEL_NAME,
            type: discord_js_1.ChannelType.GuildText,
            parent: category.id,
            topic: "Create a temporary voice room with the button below."
        }).catch(() => null);
    }
    if (!panelChannel || panelChannel.type !== discord_js_1.ChannelType.GuildText) {
        console.warn(`Temporary voice panel could not be created in category ${category.id}; check Manage Channels and channel permissions.`);
        return;
    }
    const payload = buildTemporaryVoicePanelPayload();
    const storedMessageId = (0, store_1.getGuildPanelMessageId)(guild.id, "voiceCreator");
    if (storedMessageId) {
        const stored = await panelChannel.messages.fetch(storedMessageId).catch(() => null);
        const edited = await stored?.edit(payload).catch(() => null);
        if (edited)
            return;
        (0, store_1.setGuildPanelMessageId)(guild.id, "voiceCreator", null);
    }
    const sent = await panelChannel.send(payload).catch(() => null);
    if (!sent) {
        console.warn(`Temporary voice panel could not be posted in channel ${panelChannel.id}; check Send Messages and Embed Links.`);
        return;
    }
    (0, store_1.setGuildPanelMessageId)(guild.id, "voiceCreator", sent.id);
}
async function cleanupEmptyTemporaryVoiceChannel(guild, channelId) {
    const channel = await guild.channels.fetch(channelId).catch(() => null);
    const hasOwnerMarker = Boolean(channel && (/^temp-vc-[a-z0-9-]+-\d{17,20}$/.test(channel.name)
        || /^temp-vc-\d{17,20}-[a-z0-9-]+$/.test(channel.name)));
    if (!channel
        || channel.type !== discord_js_1.ChannelType.GuildVoice
        || channel.parentId !== config_1.TEMP_VOICE_CATEGORY_ID
        || !hasOwnerMarker
        || channel.members.size > 0)
        return;
    await channel.delete("Temporary voice room is empty").catch(error => {
        console.warn(`[voice] Could not delete empty temporary channel ${channelId}:`, error);
    });
}
