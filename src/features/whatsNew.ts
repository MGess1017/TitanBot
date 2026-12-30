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
