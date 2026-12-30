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
