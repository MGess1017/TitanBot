// Self-role selector and temporary voice panel.
import {
    ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelType, EmbedBuilder, Guild, MessageFlags, Role,
    type ButtonInteraction, type Interaction, type StringSelectMenuInteraction
} from "discord.js";
import {
    ROLE_SELECTOR_CHANNEL_ID, SelfRoleSelectorRole, TEMP_VOICE_CATEGORY_ID,
    TEMP_VOICE_PANEL_BUTTON_ID, TEMP_VOICE_PANEL_CHANNEL_NAME
} from "../core/config";
import { getGuildPanelMessageId, setGuildPanelMessageId } from "../moderation/store";
import { brandLiveEmbed } from "../ui/embeds";
import {
    buildRoleStudioHome, buildRoleStudioRegion, COUNTRY_ROLES, countryRoleName, ROLE_STUDIO_COUNTRY_ID,
    GAME_ROLES, ROLE_STUDIO_GAME_ID,
    ROLE_STUDIO_HOME_ID, ROLE_STUDIO_PAGE_PREFIX, ROLE_STUDIO_REGION_ID, ROLE_STUDIO_SPECIAL_ID,
    ROLE_STUDIO_PREFIX, SPECIAL_ROLES, type CountryRoleDefinition
} from "../../features/roleStudio";
import { appendAuditEvent } from "../core/audit";

const countryRoleCreates = new Map<string, Promise<Role>>();

export async function resolveSelfRoleForGuild(
    guild: Guild,
    configuredRole: SelfRoleSelectorRole,
    createIfMissing = false
): Promise<Role | null> {
    if (configuredRole.id) {
        return guild.roles.cache.get(configuredRole.id)
            || await guild.roles.fetch(configuredRole.id).catch(error => {
                console.warn(`[roleSelector] Could not fetch configured role ${configuredRole.id}:`, error);
                return null;
            });
    }

    if (!configuredRole.roleName) return null;
    let existing = guild.roles.cache.find(role => role.name.toLowerCase() === configuredRole.roleName?.toLowerCase()) || null;
    if (!existing) {
        const roles = await guild.roles.fetch().catch(error => {
            console.warn(`[roleSelector] Could not fetch roles for guild ${guild.id}:`, error);
            return null;
        });
        existing = roles?.find(role => role.name.toLowerCase() === configuredRole.roleName?.toLowerCase()) || null;
    }
    if (existing || !createIfMissing) return existing;

    return guild.roles.create({
        name: configuredRole.roleName,
        reason: "Provision self-selectable RuneScape 3 role"
    }).catch(error => {
        console.warn(`[roleSelector] Could not create role ${configuredRole.roleName} in guild ${guild.id}:`, error);
        return null;
    });
}

export async function upsertSelfRoleSelectorForGuild(guild: Guild): Promise<void> {
    const channel = guild.channels.cache.get(ROLE_SELECTOR_CHANNEL_ID)
        || await guild.channels.fetch(ROLE_SELECTOR_CHANNEL_ID).catch(() => null);
    if (!channel || channel.type !== ChannelType.GuildText) {
        console.warn(`Role selector skipped for guild ${guild.id}: configured channel is missing or is not a text channel.`);
        return;
    }

    await guild.roles.fetch().catch(() => undefined);
    for (const definition of SPECIAL_ROLES) {
        if (guild.roles.cache.some(role => role.name === definition.name)) continue;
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
        if (role) appendAuditEvent("role_studio_special_created", { guildId: guild.id, roleId: role.id, key: definition.id });
    }
    for (const definition of GAME_ROLES) {
        if (guild.roles.cache.some(role => role.name === definition.name)) continue;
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
        if (role) appendAuditEvent("role_studio_game_created", { guildId: guild.id, roleId: role.id, key: definition.id });
    }
    const payload = buildRoleStudioHome();
    const storedMessageId = getGuildPanelMessageId(guild.id, "roleSelector");
    if (storedMessageId) {
        const stored = await channel.messages.fetch(storedMessageId).catch(() => null);
        const edited = await stored?.edit(payload).catch(() => null);
        if (edited) return;
        setGuildPanelMessageId(guild.id, "roleSelector", null);
    }

    const sent = await channel.send(payload).catch(() => null);
    if (!sent) {
        console.warn(`Role selector could not be posted in channel ${ROLE_SELECTOR_CHANNEL_ID}; check bot permissions.`);
        return;
    }
    setGuildPanelMessageId(guild.id, "roleSelector", sent.id);
}

async function resolveOrCreateCountryRole(guild: Guild, country: CountryRoleDefinition): Promise<Role> {
    const name = countryRoleName(country);
    const existing = guild.roles.cache.find(role => role.name === name);
    if (existing) return existing;
    const key = `${guild.id}:${country.code}`;
    const pending = countryRoleCreates.get(key);
    if (pending) return pending;
    const creation = guild.roles.fetch().then(() => {
        const afterFetch = guild.roles.cache.find(role => role.name === name);
        if (afterFetch) return afterFetch;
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

async function replyRoleStudio(
    interaction: ButtonInteraction | StringSelectMenuInteraction,
    payload: ReturnType<typeof buildRoleStudioHome>,
    notice = ""
): Promise<void> {
    if (interaction.message.flags.has(MessageFlags.Ephemeral)) {
        await interaction.update({ ...payload, content: notice });
        return;
    }
    await interaction.reply({ ...payload, content: notice, flags: MessageFlags.Ephemeral });
}

export async function handleRoleStudioInteraction(interaction: Interaction): Promise<boolean> {
    if (!(interaction.isButton() || interaction.isStringSelectMenu())
        || !interaction.customId.startsWith(ROLE_STUDIO_PREFIX)) return false;
    if (!interaction.guild) {
        await interaction.reply({ content: "The Role Studio is available inside the FNT server.", flags: MessageFlags.Ephemeral });
        return true;
    }
    try {
        if (interaction.customId === ROLE_STUDIO_HOME_ID) {
            await replyRoleStudio(interaction, buildRoleStudioHome());
            return true;
        }
        if (interaction.customId === ROLE_STUDIO_REGION_ID && interaction.isStringSelectMenu()) {
            await replyRoleStudio(interaction, buildRoleStudioRegion(interaction.values[0]));
            return true;
        }
        if (interaction.customId.startsWith(ROLE_STUDIO_PAGE_PREFIX) && interaction.isButton()) {
            const [regionId, pageText] = interaction.customId.slice(ROLE_STUDIO_PAGE_PREFIX.length).split(":");
            await replyRoleStudio(interaction, buildRoleStudioRegion(regionId, Number(pageText)));
            return true;
        }
        if (interaction.customId === ROLE_STUDIO_SPECIAL_ID && interaction.isStringSelectMenu()) {
            const definition = SPECIAL_ROLES.find(role => role.id === interaction.values[0]);
            if (!definition) throw new Error("That FNT identity role is unavailable.");
            await guildRoleToggle(interaction, guild => guild.roles.cache.find(role => role.name === definition.name)
                ? Promise.resolve(guild.roles.cache.find(role => role.name === definition.name)!)
                : guild.roles.create({
                    name: definition.name,
                    color: definition.color,
                    hoist: false,
                    mentionable: false,
                    reason: `FNT Role Studio selection: ${definition.id}`
                }), definition.name);
            return true;
        }
        if (interaction.customId === ROLE_STUDIO_GAME_ID && interaction.isStringSelectMenu()) {
            const definition = GAME_ROLES.find(role => role.id === interaction.values[0]);
            if (!definition) throw new Error("That cosmetic game role is unavailable.");
            await guildRoleToggle(interaction, guild => guild.roles.cache.find(role => role.name === definition.name)
                ? Promise.resolve(guild.roles.cache.find(role => role.name === definition.name)!)
                : guild.roles.create({
                    name: definition.name,
                    color: definition.color,
                    hoist: false,
                    mentionable: false,
                    reason: `FNT Role Studio cosmetic game selection: ${definition.id}`
                }), definition.name);
            return true;
        }
        if (interaction.customId === ROLE_STUDIO_COUNTRY_ID && interaction.isStringSelectMenu()) {
            const country = COUNTRY_ROLES.find(entry => entry.code === interaction.values[0]);
            if (!country) throw new Error("That country role is unavailable.");
            await guildRoleToggle(interaction, guild => resolveOrCreateCountryRole(guild, country), countryRoleName(country));
            return true;
        }
    } catch (error) {
        const message = error instanceof Error ? error.message : "The role could not be changed.";
        if (interaction.replied || interaction.deferred) await interaction.followUp({ content: message, flags: MessageFlags.Ephemeral });
        else await interaction.reply({ content: message, flags: MessageFlags.Ephemeral });
    }
    return false;
}

async function guildRoleToggle(
    interaction: ButtonInteraction | StringSelectMenuInteraction,
    resolveRole: (guild: Guild) => Promise<Role>,
    label: string
): Promise<void> {
    const guild = interaction.guild;
    if (!guild) throw new Error("This role control requires a Discord server.");
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const member = await guild.members.fetch({ user: interaction.user.id, force: true });
    const role = await resolveRole(guild);
    const removing = member.roles.cache.has(role.id);
    if (removing) await member.roles.remove(role, `FNT Role Studio toggle by ${interaction.user.id}`);
    else await member.roles.add(role, `FNT Role Studio toggle by ${interaction.user.id}`);
    appendAuditEvent(removing ? "role_studio_role_removed" : "role_studio_role_added", {
        guildId: guild.id, userId: interaction.user.id, roleId: role.id, roleName: label
    });
    await interaction.editReply({
        content: removing ? `${label} removed.` : `${label} added. Select it again anytime to remove it.`,
        allowedMentions: { parse: [] }
    });
}

function buildTemporaryVoicePanelPayload() {
    const embed = brandLiveEmbed(new EmbedBuilder()
        .setColor(0x0f766e)
        .setTitle("Create Your VC")
        .setDescription("Create your room anytime. If disconnected, use the room link in the response to join; connected members are moved automatically. Empty rooms close automatically."),
    "Temporary Voice Access", "Private room controls");
    const button = new ButtonBuilder()
        .setCustomId(TEMP_VOICE_PANEL_BUTTON_ID)
        .setLabel("Create my VC")
        .setEmoji("🔊")
        .setStyle(ButtonStyle.Success);

    return {
        embeds: [embed],
        components: [new ActionRowBuilder<ButtonBuilder>().addComponents(button)],
        allowedMentions: { parse: [] as const }
    };
}

export async function ensureTemporaryVoicePanelForGuild(guild: Guild): Promise<void> {
    const category = guild.channels.cache.get(TEMP_VOICE_CATEGORY_ID)
        || await guild.channels.fetch(TEMP_VOICE_CATEGORY_ID).catch(() => null);
    if (!category || category.type !== ChannelType.GuildCategory) {
        console.warn(`Temporary voice panel skipped for guild ${guild.id}: category ${TEMP_VOICE_CATEGORY_ID} was not found.`);
        return;
    }

    let panelChannel = guild.channels.cache.find(channel =>
        channel.type === ChannelType.GuildText
        && channel.parentId === category.id
        && channel.name === TEMP_VOICE_PANEL_CHANNEL_NAME
    ) || null;
    if (!panelChannel) {
        panelChannel = await guild.channels.create({
            name: TEMP_VOICE_PANEL_CHANNEL_NAME,
            type: ChannelType.GuildText,
            parent: category.id,
            topic: "Create a temporary voice room with the button below."
        }).catch(() => null);
    }
    if (!panelChannel || panelChannel.type !== ChannelType.GuildText) {
        console.warn(`Temporary voice panel could not be created in category ${category.id}; check Manage Channels and channel permissions.`);
        return;
    }

    const payload = buildTemporaryVoicePanelPayload();
    const storedMessageId = getGuildPanelMessageId(guild.id, "voiceCreator");
    if (storedMessageId) {
        const stored = await panelChannel.messages.fetch(storedMessageId).catch(() => null);
        const edited = await stored?.edit(payload).catch(() => null);
        if (edited) return;
        setGuildPanelMessageId(guild.id, "voiceCreator", null);
    }

    const sent = await panelChannel.send(payload).catch(() => null);
    if (!sent) {
        console.warn(`Temporary voice panel could not be posted in channel ${panelChannel.id}; check Send Messages and Embed Links.`);
        return;
    }
    setGuildPanelMessageId(guild.id, "voiceCreator", sent.id);
}

export async function cleanupEmptyTemporaryVoiceChannel(guild: Guild, channelId: string): Promise<void> {
    const channel = await guild.channels.fetch(channelId).catch(() => null);
    const hasOwnerMarker = Boolean(channel && (
        /^temp-vc-[a-z0-9-]+-\d{17,20}$/.test(channel.name)
        || /^temp-vc-\d{17,20}-[a-z0-9-]+$/.test(channel.name)
    ));
    if (!channel
        || channel.type !== ChannelType.GuildVoice
        || channel.parentId !== TEMP_VOICE_CATEGORY_ID
        || !hasOwnerMarker
        || channel.members.size > 0) return;

    await channel.delete("Temporary voice room is empty").catch(error => {
        console.warn(`[voice] Could not delete empty temporary channel ${channelId}:`, error);
    });
}
