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
    id: "fnt-patch-072",
    title: "FNTCORD — Patch 072: Living B3AR Seasonal Skins",
    intro: "Seasonal B3AR art now includes genuinely redesigned outfits and headgear, richer animated particles, seven expanded seasonal color spectrums, and a live owner dashboard readout for the active bot skin.",
    sections: [
        {
            name: "01 • Real Seasonal Outfits",
            lines: [
                "New Year, Valentine, clover, spring, Memorial, liberty, labor, Halloween, Veterans and harvest skins now change headgear, armor, accessories and lighting.",
                "The Santa hat is reserved for the Christmas collection; non-Christmas themes no longer reuse the Santa silhouette."
            ]
        },
        {
            name: "02 • Living Animation",
            lines: [
                "B3AR seasonal skins now breathe subtly while theme-matched particles, glow, sparks, petals, stars, clovers and hearts move around the mascot.",
                "New Year and Independence Day also use the dedicated 24-frame fireworks finale banner."
            ]
        },
        {
            name: "03 • Expanded Color Systems",
            lines: [
                "Seven richer palettes add Midnight Spectrum, Rose Nebula, Emerald Luck, Spring Aurora, Liberty Spectrum, Haunted Neon and Harvest Aurora.",
                "Automatic themes now combine their matching outfit, banner, emoji and multi-color seasonal presentation."
            ]
        },
        {
            name: "04 • Command Hub Live Status",
            lines: [
                "Authorized owners see the active bot theme, current B3AR outfit and automatic/manual mode directly on My Dashboard.",
                "Palette changes colors, logo changes the mascot outfit, and banner changes the animated background; progression and AP remain untouched."
            ]
        }
    ],
    footer: "FNTCORD • Patch 072 • Living B3AR Seasonal Skins"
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
