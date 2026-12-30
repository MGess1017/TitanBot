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
