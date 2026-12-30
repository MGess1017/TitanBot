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
    id: "fnt-patch-073",
    title: "FNTCORD — Patch 073: Clear Raid Paths & Stash Selection",
    intro: "Gear actions can now start from owned inventory selections instead of item IDs, while raid planning and results are reorganized into clear numbered phases that preserve every existing calculation and detail.",
    sections: [
        {
            name: "01 • Owned Gear Picker",
            lines: [
                "Repair, insure, upgrade and dismantle now open a private selector listing owned items by display name.",
                "Loadout creation selects owned weapons and armor first; exact Item ID entry remains available as a compatibility fallback."
            ]
        },
        {
            name: "02 • Simple Raid Planning",
            lines: [
                "Raid intel is split into Mission Plan, Route Forecast, Current Condition, Your Loadout and Daily Tactical Layer.",
                "Risk wording is clearer: safer exits, balanced routes and high-risk reward paths now say exactly what changes."
            ]
        },
        {
            name: "03 • Clear Raid Outcomes",
            lines: [
                "Results now follow Mission Outcome, Path Taken, Encounter, Rewards, Recovered Loot, Unlocks and Tactical Details.",
                "No raid fact, stat, route choice, boss detail, reward, or record was removed—only reorganized."
            ]
        },
        {
            name: "04 • Backward Compatibility",
            lines: [
                "Existing slash command names, item IDs, loadout storage and raid balance calculations remain unchanged.",
                "The new visual flow is presentation-only and AP, progression, prices and odds remain untouched."
            ]
        }
    ],
    footer: "FNTCORD • Patch 073 • Clear Raid Paths & Stash Selection"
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
