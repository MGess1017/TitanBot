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
