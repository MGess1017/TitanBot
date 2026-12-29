import {
    ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, ModalBuilder,
    StringSelectMenuBuilder, TextInputBuilder, TextInputStyle
} from "discord.js";
import { CLAN_HEX_COLOR_PATTERN, CLAN_TAG_PATTERN, type Clan, type ClanCustomization } from "./clans";

export const CLAN_PREFIX = "clan:";
export const CLAN_PANEL_TITLE = "FNTCORD | CLAN NEXUS";

export function buildClanLauncher() {
    return {
        embeds: [new EmbedBuilder()
            .setColor(0x8b5cf6)
            .setTitle(CLAN_PANEL_TITLE)
            .setDescription([
                "## The Million-XP Society",
                "Forge an identity, recruit without a roster cap, and place your clan insignia on every XP player card.",
                "",
                "**Clan powers:** unlimited members, applications, hierarchical officers, private announcements/voice, seasonal achievements, badge enforcement and full identity customization.",
                "",
                "-# Access is granted automatically at 1,000,000 server XP. Clan leadership controls remain enforced by the bot."
            ].join("\n"))
            .setFooter({ text: "CREATE • RECRUIT • CUSTOMIZE • DOMINATE" })],
        components: [new ActionRowBuilder<ButtonBuilder>().addComponents(
            new ButtonBuilder().setCustomId(`${CLAN_PREFIX}open`).setLabel("My Clan").setEmoji("🛡️").setStyle(ButtonStyle.Primary),
            new ButtonBuilder().setCustomId(`${CLAN_PREFIX}create`).setLabel("Create Clan").setEmoji("✨").setStyle(ButtonStyle.Success),
            new ButtonBuilder().setCustomId(`${CLAN_PREFIX}browse`).setLabel("Clan Directory").setEmoji("🌐").setStyle(ButtonStyle.Secondary)
        )],
        allowedMentions: { parse: [] as const }
    };
}

export function buildClanWorkspace(clan: Clan, userId: string) {
    const leader = clan.leaderId === userId;
    const senior = leader || clan.seniorOfficerIds.includes(userId);
    const officer = senior || clan.officerIds.includes(userId);
    const rows = [
        new ActionRowBuilder<ButtonBuilder>().addComponents(
            new ButtonBuilder().setCustomId(`${CLAN_PREFIX}roster:${clan.id}:0`).setLabel("Roster & Ranks").setStyle(ButtonStyle.Primary),
            new ButtonBuilder().setCustomId(`${CLAN_PREFIX}banking:${clan.id}`).setLabel("Treasury & Raids").setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId(`${CLAN_PREFIX}leave:${clan.id}`).setLabel("Leave Clan").setStyle(ButtonStyle.Danger)
        )
    ];
    if (officer) {
        rows.push(new ActionRowBuilder<ButtonBuilder>().addComponents(
            new ButtonBuilder().setCustomId(`${CLAN_PREFIX}invite:${clan.id}`).setLabel("Invite Player").setEmoji("📨").setStyle(ButtonStyle.Success),
            ...(leader ? [
                new ButtonBuilder().setCustomId(`${CLAN_PREFIX}identity:${clan.id}`).setLabel("Identity").setEmoji("🎨").setStyle(ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId(`${CLAN_PREFIX}about:${clan.id}`).setLabel("Lore & Policy").setEmoji("📝").setStyle(ButtonStyle.Secondary)
            ] : [])
        ));
    }
    if (senior && clan.applications.length) {
        rows.push(new ActionRowBuilder<ButtonBuilder>().addComponents(
            new ButtonBuilder().setCustomId(`${CLAN_PREFIX}applications:${clan.id}`).setLabel(`Applications (${clan.applications.length})`)
                .setEmoji("📥").setStyle(ButtonStyle.Success)
        ));
    }
    if (leader) {
        rows.push(new ActionRowBuilder<ButtonBuilder>().addComponents(
            new ButtonBuilder().setCustomId(`${CLAN_PREFIX}manage:${clan.id}`).setLabel("Leadership Controls").setEmoji("👑").setStyle(ButtonStyle.Primary),
            ...(clan.bannedUserIds.length ? [
                new ButtonBuilder().setCustomId(`${CLAN_PREFIX}bans:${clan.id}`).setLabel(`Bans (${clan.bannedUserIds.length})`).setStyle(ButtonStyle.Secondary)
            ] : []),
            new ButtonBuilder().setCustomId(`${CLAN_PREFIX}disband:${clan.id}`).setLabel("Disband Clan").setEmoji("⚠️").setStyle(ButtonStyle.Danger)
        ));
    }
    return {
        embeds: [new EmbedBuilder()
            .setColor(Number.parseInt(clan.color.slice(1), 16))
            .setTitle(`${clan.badge} ${clan.name} [${clan.tag}]`)
            .setDescription(clan.description || "No clan description has been written yet.")
            .addFields(
                { name: "Motto", value: clan.motto || "No motto", inline: false },
                { name: "Leader", value: `<@${clan.leaderId}>`, inline: true },
                { name: "Members", value: clan.memberIds.length.toLocaleString("en-US"), inline: true },
                { name: "Seasonal Honors", value: clan.achievementIds.length
                    ? clan.achievementIds.map(id => id.replace(/^[^-]+:/, "")).join(" • ")
                    : "Earn 100K seasonal clan XP to unlock the first honor.", inline: false },
                { name: "Recruiting", value: clan.joinPolicy === "open" ? "Open enrollment" : "Invite only", inline: true },
                { name: "Your Authority", value: leader ? "👑 Leader" : officer ? "🛡️ Officer" : "Member", inline: true },
                { name: "Private HQ", value: [
                    clan.announcementChannelId ? `<#${clan.announcementChannelId}>` : "Announcements pending",
                    clan.voiceChannelId ? `<#${clan.voiceChannelId}>` : "Voice HQ pending"
                ].join("\n"), inline: false },
                { name: "Clan Badge", value: `${clan.badge} \`${clan.tag}\` — shown permanently on member XP cards unless the leader hides it.`, inline: false }
            )
            .setFooter({ text: `CLAN NEXUS • ${clan.memberIds.length.toLocaleString("en-US")} / ∞ members` })
            .setTimestamp(clan.updatedAt)],
        components: rows,
        allowedMentions: { parse: [] as const }
    };
}

export function buildClanCreateModal(): ModalBuilder {
    return new ModalBuilder().setCustomId(`${CLAN_PREFIX}create_submit`).setTitle("Forge a clan")
        .addComponents(
            textRow("name", "Clan name (3-40)", "", true, 40),
            textRow("tag", "Tag (2-5 letters or numbers)", "", true, 5),
            textRow("badge", "Badge symbol / icon", "◆", true, 12),
            textRow("color", "Accent hex color", "#8B5CF6", true, 7),
            textRow("motto", "Founding motto", "", false, 100)
        );
}

export function buildClanIdentityModal(clan: Clan): ModalBuilder {
    return new ModalBuilder().setCustomId(`${CLAN_PREFIX}identity_submit:${clan.id}`).setTitle("Customize clan identity")
        .addComponents(
            textRow("name", "Clan name", clan.name, true, 40),
            textRow("tag", "Tag", clan.tag, true, 5),
            textRow("badge", "Badge symbol / icon", clan.badge, true, 12),
            textRow("color", "Accent hex color", clan.color, true, 7),
            textRow("motto", "Motto", clan.motto, false, 100)
        );
}

export function buildClanAboutModal(clan: Clan): ModalBuilder {
    const policy = new TextInputBuilder().setCustomId("policy").setLabel("Join policy: open, invite, or application")
        .setStyle(TextInputStyle.Short).setValue(clan.joinPolicy).setRequired(true).setMaxLength(11);
    return new ModalBuilder().setCustomId(`${CLAN_PREFIX}about_submit:${clan.id}`).setTitle("Customize clan lore")
        .addComponents(
            new ActionRowBuilder<TextInputBuilder>().addComponents(new TextInputBuilder().setCustomId("description")
                .setLabel("Clan description").setStyle(TextInputStyle.Paragraph).setRequired(false).setMaxLength(500).setValue(clan.description)),
            new ActionRowBuilder<TextInputBuilder>().addComponents(policy)
        );
}

function textRow(id: string, label: string, value: string, required: boolean, maxLength: number) {
    const input = new TextInputBuilder().setCustomId(id).setLabel(label).setStyle(TextInputStyle.Short)
        .setRequired(required).setMaxLength(maxLength);
    if (value) input.setValue(value);
    return new ActionRowBuilder<TextInputBuilder>().addComponents(input);
}

export function readClanCustomization(fields: {
    getTextInputValue(customId: string): string;
}, current?: Clan): ClanCustomization {
    return {
        name: fields.getTextInputValue("name"),
        tag: fields.getTextInputValue("tag"),
        badge: fields.getTextInputValue("badge"),
        color: fields.getTextInputValue("color"),
        motto: fields.getTextInputValue("motto"),
        description: current?.description || "",
        joinPolicy: current?.joinPolicy || "open"
    };
}

export function validatePanelCustomizationInputs(tag: string, color: string): void {
    if (!CLAN_TAG_PATTERN.test(tag.trim().toUpperCase())) throw new Error("Tag must be 2-5 uppercase letters or numbers.");
    if (!CLAN_HEX_COLOR_PATTERN.test(color.trim().toUpperCase())) throw new Error("Use a six-digit color such as #8B5CF6.");
}

export type ClanLeaderboardLine = { clan: Clan; totalXp: number; seasonalXp: number };

export function buildClanDirectory(clans: Clan[], leaderboard: ClanLeaderboardLine[] = []) {
    const visible = clans.slice(0, 25);
    const embed = new EmbedBuilder()
        .setColor(0x38bdf8)
        .setTitle("Clan Directory & Leaderboard")
        .setDescription(visible.length
            ? visible.map((clan, index) =>
                `### ${index + 1}. ${clan.badge} ${clan.name} [${clan.tag}]\n`
                + `${clan.motto || "No motto"}\n`
                +                 `**${clan.memberIds.length.toLocaleString("en-US")} / ∞ members** • ${clan.joinPolicy === "open" ? "Open" : clan.joinPolicy === "application" ? "Applications" : "Invite only"}`).join("\n\n").slice(0, 3000)
            : "No clans have been founded yet. Open **Create Clan** to establish the first dynasty.")
        .addFields(leaderboard.length ? {
            name: "Clan Power Ranking",
            value: leaderboard.slice(0, 10).map((line, index) =>
                `**${index + 1}. ${line.clan.badge} ${line.clan.name}** — ${line.totalXp.toLocaleString("en-US")} XP • ${line.seasonalXp.toLocaleString("en-US")} seasonal`).join("\n").slice(0, 1024),
            inline: false
        } : { name: "Clan Power Ranking", value: "No ranked clans yet.", inline: false })
        .setFooter({ text: `Showing ${visible.length} of ${clans.length} clans • Unlimited roster size` });
    if (!visible.length) return { embeds: [embed], components: [], allowedMentions: { parse: [] as const } };
    return {
        embeds: [embed],
        components: [new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
            new StringSelectMenuBuilder().setCustomId(`${CLAN_PREFIX}directory`).setPlaceholder("Select a clan to inspect or join")
                .addOptions(visible.map(clan => ({
                    label: `${clan.name} [${clan.tag}]`.slice(0, 100),
                    description: `${clan.memberIds.length.toLocaleString("en-US")} members • ${clan.joinPolicy === "open" ? "Open" : clan.joinPolicy === "application" ? "Applications" : "Invite only"}`.slice(0, 100),
                    value: clan.id
                })))
        )],
        allowedMentions: { parse: [] as const }
    };
}

export function buildClanPreview(clan: Clan) {
    return {
        embeds: [new EmbedBuilder()
            .setColor(Number.parseInt(clan.color.slice(1), 16))
            .setTitle(`${clan.badge} ${clan.name} [${clan.tag}]`)
            .setDescription(clan.description || clan.motto || "No description.")
            .addFields(
                { name: "Leader", value: `<@${clan.leaderId}>`, inline: true },
                { name: "Roster", value: `${clan.memberIds.length.toLocaleString("en-US")} / ∞`, inline: true },
                { name: "Recruiting", value: clan.joinPolicy === "open" ? "Open" : clan.joinPolicy === "application" ? "Applications accepted" : "Invite required", inline: true }
            )],
        components: [new ActionRowBuilder<ButtonBuilder>().addComponents(
            new ButtonBuilder().setCustomId(`${CLAN_PREFIX}${clan.joinPolicy === "application" ? "apply" : "join"}:${clan.id}`)
                .setLabel(clan.joinPolicy === "application" ? "Apply to Clan" : "Join Clan").setStyle(ButtonStyle.Success)
        )],
        allowedMentions: { parse: [] as const }
    };
}

export function buildClanApplicationModal(clan: Clan): ModalBuilder {
    return new ModalBuilder().setCustomId(`${CLAN_PREFIX}apply_submit:${clan.id}`).setTitle(`Apply: ${clan.name}`.slice(0, 45))
        .addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(
            new TextInputBuilder().setCustomId("message").setLabel("Why should this clan accept you?")
                .setStyle(TextInputStyle.Paragraph).setRequired(true).setMinLength(10).setMaxLength(500)
        ));
}
