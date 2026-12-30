"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.OWNER_PREFIX = exports.OWNER_PANEL_TITLE = void 0;
exports.ownerNavigation = ownerNavigation;
exports.buildOwnerLauncher = buildOwnerLauncher;
exports.buildOwnerWorkspace = buildOwnerWorkspace;
exports.buildFulfillmentModal = buildFulfillmentModal;
exports.buildOwnerModal = buildOwnerModal;
exports.buildBrandReasonModal = buildBrandReasonModal;
exports.buildBrandColorModal = buildBrandColorModal;
exports.buildOwnerConfirmation = buildOwnerConfirmation;
const discord_js_1 = require("discord.js");
const botSettings_1 = require("./botSettings");
const ownerControls_1 = require("../game/ownerControls");
const brandSettings_1 = require("./brandSettings");
const brand_1 = require("../bot/ui/brand");
exports.OWNER_PANEL_TITLE = "FNTCORD | Owner Control";
exports.OWNER_PREFIX = "owner:";
function ownerNavigation(workspace) {
    const button = (action, label) => new discord_js_1.ButtonBuilder()
        .setCustomId(`${exports.OWNER_PREFIX}${action}:${workspace.id}`).setLabel(label).setStyle(discord_js_1.ButtonStyle.Secondary);
    return new discord_js_1.ActionRowBuilder().addComponents(button("home", "Home"), button("back", "Back"), button("refresh", "Refresh"), button("customize", "Brand Studio"));
}
function buildOwnerLauncher() {
    const theme = (0, brand_1.getDigitalCommandTheme)("owner operations");
    return {
        embeds: [new discord_js_1.EmbedBuilder().setColor(theme.color).setTitle(exports.OWNER_PANEL_TITLE)
                .setDescription("Owner-only player controls, moderation limits, and feature management.\nOpen a private workspace to begin.")
                .setThumbnail((0, brand_1.getBrandLogoAttachmentUrl)())
                .setImage((0, brand_1.getDigitalBannerUrl)(theme))
                .setFooter({ text: "FNTCORD / AUTHORIZED OWNERS ONLY" })],
        components: [new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.ButtonBuilder().setCustomId(`${exports.OWNER_PREFIX}start`).setLabel("Open Owner Control").setStyle(discord_js_1.ButtonStyle.Primary))],
        allowedMentions: { parse: [] }
    };
}
function buildOwnerWorkspace(workspace, summary, detailFields = []) {
    const id = (action) => `${exports.OWNER_PREFIX}${action}:${workspace.id}`;
    const select = (action, placeholder, choices, current) => new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.StringSelectMenuBuilder().setCustomId(id(action)).setPlaceholder(placeholder)
        .addOptions(choices.map(choice => ({ ...choice, default: choice.value === current }))));
    const titles = {
        home: "Owner Control", values: "Player Values", quotas: "Moderation Limits",
        features: "Feature Controls", guardrails: "Guardrails & History",
        reviews: "Store Review Log", brand: "B3AR Brand Studio"
    };
    const brandDraft = workspace.brandDraft || { ...brandSettings_1.DEFAULT_BRAND_DRAFT };
    const theme = (0, brand_1.getDigitalCommandTheme)("owner operations", brandDraft);
    const previewMark = workspace.page === "brand" ? (0, brand_1.getB3arBrandMark)(brandDraft) : "";
    const embed = new discord_js_1.EmbedBuilder().setColor(theme.color)
        .setTitle(`${previewMark ? `${previewMark} ` : ""}FNTCORD | ${titles[workspace.page]}`)
        .setDescription(summary).setFooter({ text: "PRIVATE / CHANGES REQUIRE CONFIRMATION / SESSION EXPIRES IN 15 MINUTES" });
    if (workspace.page === "brand") {
        embed.setThumbnail((0, brand_1.getBrandLogoAttachmentUrl)(brandDraft)).setImage((0, brand_1.getDigitalBannerUrl)(theme));
    }
    if (detailFields.length)
        embed.addFields(detailFields.slice(0, 10));
    const components = [];
    if (workspace.page === "home") {
        components.push(select("page", "Choose an owner workspace", [
            { value: "values", label: "Player XP, FN Tokenz & Access Points" },
            { value: "quotas", label: "Ban / Kick Limits" }, { value: "features", label: "Feature & XP Rate Controls" },
            { value: "guardrails", label: "Guardrails & Recent History" },
            { value: "reviews", label: "Store Fulfillment & Review Log" },
            { value: "brand", label: "B3AR Brand Studio" }
        ]));
    }
    else if (workspace.page === "values") {
        components.push(new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.UserSelectMenuBuilder().setCustomId(id("player")).setPlaceholder("Choose a player").setMaxValues(1)), select("field", "Player value", Object.entries(ownerControls_1.OWNER_VALUE_FIELDS).map(([value, label]) => ({ value, label })), workspace.field), select("operation", "Adjustment mode", [{ value: "set", label: "Set exact total" }, { value: "add", label: "Add amount" }, { value: "remove", label: "Remove amount" }], workspace.operation), new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.ButtonBuilder().setCustomId(id("amount")).setLabel("Enter Amount").setStyle(discord_js_1.ButtonStyle.Primary).setDisabled(!workspace.targetId)));
    }
    else if (workspace.page === "quotas") {
        components.push(select("scope", "Limit scope", [{ value: "guild", label: "Default for each moderator" }, { value: "member", label: "Individual moderator override" }], workspace.quotaScope));
        if (workspace.quotaScope === "member")
            components.push(new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.UserSelectMenuBuilder().setCustomId(id("quota_user")).setPlaceholder("Choose an admin or 1,000 AP moderator").setMaxValues(1)));
        components.push(select("quota_kind", "Action and calendar timeframe (UTC)", ["ban", "kick"].flatMap(action => ["day", "week", "month"].map(period => ({ value: `${action}_${period}`, label: `${action === "ban" ? "Ban" : "Kick"} / per calendar ${period} (UTC)` }))), `${workspace.quotaAction}_${workspace.period}`));
        components.push(new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.ButtonBuilder().setCustomId(id("quota_edit")).setLabel("Set Allowance").setStyle(discord_js_1.ButtonStyle.Primary)
            .setDisabled(workspace.quotaScope === "member" && !workspace.quotaUserId)));
    }
    else if (workspace.page === "reviews") {
        components.push(new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.ButtonBuilder().setCustomId(id("fulfill")).setLabel("Confirm Store Fulfillment").setStyle(discord_js_1.ButtonStyle.Primary), new discord_js_1.ButtonBuilder().setCustomId(id("reviews_previous")).setLabel("Previous Log Page").setStyle(discord_js_1.ButtonStyle.Secondary).setDisabled(!(workspace.reviewPage || 0)), new discord_js_1.ButtonBuilder().setCustomId(id("reviews_next")).setLabel("Next Log Page").setStyle(discord_js_1.ButtonStyle.Secondary)));
    }
    else if (workspace.page === "features") {
        components.push(select("feature", "Feature switch", Object.entries(botSettings_1.FEATURE_TOGGLES).map(([value, label]) => ({ value, label })), workspace.feature), new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.ButtonBuilder().setCustomId(id("feature_edit")).setLabel("Change Feature State").setStyle(discord_js_1.ButtonStyle.Primary)), select("reward", "XP and cosmetic rate", Object.entries(botSettings_1.REWARD_SETTINGS).map(([value, spec]) => ({ value, label: spec.label })), workspace.reward), new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.ButtonBuilder().setCustomId(id("reward_edit")).setLabel("Set Rate").setStyle(discord_js_1.ButtonStyle.Primary)));
    }
    else if (workspace.page === "brand") {
        components.push(select("brand_logo", "Choose B3AR logo", brandSettings_1.BRAND_LOGOS.map(item => ({
            value: item.id, label: item.name, description: item.description
        })), brandDraft.logo), select("brand_banner", "Choose animated FNT banner", brandSettings_1.BRAND_BANNERS.map(item => ({
            value: item.id, label: item.name, description: item.description
        })), brandDraft.banner), select("brand_palette", "Choose a complete black/red palette", brandSettings_1.BRAND_COLOR_PRESETS.map(item => ({
            value: item.id,
            label: item.name,
            description: `${item.primaryColor} • ${item.secondaryColor} • ${item.accentColor}`
        })), brandSettings_1.BRAND_COLOR_PRESETS.find(item => item.primaryColor === brandDraft.primaryColor
            && item.secondaryColor === brandDraft.secondaryColor
            && item.accentColor === brandDraft.accentColor)?.id), select("brand_emoji", "Choose command emoji style", brandSettings_1.BRAND_EMOJIS.map(item => ({
            value: item.id, label: `${item.preview} ${item.name}`
        })), brandDraft.emoji), new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.ButtonBuilder().setCustomId(id("brand_colors")).setLabel("Exact Colors").setEmoji("🎨").setStyle(discord_js_1.ButtonStyle.Primary), new discord_js_1.ButtonBuilder().setCustomId(id("brand_apply")).setLabel("Apply Brand").setStyle(discord_js_1.ButtonStyle.Success), new discord_js_1.ButtonBuilder().setCustomId(id("brand_reset")).setLabel("Reset Black / Red").setStyle(discord_js_1.ButtonStyle.Danger), new discord_js_1.ButtonBuilder().setCustomId(id("brand_automation"))
            .setLabel((workspace.brandAutomationMode || "automatic") === "automatic" ? "Pause Auto Holidays" : "Enable Auto Holidays")
            .setEmoji("🗓️").setStyle(discord_js_1.ButtonStyle.Primary), new discord_js_1.ButtonBuilder().setCustomId(id("refresh")).setLabel("Refresh Preview").setStyle(discord_js_1.ButtonStyle.Secondary)));
    }
    if (workspace.page !== "brand")
        components.push(ownerNavigation(workspace));
    return { content: "", embeds: [embed], components, attachments: [], allowedMentions: { parse: [] } };
}
function buildFulfillmentModal(workspace) {
    return new discord_js_1.ModalBuilder().setCustomId(`${exports.OWNER_PREFIX}fulfill_modal:${workspace.id}`).setTitle("FNTCORD | Confirm Fulfillment")
        .addComponents(...[["ticket", "Store request ticket number"], ["reason", "Fulfillment details (no private info)"]].map(([id, label]) => new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.TextInputBuilder().setCustomId(id).setLabel(label)
        .setStyle(id === "reason" ? discord_js_1.TextInputStyle.Paragraph : discord_js_1.TextInputStyle.Short).setRequired(true).setMaxLength(id === "reason" ? 300 : 12))));
}
function buildOwnerModal(workspace, action, label, hint, current) {
    const input = new discord_js_1.TextInputBuilder().setCustomId("value").setLabel(label).setStyle(discord_js_1.TextInputStyle.Short)
        .setRequired(true).setMaxLength(80).setPlaceholder(hint);
    if (current !== undefined)
        input.setValue(current);
    return new discord_js_1.ModalBuilder().setCustomId(`${exports.OWNER_PREFIX}${action}:${workspace.id}`).setTitle("FNTCORD | Owner Control").addComponents(new discord_js_1.ActionRowBuilder().addComponents(input), new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.TextInputBuilder().setCustomId("reason")
        .setLabel("Reason for the change").setStyle(discord_js_1.TextInputStyle.Paragraph).setRequired(true).setMaxLength(300)));
}
function buildBrandReasonModal(workspace, action) {
    return new discord_js_1.ModalBuilder().setCustomId(`${exports.OWNER_PREFIX}${action}:${workspace.id}`).setTitle("FNTCORD | Confirm Brand Update")
        .addComponents(new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.TextInputBuilder().setCustomId("reason").setLabel("Reason for the brand change")
        .setStyle(discord_js_1.TextInputStyle.Paragraph).setRequired(true).setMaxLength(300)));
}
function buildBrandColorModal(workspace) {
    const draft = workspace.brandDraft || brandSettings_1.DEFAULT_BRAND_DRAFT;
    const fields = [
        ["primary", "Primary / command red (#RRGGBB)", draft.primaryColor],
        ["secondary", "Secondary / blackout (#RRGGBB)", draft.secondaryColor],
        ["accent", "Accent / deep red (#RRGGBB)", draft.accentColor]
    ];
    return new discord_js_1.ModalBuilder().setCustomId(`${exports.OWNER_PREFIX}brand_colors_modal:${workspace.id}`).setTitle("FNTCORD | Brand Colors")
        .addComponents(...fields.map(([id, label, value]) => new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.TextInputBuilder().setCustomId(id).setLabel(label).setStyle(discord_js_1.TextInputStyle.Short)
        .setRequired(true).setMaxLength(7).setValue(value))), new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.TextInputBuilder().setCustomId("reason").setLabel("Reason for the color change")
        .setStyle(discord_js_1.TextInputStyle.Paragraph).setRequired(true).setMaxLength(300)));
}
function buildOwnerConfirmation(workspace, confirmationId, description) {
    const theme = (0, brand_1.getDigitalCommandTheme)("owner operations");
    return {
        content: "",
        embeds: [new discord_js_1.EmbedBuilder().setColor(theme.color).setTitle("FNTCORD | Confirm Owner Change").setDescription(description)
                .setThumbnail((0, brand_1.getBrandLogoAttachmentUrl)())],
        components: [
            new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.ButtonBuilder().setCustomId(`${exports.OWNER_PREFIX}confirm:${workspace.id}:${confirmationId}`).setLabel("Confirm Change").setStyle(discord_js_1.ButtonStyle.Danger), new discord_js_1.ButtonBuilder().setCustomId(`${exports.OWNER_PREFIX}cancel:${workspace.id}`).setLabel("Cancel").setStyle(discord_js_1.ButtonStyle.Secondary)), ownerNavigation(workspace)
        ],
        attachments: [], allowedMentions: { parse: [] }
    };
}
