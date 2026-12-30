import {
    ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, ModalBuilder, StringSelectMenuBuilder,
    TextInputBuilder, TextInputStyle, UserSelectMenuBuilder
} from "discord.js";
import { FEATURE_TOGGLES, REWARD_SETTINGS, type FeatureToggle, type RewardSetting } from "./botSettings";
import { OWNER_VALUE_FIELDS, type OwnerValueField, type OwnerValueOperation } from "../game/ownerControls";
import {
    BRAND_BANNERS, BRAND_COLOR_PRESETS, BRAND_EMOJIS, BRAND_LOGOS, DEFAULT_BRAND_DRAFT,
    type BrandAutomationMode, type BrandDraft
} from "./brandSettings";
import {
    getB3arBrandMark, getBrandLogoAttachmentUrl, getDigitalBannerUrl, getDigitalCommandTheme
} from "../bot/ui/brand";

export const OWNER_PANEL_TITLE = "FNTCORD | Owner Control";
export const OWNER_PREFIX = "owner:";
export type OwnerPage = "home" | "values" | "quotas" | "features" | "guardrails" | "reviews" | "brand";
export type OwnerWorkspace = {
    id: string; actorId: string; guildId: string; expiresAt: number; page: OwnerPage;
    targetId: string | null; field: OwnerValueField; operation: OwnerValueOperation;
    quotaUserId: string | null; quotaScope: "guild" | "member"; quotaAction: "ban" | "kick"; period: "day" | "week" | "month";
    feature: FeatureToggle; reward: RewardSetting;
    reviewPage?: number;
    brandDraft?: BrandDraft;
    brandAutomationMode?: BrandAutomationMode;
};

export function ownerNavigation(workspace: OwnerWorkspace) {
    const button = (action: string, label: string) => new ButtonBuilder()
        .setCustomId(`${OWNER_PREFIX}${action}:${workspace.id}`).setLabel(label).setStyle(ButtonStyle.Secondary);
    return new ActionRowBuilder<ButtonBuilder>().addComponents(
        button("home", "Home"), button("back", "Back"), button("refresh", "Refresh"), button("customize", "Brand Studio")
    );
}

export function buildOwnerLauncher() {
    const theme = getDigitalCommandTheme("owner operations");
    return {
        embeds: [new EmbedBuilder().setColor(theme.color).setTitle(OWNER_PANEL_TITLE)
            .setDescription("Owner-only player controls, moderation limits, and feature management.\nOpen a private workspace to begin.")
            .setThumbnail(getBrandLogoAttachmentUrl())
            .setImage(getDigitalBannerUrl(theme))
            .setFooter({ text: "FNTCORD / AUTHORIZED OWNERS ONLY" })],
        components: [new ActionRowBuilder<ButtonBuilder>().addComponents(
            new ButtonBuilder().setCustomId(`${OWNER_PREFIX}start`).setLabel("Open Owner Control").setStyle(ButtonStyle.Primary)
        )],
        allowedMentions: { parse: [] as const }
    };
}

export function buildOwnerWorkspace(workspace: OwnerWorkspace, summary: string, detailFields: Array<{ name: string; value: string }> = []) {
    const id = (action: string) => `${OWNER_PREFIX}${action}:${workspace.id}`;
    const select = (action: string, placeholder: string, choices: Array<{ value: string; label: string; description?: string }>, current?: string) =>
        new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(new StringSelectMenuBuilder().setCustomId(id(action)).setPlaceholder(placeholder)
            .addOptions(choices.map(choice => ({ ...choice, default: choice.value === current }))));
    const titles: Record<OwnerPage, string> = {
        home: "Owner Control", values: "Player Values", quotas: "Moderation Limits",
        features: "Feature Controls", guardrails: "Guardrails & History",
        reviews: "Store Review Log", brand: "B3AR Brand Studio"
    };
    const brandDraft = workspace.brandDraft || { ...DEFAULT_BRAND_DRAFT };
    const theme = getDigitalCommandTheme("owner operations", brandDraft);
    const previewMark = workspace.page === "brand" ? getB3arBrandMark(brandDraft) : "";
    const embed = new EmbedBuilder().setColor(theme.color)
        .setTitle(`${previewMark ? `${previewMark} ` : ""}FNTCORD | ${titles[workspace.page]}`)
        .setDescription(summary).setFooter({ text: "PRIVATE / CHANGES REQUIRE CONFIRMATION / SESSION EXPIRES IN 15 MINUTES" });
    if (workspace.page === "brand") {
        embed.setThumbnail(getBrandLogoAttachmentUrl(brandDraft)).setImage(getDigitalBannerUrl(theme));
    }
    if (detailFields.length) embed.addFields(detailFields.slice(0, 10));
    const components: Array<ReturnType<typeof select> | ActionRowBuilder<ButtonBuilder> | ActionRowBuilder<UserSelectMenuBuilder>> = [];
    if (workspace.page === "home") {
        components.push(select("page", "Choose an owner workspace", [
            { value: "values", label: "Player XP, FN Tokenz & Access Points" },
            { value: "quotas", label: "Ban / Kick Limits" }, { value: "features", label: "Feature & XP Rate Controls" },
            { value: "guardrails", label: "Guardrails & Recent History" },
            { value: "reviews", label: "Store Fulfillment & Review Log" },
            { value: "brand", label: "B3AR Brand Studio" }
        ]));
    } else if (workspace.page === "values") {
        components.push(
            new ActionRowBuilder<UserSelectMenuBuilder>().addComponents(new UserSelectMenuBuilder().setCustomId(id("player")).setPlaceholder("Choose a player").setMaxValues(1)),
            select("field", "Player value", Object.entries(OWNER_VALUE_FIELDS).map(([value, label]) => ({ value, label })), workspace.field),
            select("operation", "Adjustment mode", [{ value: "set", label: "Set exact total" }, { value: "add", label: "Add amount" }, { value: "remove", label: "Remove amount" }], workspace.operation),
            new ActionRowBuilder<ButtonBuilder>().addComponents(
                new ButtonBuilder().setCustomId(id("amount")).setLabel("Enter Amount").setStyle(ButtonStyle.Primary).setDisabled(!workspace.targetId)
            )
        );
    } else if (workspace.page === "quotas") {
        components.push(select("scope", "Limit scope", [{ value: "guild", label: "Default for each moderator" }, { value: "member", label: "Individual moderator override" }], workspace.quotaScope));
        if (workspace.quotaScope === "member") components.push(new ActionRowBuilder<UserSelectMenuBuilder>().addComponents(
            new UserSelectMenuBuilder().setCustomId(id("quota_user")).setPlaceholder("Choose an admin or 1,000 AP moderator").setMaxValues(1)
        ));
        components.push(select("quota_kind", "Action and calendar timeframe (UTC)", ["ban", "kick"].flatMap(action =>
            ["day", "week", "month"].map(period => ({ value: `${action}_${period}`, label: `${action === "ban" ? "Ban" : "Kick"} / per calendar ${period} (UTC)` }))
        ), `${workspace.quotaAction}_${workspace.period}`));
        components.push(new ActionRowBuilder<ButtonBuilder>().addComponents(
            new ButtonBuilder().setCustomId(id("quota_edit")).setLabel("Set Allowance").setStyle(ButtonStyle.Primary)
                .setDisabled(workspace.quotaScope === "member" && !workspace.quotaUserId)
        ));
    } else if (workspace.page === "reviews") {
        components.push(new ActionRowBuilder<ButtonBuilder>().addComponents(
            new ButtonBuilder().setCustomId(id("fulfill")).setLabel("Confirm Store Fulfillment").setStyle(ButtonStyle.Primary),
            new ButtonBuilder().setCustomId(id("reviews_previous")).setLabel("Previous Log Page").setStyle(ButtonStyle.Secondary).setDisabled(!(workspace.reviewPage || 0)),
            new ButtonBuilder().setCustomId(id("reviews_next")).setLabel("Next Log Page").setStyle(ButtonStyle.Secondary)
        ));
    } else if (workspace.page === "features") {
        components.push(
            select("feature", "Feature switch", Object.entries(FEATURE_TOGGLES).map(([value, label]) => ({ value, label })), workspace.feature),
            new ActionRowBuilder<ButtonBuilder>().addComponents(new ButtonBuilder().setCustomId(id("feature_edit")).setLabel("Change Feature State").setStyle(ButtonStyle.Primary)),
            select("reward", "XP and cosmetic rate", Object.entries(REWARD_SETTINGS).map(([value, spec]) => ({ value, label: spec.label })), workspace.reward),
            new ActionRowBuilder<ButtonBuilder>().addComponents(new ButtonBuilder().setCustomId(id("reward_edit")).setLabel("Set Rate").setStyle(ButtonStyle.Primary))
        );
    } else if (workspace.page === "brand") {
        components.push(
            select("brand_logo", "Choose B3AR logo", BRAND_LOGOS.map(item => ({
                value: item.id, label: item.name, description: item.description
            })), brandDraft.logo),
            select("brand_banner", "Choose animated FNT banner", BRAND_BANNERS.map(item => ({
                value: item.id, label: item.name, description: item.description
            })), brandDraft.banner),
            select("brand_palette", "Choose a complete black/red palette", BRAND_COLOR_PRESETS.map(item => ({
                value: item.id,
                label: item.name,
                description: `${item.primaryColor} • ${item.secondaryColor} • ${item.accentColor}`
            })), BRAND_COLOR_PRESETS.find(item =>
                item.primaryColor === brandDraft.primaryColor
                && item.secondaryColor === brandDraft.secondaryColor
                && item.accentColor === brandDraft.accentColor
            )?.id),
            select("brand_emoji", "Choose command emoji style", BRAND_EMOJIS.map(item => ({
                value: item.id, label: `${item.preview} ${item.name}`
            })), brandDraft.emoji),
            new ActionRowBuilder<ButtonBuilder>().addComponents(
                new ButtonBuilder().setCustomId(id("brand_colors")).setLabel("Exact Colors").setEmoji("🎨").setStyle(ButtonStyle.Primary),
                new ButtonBuilder().setCustomId(id("brand_apply")).setLabel("Apply Brand").setStyle(ButtonStyle.Success),
                new ButtonBuilder().setCustomId(id("brand_reset")).setLabel("Reset Black / Red").setStyle(ButtonStyle.Danger),
                new ButtonBuilder().setCustomId(id("brand_automation"))
                    .setLabel((workspace.brandAutomationMode || "automatic") === "automatic" ? "Pause Auto Holidays" : "Enable Auto Holidays")
                    .setEmoji("🗓️").setStyle(ButtonStyle.Primary),
                new ButtonBuilder().setCustomId(id("refresh")).setLabel("Refresh Preview").setStyle(ButtonStyle.Secondary)
            )
        );
    }
    if (workspace.page !== "brand") components.push(ownerNavigation(workspace));
    return { content: "", embeds: [embed], components, attachments: [], allowedMentions: { parse: [] as const } };
}

export function buildFulfillmentModal(workspace: OwnerWorkspace) {
    return new ModalBuilder().setCustomId(`${OWNER_PREFIX}fulfill_modal:${workspace.id}`).setTitle("FNTCORD | Confirm Fulfillment")
        .addComponents(...[["ticket", "Store request ticket number"], ["reason", "Fulfillment details (no private info)"]].map(([id, label]) =>
            new ActionRowBuilder<TextInputBuilder>().addComponents(new TextInputBuilder().setCustomId(id).setLabel(label)
                .setStyle(id === "reason" ? TextInputStyle.Paragraph : TextInputStyle.Short).setRequired(true).setMaxLength(id === "reason" ? 300 : 12))));
}

export function buildOwnerModal(workspace: OwnerWorkspace, action: string, label: string, hint: string, current?: string) {
    const input = new TextInputBuilder().setCustomId("value").setLabel(label).setStyle(TextInputStyle.Short)
        .setRequired(true).setMaxLength(80).setPlaceholder(hint);
    if (current !== undefined) input.setValue(current);
    return new ModalBuilder().setCustomId(`${OWNER_PREFIX}${action}:${workspace.id}`).setTitle("FNTCORD | Owner Control").addComponents(
        new ActionRowBuilder<TextInputBuilder>().addComponents(input),
        new ActionRowBuilder<TextInputBuilder>().addComponents(new TextInputBuilder().setCustomId("reason")
            .setLabel("Reason for the change").setStyle(TextInputStyle.Paragraph).setRequired(true).setMaxLength(300))
    );
}

export function buildBrandReasonModal(workspace: OwnerWorkspace, action: "brand_apply_modal" | "brand_reset_modal" | "brand_automation_modal") {
    return new ModalBuilder().setCustomId(`${OWNER_PREFIX}${action}:${workspace.id}`).setTitle("FNTCORD | Confirm Brand Update")
        .addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(
            new TextInputBuilder().setCustomId("reason").setLabel("Reason for the brand change")
                .setStyle(TextInputStyle.Paragraph).setRequired(true).setMaxLength(300)
        ));
}

export function buildBrandColorModal(workspace: OwnerWorkspace) {
    const draft = workspace.brandDraft || DEFAULT_BRAND_DRAFT;
    const fields = [
        ["primary", "Primary / command red (#RRGGBB)", draft.primaryColor],
        ["secondary", "Secondary / blackout (#RRGGBB)", draft.secondaryColor],
        ["accent", "Accent / deep red (#RRGGBB)", draft.accentColor]
    ] as const;
    return new ModalBuilder().setCustomId(`${OWNER_PREFIX}brand_colors_modal:${workspace.id}`).setTitle("FNTCORD | Brand Colors")
        .addComponents(
            ...fields.map(([id, label, value]) => new ActionRowBuilder<TextInputBuilder>().addComponents(
                new TextInputBuilder().setCustomId(id).setLabel(label).setStyle(TextInputStyle.Short)
                    .setRequired(true).setMaxLength(7).setValue(value)
            )),
            new ActionRowBuilder<TextInputBuilder>().addComponents(
                new TextInputBuilder().setCustomId("reason").setLabel("Reason for the color change")
                    .setStyle(TextInputStyle.Paragraph).setRequired(true).setMaxLength(300)
            )
        );
}

export function buildOwnerConfirmation(workspace: OwnerWorkspace, confirmationId: string, description: string) {
    const theme = getDigitalCommandTheme("owner operations");
    return {
        content: "",
        embeds: [new EmbedBuilder().setColor(theme.color).setTitle("FNTCORD | Confirm Owner Change").setDescription(description)
            .setThumbnail(getBrandLogoAttachmentUrl())],
        components: [
            new ActionRowBuilder<ButtonBuilder>().addComponents(
                new ButtonBuilder().setCustomId(`${OWNER_PREFIX}confirm:${workspace.id}:${confirmationId}`).setLabel("Confirm Change").setStyle(ButtonStyle.Danger),
                new ButtonBuilder().setCustomId(`${OWNER_PREFIX}cancel:${workspace.id}`).setLabel("Cancel").setStyle(ButtonStyle.Secondary)
            ), ownerNavigation(workspace)
        ],
        attachments: [], allowedMentions: { parse: [] as const }
    };
}
