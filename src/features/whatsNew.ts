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
