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
    id: "fnt-patch-076",
    title: "FNTCORD — Patch 076: Pet Sanctuary Full Recovery",
    intro: "The complete production pet sanctuary was recovered from the verified VPS SQLite snapshot, merged with newer eggs, and protected against any future empty-store backup overwrite.",
    sections: [
        {
            name: "01 • Full Pet Recovery",
            lines: [
                "Restored 209 pets, 72 prior eggs, 479 archive records, 309 ancestry records, trades, battles, hatchery settings, showcase state and cosmetics.",
                "Merged the two newest post-reset eggs, bringing the restored sanctuary to 209 pets and 74 eggs without duplication."
            ]
        },
        {
            name: "02 • Reset Prevention",
            lines: [
                "Pet startup now refuses to continue when an empty active store is paired with a non-empty pet backup.",
                "Backups now fail closed instead of replacing a healthy non-empty pet database with an empty snapshot."
            ]
        },
        {
            name: "03 • Verified Favorites",
            lines: [
                "Rimefang Beast and the selected-pet, recent-pet, collection, showcase and hatchery state were restored from the authoritative VPS database.",
                "The recovery preserves newer eggs by ID and keeps the SQLite integrity check at OK."
            ]
        },
        {
            name: "04 • Recovery Tooling",
            lines: [
                "A dry-run-first pet recovery command validates source/current integrity and reports all table counts before apply.",
                "Pet and XP protection remain isolated from AP, FN Token$, PMC XP and unrelated player data."
            ]
        }
    ],
    footer: "FNTCORD • Patch 076 • Pet Sanctuary Full Recovery"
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
