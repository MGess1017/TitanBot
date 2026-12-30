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
    id: "fnt-patch-070",
    title: "FNTCORD — Patch 070: Adaptive Holiday Command System",
    intro: "TitanBot now rotates through major-holiday command themes automatically, adds immediate New Year fireworks styling, and gives authorized owners a private Command Hub route to preview, pause or manually override the active brand.",
    sections: [
        {
            name: "01 • Automatic Holiday Themes",
            lines: [
                "New Year, Valentine's, St. Patrick's, Easter, Memorial Day, Independence Day, Labor Day, Halloween, Veterans Day, Thanksgiving and Christmas windows rotate automatically.",
                "Christmas styling ends before the New Year window, so fireworks colors and presentation activate immediately for December 26-January 5."
            ]
        },
        {
            name: "02 • Owner Brand Studio",
            lines: [
                "Configured owners can open Holiday Brand Studio directly from the private Command Hub dashboard.",
                "The owner sees the active and upcoming holiday, can pause automation, or apply controlled logo, banner, color and emoji overrides."
            ]
        },
        {
            name: "03 • Previous Endgame Batch",
            lines: [
                "Casino protection, durable round receipts, raid content briefs, PMC endgame goals and profile comparison are included.",
                "Pet training streaks, Sir Gru mission summaries and compact shared UI states are also included."
            ]
        },
        {
            name: "04 • Safety & Compatibility",
            lines: [
                "Legacy brand files migrate safely to automatic mode; all new presets use bundled controlled assets and validated colors.",
                "Holiday styling changes presentation only and does not affect AP, rewards, odds, prestige, level progression or existing records."
            ]
        }
    ],
    footer: "FNTCORD • Patch 070 • Adaptive Holiday Command System"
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
