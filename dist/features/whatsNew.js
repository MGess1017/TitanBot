"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.WhatsNewStore = exports.WHATS_NEW_RELEASE = exports.WHATS_NEW_COLOR = void 0;
exports.buildWhatsNewEmbed = buildWhatsNewEmbed;
const fs_extra_1 = __importDefault(require("fs-extra"));
const node_path_1 = __importDefault(require("node:path"));
const discord_js_1 = require("discord.js");
const brand_1 = require("../bot/ui/brand");
exports.WHATS_NEW_COLOR = 0xdc2626;
exports.WHATS_NEW_RELEASE = {
    id: "fnt-patch-077",
    title: "FNTCORD — Patch 077: Game Identity Signals",
    intro: "Signal Studio now includes cosmetic game identity roles for Rob Run, EFT / Escape from Tarkov, Valorant and CSGO in the permanent role channel.",
    sections: [
        {
            name: "01 • Cosmetic Game Roles",
            lines: [
                "Choose Rob Run, EFT, Valorant or CSGO directly from the Signal Studio game selector.",
                "Every game role is reversible, unhoisted, unmentionable and cosmetic only."
            ]
        },
        {
            name: "02 • Rob Run Purple",
            lines: [
                "Rob Run uses the requested purple role color while retaining the FNT game identity style.",
                "Selecting a game again removes it at any time."
            ]
        },
        {
            name: "03 • Dedicated Game Studio",
            lines: [
                "Game roles use a dedicated selector, preserving all 25 existing signal and identity roles without removing anything.",
                "The existing permanent Signal Studio panel updates in channel 1578327971503149157."
            ]
        },
        {
            name: "04 • Safety",
            lines: [
                "Game roles do not change permissions, AP, XP, rewards, raids, tokens, inventory or moderation authority.",
                "Role creation and toggling remain audited and Discord-authorized."
            ]
        }
    ],
    footer: "FNTCORD • Patch 077 • Game Identity Signals"
};
function buildWhatsNewEmbed(release = exports.WHATS_NEW_RELEASE) {
    const theme = (0, brand_1.getDigitalCommandTheme)("holiday announcement");
    return new discord_js_1.EmbedBuilder()
        .setColor(theme.color)
        .setTitle(release.title.slice(0, 256))
        .setDescription(release.intro.slice(0, 4096))
        .addFields(release.sections.slice(0, 25).map(section => ({
        name: section.name.slice(0, 256),
        value: section.lines.map(line => `• ${line}`).join("\n").slice(0, 1024),
        inline: false
    })))
        .setThumbnail((0, brand_1.getBrandLogoAttachmentUrl)())
        .setImage((0, brand_1.getDigitalBannerUrl)(theme))
        .setFooter({ text: release.footer.slice(0, 2048) })
        .setTimestamp();
}
/** Remembers which releases were announced in which channel so each release posts exactly once. */
class WhatsNewStore {
    constructor(filePath, persist = true) {
        this.filePath = filePath;
        this.persist = persist;
        this.posted = {};
        try {
            if (persist && fs_extra_1.default.existsSync(filePath)) {
                const raw = fs_extra_1.default.readJsonSync(filePath);
                if (raw?.posted && typeof raw.posted === "object")
                    this.posted = raw.posted;
            }
        }
        catch {
            this.posted = {};
        }
    }
    hasPosted(releaseId, channelId) {
        return this.posted[releaseId]?.channelId === channelId;
    }
    markPosted(releaseId, channelId, messageId, now = Date.now()) {
        this.posted[releaseId] = { channelId, messageId, at: now };
        if (!this.persist)
            return;
        fs_extra_1.default.ensureDirSync(node_path_1.default.dirname(this.filePath));
        const temp = `${this.filePath}.${process.pid}.tmp`;
        fs_extra_1.default.writeJsonSync(temp, { posted: this.posted }, { spaces: 2 });
        fs_extra_1.default.moveSync(temp, this.filePath, { overwrite: true });
    }
}
exports.WhatsNewStore = WhatsNewStore;
