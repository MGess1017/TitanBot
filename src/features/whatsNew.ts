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
