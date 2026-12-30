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
    id: "fnt-patch-075",
    title: "FNTCORD — Patch 075: Durable XP Protection & Historical Recovery",
    intro: "December 16 leaderboard evidence was used to restore exact top-member XP totals, and Server XP now has an independent high-water journal that prevents stale restarts from lowering earned progression.",
    sections: [
        {
            name: "01 • XP Recovery",
            lines: [
                "Ten leaderboard totals from December 16 were restored by exact verified value, while all later higher XP floors remained intact.",
                "Recovery skipped bots and changed no Access Point balances or unrelated player fields."
            ]
        },
        {
            name: "02 • Repeatable Safeguard",
            lines: [
                "An independent XP high-water journal now reconciles stale points snapshots on startup and updates after earned XP gains.",
                "The recovery command still dry-runs live role floors first, backs up before apply, and can synchronize tier roles after exact restoration."
            ]
        },
        {
            name: "03 • Owned Gear Picker",
            lines: [
                "Owned gear selection and phased raid planning/results from Patch 073 remain included.",
                "No item, route, boss, reward or tactical record was removed."
            ]
        },
        {
            name: "04 • Clear Raid Paths",
            lines: [
                "Owner XP corrections remain authoritative through their durable receipts, so legitimate deliberate reductions still work.",
                "The XP journal is isolated from AP, PMC XP, FN Token$, inventories, achievements and raid records."
            ]
        }
    ],
    footer: "FNTCORD • Patch 075 • Durable XP Protection & Historical Recovery"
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
