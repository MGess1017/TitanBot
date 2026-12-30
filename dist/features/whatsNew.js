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
    id: "fnt-patch-074",
    title: "FNTCORD — Patch 074: XP Role Recovery & Raid Clarity",
    intro: "XP tier roles now have an explicit live-role recovery safeguard, affected members were restored to verified role floors, and the raid/gear clarity improvements remain included.",
    sections: [
        {
            name: "01 • XP Recovery",
            lines: [
                "Affected human members were restored to at least the XP threshold of the tier role they still held on Discord.",
                "Recovery skipped bots, preserved higher existing XP, and changed no Access Point balances or unrelated player fields."
            ]
        },
        {
            name: "02 • Repeatable Safeguard",
            lines: [
                "A dry-run-first recovery command compares live role membership with disk and creates a backup before applying any repair.",
                "The tool only raises missing XP to proven tier floors; it never lowers a member's XP."
            ]
        },
        {
            name: "03 • Owned Gear Picker",
            lines: [
                "Repair, insure, craft, upgrade, dismantle and loadout flows can select owned items by display name.",
                "Exact Item ID entry remains available as a compatibility fallback."
            ]
        },
        {
            name: "04 • Clear Raid Paths",
            lines: [
                "Raid intel and results now follow numbered planning, route, encounter, rewards and tactical phases.",
                "No route choice, stat, boss detail, reward, progression or AP behavior was removed."
            ]
        }
    ],
    footer: "FNTCORD • Patch 074 • XP Role Recovery & Raid Clarity"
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
