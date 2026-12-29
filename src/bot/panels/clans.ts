import { randomUUID } from "node:crypto";
import {
    ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, Guild, MessageFlags, ModalBuilder,
    StringSelectMenuBuilder, TextInputBuilder, TextInputStyle, type Interaction
} from "discord.js";
import {
    CLAN_PANEL_TITLE, CLAN_PREFIX, buildClanAboutModal, buildClanCreateModal, buildClanDirectory,
    buildClanApplicationModal, buildClanIdentityModal, buildClanLauncher, buildClanPreview, buildClanWorkspace,
    readClanCustomization
} from "../../features/clanPanel";
import { CLAN_XP_REQUIREMENT, type Clan, type ClanCustomization } from "../../features/clans";
import { BOT_OWNER_USER_ID, CLAN_CHANNEL_ID } from "../core/config";
import {
    clanPanelMessageId, ensureClanChannelAccess, ensureClanInfrastructure, evaluateClanAchievements, getClanLeaderboard, getClanStore,
    rememberClanPanelMessage, removeClanInfrastructure, syncAllClanInfrastructure, syncClanChannelAccess
} from "../core/clans";
import { appendAuditEvent } from "../core/audit";
import { ensureUser } from "../../utils";
import { rejectIfRateLimited } from "../../runtime/rateLimit";
import { COMMAND_RATE_LIMIT_WINDOW_MS } from "../core/config";
import { upsertManagedPanel } from "../ui/panels";
import { privateReplyPayload } from "../ui/panels";
import { beginClanBankDisband, endClanBankDisband } from "../economy/banking";

type ManagementSession = { id: string; userId: string; clanId: string; selectedUserId: string | null; page: number; expiresAt: number };
const sessions = new Map<string, ManagementSession>();

function isEligible(guild: Guild, userId: string): boolean {
    return userId === BOT_OWNER_USER_ID || userId === guild.ownerId || ensureUser(userId).xp >= CLAN_XP_REQUIREMENT;
}

function requireEligible(guild: Guild, userId: string): void {
    if (!isEligible(guild, userId)) throw new Error("Clan HQ unlocks at 1,000,000 server XP.");
}

function createSession(userId: string, clanId: string, page = 0): ManagementSession {
    for (const [id, session] of sessions) {
        if (session.expiresAt <= Date.now() || session.userId === userId) sessions.delete(id);
    }
    if (sessions.size >= 1000) throw new Error("Clan workspaces are busy. Please try again shortly.");
    const session = { id: randomUUID(), userId, clanId, selectedUserId: null, page, expiresAt: Date.now() + 15 * 60_000 };
    sessions.set(session.id, session);
    return session;
}

function getSession(id: string, userId: string, clanId?: string): ManagementSession {
    const session = sessions.get(id);
    if (!session || session.expiresAt <= Date.now() || session.userId !== userId || (clanId && session.clanId !== clanId)) {
        throw new Error("This clan workspace expired. Reopen your clan roster.");
    }
    return session;
}

export async function ensureClanPanelForGuild(guild: Guild): Promise<void> {
    const channel = await ensureClanChannelAccess(guild);
    const payload = buildClanLauncher();
    const sent = await upsertManagedPanel(channel, CLAN_PANEL_TITLE, clanPanelMessageId(guild.id), payload);
    rememberClanPanelMessage(guild.id, sent.id);
    await syncClanChannelAccess(guild, channel);
    await syncAllClanInfrastructure(guild);
    evaluateClanAchievements(guild.id);
}

function memberPage(clan: Clan, session: ManagementSession, actorId: string) {
    const pageSize = 25;
    const pages = Math.max(1, Math.ceil(clan.memberIds.length / pageSize));
    const page = Math.max(0, Math.min(pages - 1, session.page));
    session.page = page;
    const memberIds = clan.memberIds.slice(page * pageSize, (page + 1) * pageSize);
    const selected = memberIds.includes(session.selectedUserId || "") ? session.selectedUserId : null;
    const embed = new EmbedBuilder()
        .setColor(Number.parseInt(clan.color.slice(1), 16))
        .setTitle(`${clan.badge} ${clan.name} • Roster`)
        .setDescription(memberIds.map(id => {
            const role = id === clan.leaderId ? "👑 Leader"
                : clan.seniorOfficerIds.includes(id) ? "⭐ Senior Officer"
                : clan.officerIds.includes(id) ? "🛡️ Officer" : "Member";
            const badge = clan.hiddenBadgeUserIds.includes(id) ? " • badge hidden" : "";
            return `<@${id}> — ${role}${badge}`;
        }).join("\n").slice(0, 4096) || "No members on this page.")
        .setFooter({ text: `Page ${page + 1}/${pages} • ${clan.memberIds.length.toLocaleString("en-US")} members • Unlimited roster` });
    const select = new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
        new StringSelectMenuBuilder()
            .setCustomId(`${CLAN_PREFIX}member:${session.id}`)
            .setPlaceholder("Select a member for leadership actions")
            .addOptions(memberIds.slice(0, 25).map(id => ({
                label: id === clan.leaderId ? "Leader"
                    : clan.seniorOfficerIds.includes(id) ? "Senior Officer"
                    : clan.officerIds.includes(id) ? "Officer" : "Member",
                description: id,
                value: id,
                default: id === selected
            })))
    );
    const navigation = new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder().setCustomId(`${CLAN_PREFIX}page:${session.id}:${page - 1}`).setLabel("Previous").setStyle(ButtonStyle.Secondary).setDisabled(page === 0),
        new ButtonBuilder().setCustomId(`${CLAN_PREFIX}page:${session.id}:${page + 1}`).setLabel("Next").setStyle(ButtonStyle.Secondary).setDisabled(page >= pages - 1)
    );
    const canManage = clan.leaderId === actorId;
    const controls = canManage && selected ? new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder().setCustomId(`${CLAN_PREFIX}senior:${session.id}:${selected}`)
            .setLabel(clan.seniorOfficerIds.includes(selected) ? "Remove Senior" : "Make Senior").setStyle(ButtonStyle.Success)
            .setDisabled(selected === clan.leaderId),
        new ButtonBuilder().setCustomId(`${CLAN_PREFIX}officer:${session.id}:${selected}`).setLabel(clan.officerIds.includes(selected) ? "Remove Officer" : "Make Officer").setStyle(ButtonStyle.Primary).setDisabled(selected === clan.leaderId),
        new ButtonBuilder().setCustomId(`${CLAN_PREFIX}badge:${session.id}:${selected}`).setLabel(clan.hiddenBadgeUserIds.includes(selected) ? "Restore Badge" : "Remove Badge").setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId(`${CLAN_PREFIX}remove:${session.id}:${selected}`).setLabel("Remove Member").setStyle(ButtonStyle.Danger).setDisabled(selected === clan.leaderId),
    ) : null;
    const leadershipControls = canManage && selected ? new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder().setCustomId(`${CLAN_PREFIX}ban:${session.id}:${selected}`).setLabel("Ban Member").setStyle(ButtonStyle.Danger).setDisabled(selected === clan.leaderId),
        new ButtonBuilder().setCustomId(`${CLAN_PREFIX}transfer:${session.id}:${selected}`).setLabel("Transfer Leadership").setStyle(ButtonStyle.Success).setDisabled(selected === clan.leaderId)
    ) : null;
    return {
        embeds: [embed],
        components: [select, navigation, ...(controls ? [controls] : []), ...(leadershipControls ? [leadershipControls] : [])],
        allowedMentions: { parse: [] as const }
    };
}

function inviteModal(clanId: string): ModalBuilder {
    return new ModalBuilder().setCustomId(`${CLAN_PREFIX}invite_submit:${clanId}`).setTitle("Invite a player")
        .addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(
            new TextInputBuilder().setCustomId("user_id").setLabel("Discord user ID")
                .setPlaceholder("Paste the player's 17-21 digit ID").setStyle(TextInputStyle.Short).setRequired(true)
                .setMinLength(17).setMaxLength(21)
        ));
}

export async function handleClanInteraction(interaction: Interaction): Promise<boolean> {
    if (!interaction.isButton() && !interaction.isStringSelectMenu() && !interaction.isModalSubmit()) return false;
    if (!interaction.customId.startsWith(CLAN_PREFIX)) return false;
    try {
        if (!interaction.guild || interaction.channelId !== CLAN_CHANNEL_ID) throw new Error("Use Clan Nexus in its designated private channel.");
        requireEligible(interaction.guild, interaction.user.id);
        rejectIfRateLimited(interaction.user.id, COMMAND_RATE_LIMIT_WINDOW_MS);
        const [, action, id, extra] = interaction.customId.split(":");
        const store = getClanStore();

        if (action === "create" && interaction.isButton()) {
            if (store.forUser(interaction.guild.id, interaction.user.id)) throw new Error("You already belong to a clan.");
            await interaction.showModal(buildClanCreateModal());
            return true;
        }
        if (action === "create_submit" && interaction.isModalSubmit()) {
            const input = readClanCustomization(interaction.fields);
            const clan = store.create(
                interaction.guild.id, interaction.user.id, input, randomUUID(), Date.now(),
                ensureUser(interaction.user.id).xp
            );
            const provisioned = await ensureClanInfrastructure(interaction.guild, clan);
            appendAuditEvent("clan_created", { clanId: clan.id, guildId: clan.guildId, leaderId: clan.leaderId, name: clan.name });
            await interaction.reply({ ...buildClanWorkspace(provisioned.clan, interaction.user.id), flags: MessageFlags.Ephemeral });
            return true;
        }
        if (action === "open" && interaction.isButton()) {
            const clan = store.forUser(interaction.guild.id, interaction.user.id);
            await interaction.reply(clan
                ? { ...buildClanWorkspace(clan, interaction.user.id), flags: MessageFlags.Ephemeral }
                : { content: "You do not belong to a clan. Choose **Create Clan** or browse the directory.", flags: MessageFlags.Ephemeral });
            return true;
        }
        if (action === "banking" && interaction.isButton()) {
            const clan = store.get(id);
            if (!clan || clan.guildId !== interaction.guild.id || !clan.memberIds.includes(interaction.user.id)) {
                throw new Error("You must be a member of this clan.");
            }
            await interaction.reply({
                content: "Use `/banking` to view your treasury, deposit, withdraw, opt in, or raid. Only the leader and senior officers can withdraw or change the clan's raid participation.",
                flags: MessageFlags.Ephemeral
            });
            return true;
        }
        if (action === "browse" && interaction.isButton()) {
            await interaction.reply({ ...buildClanDirectory(store.list(interaction.guild.id), getClanLeaderboard(interaction.guild.id)), flags: MessageFlags.Ephemeral });
            return true;
        }
        if (action === "directory" && interaction.isStringSelectMenu()) {
            const clan = store.get(interaction.values[0]);
            if (!clan || clan.guildId !== interaction.guild.id) throw new Error("That clan is no longer available.");
            await interaction.update(buildClanPreview(clan));
            return true;
        }
        if (action === "join" && interaction.isButton()) {
            const clan = store.join(id, interaction.user.id, ensureUser(interaction.user.id).xp);
            await ensureClanInfrastructure(interaction.guild, clan);
            appendAuditEvent("clan_member_joined", { clanId: clan.id, userId: interaction.user.id });
            await interaction.update(buildClanWorkspace(clan, interaction.user.id));
            return true;
        }
        if (action === "apply" && interaction.isButton()) {
            const clan = store.get(id);
            if (!clan || clan.guildId !== interaction.guild.id) throw new Error("That clan no longer exists.");
            await interaction.showModal(buildClanApplicationModal(clan));
            return true;
        }
        if (action === "apply_submit" && interaction.isModalSubmit()) {
            const clan = store.apply(id, interaction.user.id, interaction.fields.getTextInputValue("message"));
            appendAuditEvent("clan_application_submitted", { clanId: clan.id, userId: interaction.user.id });
            await interaction.reply({
                content: `Application submitted to **${clan.name} [${clan.tag}]**. A senior officer or the leader will review it.`,
                flags: MessageFlags.Ephemeral
            });
            return true;
        }
        if (action === "leave" && interaction.isButton()) {
            const clan = store.get(id);
            if (!clan || clan.guildId !== interaction.guild.id) throw new Error("That clan no longer exists.");
            const removingClan = clan.leaderId === interaction.user.id && clan.memberIds.length === 1;
            if (removingClan) beginClanBankDisband(clan);
            try {
                store.leave(id, interaction.user.id);
            } finally {
                if (removingClan) endClanBankDisband(clan.id);
            }
            const remaining = store.get(id);
            if (remaining) await ensureClanInfrastructure(interaction.guild, remaining);
            else await removeClanInfrastructure(interaction.guild, clan);
            await interaction.update({ content: "You left the clan. Your clan badge has been removed from future XP card renders.", embeds: [], components: [] });
            return true;
        }
        if ((action === "identity" || action === "about") && interaction.isButton()) {
            const clan = store.get(id);
            if (!clan || clan.guildId !== interaction.guild.id || clan.leaderId !== interaction.user.id) throw new Error("Only the clan leader can customize this clan.");
            await interaction.showModal(action === "identity" ? buildClanIdentityModal(clan) : buildClanAboutModal(clan));
            return true;
        }
        if ((action === "identity_submit" || action === "about_submit") && interaction.isModalSubmit()) {
            const clan = store.get(id);
            if (!clan || clan.guildId !== interaction.guild.id || clan.leaderId !== interaction.user.id) throw new Error("Only the clan leader can customize this clan.");
            const input: ClanCustomization = action === "identity_submit"
                ? readClanCustomization(interaction.fields, clan)
                : { ...clan, description: interaction.fields.getTextInputValue("description"), joinPolicy: interaction.fields.getTextInputValue("policy").trim().toLowerCase() as "open" | "invite" | "application" };
            const updated = store.update(id, interaction.user.id, input);
            await ensureClanInfrastructure(interaction.guild, updated);
            appendAuditEvent("clan_customized", { clanId: updated.id, actorId: interaction.user.id });
            await interaction.reply({ ...buildClanWorkspace(updated, interaction.user.id), flags: MessageFlags.Ephemeral });
            return true;
        }
        if (action === "invite" && interaction.isButton()) {
            const clan = store.get(id);
            if (!clan || !clan.memberIds.includes(interaction.user.id)) throw new Error("You are not a member of this clan.");
            await interaction.showModal(inviteModal(id));
            return true;
        }
        if (action === "invite_submit" && interaction.isModalSubmit()) {
            const userId = interaction.fields.getTextInputValue("user_id").trim();
            if (!/^\d{17,21}$/.test(userId)) throw new Error("Enter a valid Discord user ID.");
            if (!interaction.guild.members.cache.has(userId)) await interaction.guild.members.fetch(userId).catch(() => null);
            if (!isEligible(interaction.guild, userId)) {
                throw new Error("That player must reach 1,000,000 server XP before they can enter Clan Nexus.");
            }
            const updated = store.invite(id, interaction.user.id, userId);
            appendAuditEvent("clan_invited", { clanId: id, actorId: interaction.user.id, userId });
            await interaction.reply({ content: `<@${userId}> can now join **${updated.name} [${updated.tag}]** from the Clan Directory.`, flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });
            return true;
        }
        if ((action === "roster" || action === "manage") && interaction.isButton()) {
            const clan = store.get(id);
            if (!clan || !clan.memberIds.includes(interaction.user.id)) throw new Error("You are not a member of this clan.");
            const session = createSession(interaction.user.id, clan.id);
            await interaction.reply({ ...memberPage(clan, session, interaction.user.id), flags: MessageFlags.Ephemeral });
            return true;
        }
        if (action === "member" && interaction.isStringSelectMenu()) {
            const session = getSession(id, interaction.user.id);
            session.selectedUserId = interaction.values[0];
            const clan = store.get(session.clanId);
            if (!clan) throw new Error("That clan no longer exists.");
            await interaction.update(memberPage(clan, session, interaction.user.id));
            return true;
        }
        if (action === "page" && interaction.isButton()) {
            const session = getSession(id, interaction.user.id);
            session.page = Number(extra);
            const clan = store.get(session.clanId);
            if (!clan) throw new Error("That clan no longer exists.");
            await interaction.update(memberPage(clan, session, interaction.user.id));
            return true;
        }
        if (["senior", "officer", "badge", "remove", "ban", "transfer"].includes(action) && interaction.isButton()) {
            const session = getSession(id, interaction.user.id);
            if (extra !== session.selectedUserId) throw new Error("Select that member again before using a leadership action.");
            let clan = store.get(session.clanId);
            if (!clan || clan.leaderId !== interaction.user.id) throw new Error("Only the clan leader can perform that action.");
            if (action === "senior") clan = store.setSeniorOfficer(clan.id, interaction.user.id, extra, !clan.seniorOfficerIds.includes(extra));
            if (action === "officer") clan = store.setOfficer(clan.id, interaction.user.id, extra, !clan.officerIds.includes(extra));
            if (action === "badge") clan = store.setMemberBadge(clan.id, interaction.user.id, extra, clan.hiddenBadgeUserIds.includes(extra));
            if (action === "remove") clan = store.removeMember(clan.id, interaction.user.id, extra);
            if (action === "ban") clan = store.ban(clan.id, interaction.user.id, extra);
            if (action === "transfer") clan = store.transfer(clan.id, interaction.user.id, extra);
            appendAuditEvent(`clan_${action}`, { clanId: clan.id, actorId: interaction.user.id, targetUserId: extra });
            await ensureClanInfrastructure(interaction.guild, clan);
            if (action === "transfer" || action === "remove") session.selectedUserId = null;
            await interaction.update(memberPage(clan, session, interaction.user.id));
            return true;
        }
        if (action === "applications" && interaction.isButton()) {
            const clan = store.get(id);
            if (!clan || !store.isSeniorOfficer(clan, interaction.user.id)) throw new Error("Only the leader or a senior officer can review applications.");
            const applications = clan.applications.slice(0, 25);
            await interaction.reply({
                embeds: [new EmbedBuilder().setColor(Number.parseInt(clan.color.slice(1), 16))
                    .setTitle(`${clan.badge} ${clan.name} • Applications`)
                    .setDescription(applications.length ? applications.map((application, index) =>
                        `${index + 1}. <@${application.userId}>\n${application.message.slice(0, 180)}`).join("\n\n").slice(0, 4000)
                        : "No pending applications.")],
                components: applications.length ? [new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
                    new StringSelectMenuBuilder().setCustomId(`${CLAN_PREFIX}application_select:${clan.id}`)
                        .setPlaceholder("Select an application to review").addOptions(applications.map(application => ({
                            label: application.userId, description: application.message.slice(0, 100), value: application.userId
                        })))
                )] : [],
                flags: MessageFlags.Ephemeral,
                allowedMentions: { parse: [] }
            });
            return true;
        }
        if (action === "bans" && interaction.isButton()) {
            const clan = store.get(id);
            if (!clan || clan.leaderId !== interaction.user.id) throw new Error("Only the clan leader can manage bans.");
            await interaction.reply({
                embeds: [new EmbedBuilder().setColor(Number.parseInt(clan.color.slice(1), 16))
                    .setTitle(`${clan.badge} ${clan.name} • Clan Bans`)
                    .setDescription(clan.bannedUserIds.map(userId => `<@${userId}>`).join("\n") || "No banned players.")],
                components: clan.bannedUserIds.length ? [new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
                    new StringSelectMenuBuilder().setCustomId(`${CLAN_PREFIX}unban:${clan.id}`)
                        .setPlaceholder("Select a player to unban")
                        .addOptions(clan.bannedUserIds.slice(0, 25).map(userId => ({ label: userId, value: userId })))
                )] : [],
                flags: MessageFlags.Ephemeral,
                allowedMentions: { parse: [] }
            });
            return true;
        }
        if (action === "unban" && interaction.isStringSelectMenu()) {
            const clan = store.unban(id, interaction.user.id, interaction.values[0]);
            await interaction.update(buildClanWorkspace(clan, interaction.user.id));
            return true;
        }
        if (action === "application_select" && interaction.isStringSelectMenu()) {
            const clan = store.get(id);
            const userId = interaction.values[0];
            if (!clan || !clan.applications.some(application => application.userId === userId)
                || !store.isSeniorOfficer(clan, interaction.user.id)) throw new Error("That application is no longer reviewable.");
            await interaction.update({
                embeds: [new EmbedBuilder().setColor(Number.parseInt(clan.color.slice(1), 16))
                    .setTitle(`Recruitment Application • ${userId}`)
                    .setDescription(clan.applications.find(application => application.userId === userId)!.message)],
                components: [new ActionRowBuilder<ButtonBuilder>().addComponents(
                    new ButtonBuilder().setCustomId(`${CLAN_PREFIX}application_accept:${clan.id}:${userId}`).setLabel("Accept").setStyle(ButtonStyle.Success),
                    new ButtonBuilder().setCustomId(`${CLAN_PREFIX}application_deny:${clan.id}:${userId}`).setLabel("Deny").setStyle(ButtonStyle.Danger)
                )],
                allowedMentions: { parse: [] }
            });
            return true;
        }
        if ((action === "application_accept" || action === "application_deny") && interaction.isButton()) {
            const clan = store.reviewApplication(id, interaction.user.id, extra, action === "application_accept", ensureUser(extra).xp);
            await ensureClanInfrastructure(interaction.guild, clan);
            appendAuditEvent(`clan_application_${action === "application_accept" ? "approved" : "denied"}`, {
                clanId: id, actorId: interaction.user.id, userId: extra
            });
            await interaction.update({ content: `Application ${action === "application_accept" ? "approved" : "denied"}.`, embeds: [], components: [] });
            return true;
        }
        if (action === "disband" && interaction.isButton()) {
            const clan = store.get(id);
            if (!clan || clan.guildId !== interaction.guild.id || clan.leaderId !== interaction.user.id) throw new Error("Only the clan leader can disband this clan.");
            await interaction.reply({
                content: `Disband **${clan.name} [${clan.tag}]**? Every member will lose the clan badge immediately.`,
                components: [new ActionRowBuilder<ButtonBuilder>().addComponents(
                    new ButtonBuilder().setCustomId(`${CLAN_PREFIX}disband_confirm:${id}`).setLabel("Confirm Disband").setStyle(ButtonStyle.Danger)
                )],
                flags: MessageFlags.Ephemeral,
                allowedMentions: { parse: [] }
            });
            return true;
        }
        if (action === "disband_confirm" && interaction.isButton()) {
            const clan = store.get(id);
            if (!clan || clan.guildId !== interaction.guild.id || clan.leaderId !== interaction.user.id) throw new Error("Only the clan leader can disband this clan.");
            beginClanBankDisband(clan);
            try {
                await removeClanInfrastructure(interaction.guild, clan);
                store.disband(id, interaction.user.id);
            } finally {
                endClanBankDisband(clan.id);
            }
            appendAuditEvent("clan_disbanded", { clanId: id, actorId: interaction.user.id });
            await interaction.update({ content: `**${clan.name} [${clan.tag}]** was disbanded.`, components: [] });
            return true;
        }
    } catch (error) {
        const message = error instanceof Error ? error.message : "The clan action failed.";
        if (interaction.replied || interaction.deferred) await interaction.followUp({
            ...privateReplyPayload({ content: `⚠️ ${message}` }), flags: MessageFlags.Ephemeral
        });
        else await interaction.reply({
            ...privateReplyPayload({ content: `⚠️ ${message}` }), flags: MessageFlags.Ephemeral
        });
        return true;
    }
    return false;
}

