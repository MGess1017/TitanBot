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
    id: "fnt-patch-071",
    title: "FNTCORD — Patch 071: B3AR Seasonal Art Collection",
    intro: "Brand Studio now carries a full seasonal B3AR mascot collection and a dedicated multi-layer animated fireworks finale, with each major-holiday calendar window selecting its matching mascot and banner automatically.",
    sections: [
        {
            name: "01 • Seasonal B3AR Collection",
            lines: [
                "New Year, Valentine, clover, spring, service, liberty, labor, Halloween, honor and harvest B3AR GIF profiles are now available in Brand Studio.",
                "Every seasonal mascot is optimized below Discord's custom emoji size cap while retaining animated particles, glow and the tactical FNT identity."
            ]
        },
        {
            name: "02 • Firework Finale",
            lines: [
                "The New Year and Independence Day windows use a dedicated 24-frame fireworks banner with layered bursts, trails and a premium command frame.",
                "Fireworks animate behind the FNT NEW YEAR FIREWORKS title instead of replacing the banner with a flat color."
            ]
        },
        {
            name: "03 • Automatic Matching",
            lines: [
                "Major-holiday automation selects the matching seasonal logo, banner, emoji and palette together.",
                "Owners can still pause automation or select any bundled seasonal GIF manually from Command Hub Brand Studio."
            ]
        },
        {
            name: "04 • Brand Controls Explained",
            lines: [
                "The palette selector changes the global primary, secondary and accent colors; the logo selector changes B3AR; the banner selector changes the animated command background.",
                "Seasonal art changes presentation only and does not affect AP, rewards, odds, prestige, level progression or records."
            ]
        }
    ],
    footer: "FNTCORD • Patch 071 • B3AR Seasonal Art Collection"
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
