import fs from "fs-extra";
import path from "node:path";
import { EmbedBuilder } from "discord.js";
import {
    getBrandLogoAttachmentUrl, getDigitalBannerUrl, getDigitalCommandTheme
} from "../bot/ui/brand";

export type WhatsNewSection = { name: string; lines: string[] };
export type WhatsNewRelease = { id: string; title: string; intro: string; sections: WhatsNewSection[]; footer: string };

export const WHATS_NEW_COLOR = 0xdc2626;

export const WHATS_NEW_RELEASE: WhatsNewRelease = {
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

export function buildWhatsNewEmbed(release: WhatsNewRelease = WHATS_NEW_RELEASE): EmbedBuilder {
    const theme = getDigitalCommandTheme("holiday announcement");
    return new EmbedBuilder()
        .setColor(theme.color)
        .setTitle(release.title.slice(0, 256))
        .setDescription(release.intro.slice(0, 4096))
        .addFields(release.sections.slice(0, 25).map(section => ({
            name: section.name.slice(0, 256),
            value: section.lines.map(line => `• ${line}`).join("\n").slice(0, 1024),
            inline: false
        })))
        .setThumbnail(getBrandLogoAttachmentUrl())
        .setImage(getDigitalBannerUrl(theme))
        .setFooter({ text: release.footer.slice(0, 2048) })
        .setTimestamp();
}

export type WhatsNewPostRecord = { channelId: string; messageId: string; at: number };

/** Remembers which releases were announced in which channel so each release posts exactly once. */
export class WhatsNewStore {
    private posted: Record<string, WhatsNewPostRecord> = {};

    constructor(private readonly filePath: string, private readonly persist = true) {
        try {
            if (persist && fs.existsSync(filePath)) {
                const raw = fs.readJsonSync(filePath) as { posted?: unknown };
                if (raw?.posted && typeof raw.posted === "object") this.posted = raw.posted as Record<string, WhatsNewPostRecord>;
            }
        } catch {
            this.posted = {};
        }
    }

    hasPosted(releaseId: string, channelId: string): boolean {
        return this.posted[releaseId]?.channelId === channelId;
    }

    markPosted(releaseId: string, channelId: string, messageId: string, now = Date.now()): void {
        this.posted[releaseId] = { channelId, messageId, at: now };
        if (!this.persist) return;
        fs.ensureDirSync(path.dirname(this.filePath));
        const temp = `${this.filePath}.${process.pid}.tmp`;
        fs.writeJsonSync(temp, { posted: this.posted }, { spaces: 2 });
        fs.moveSync(temp, this.filePath, { overwrite: true });
    }
}
