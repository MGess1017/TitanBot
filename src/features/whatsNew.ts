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
    id: "fnt-patch-068",
    title: "FNTCORD — Patch 068: TitanBot Reliability & Interaction Upgrade",
    intro: "Six focused upgrade batches improve ticket operations, economy safety, casino settlement, pet trades, PMC loadouts, reward receipts and Command Hub navigation without changing AP.",
    sections: [
        {
            name: "01 • Tickets & Reports",
            lines: [
                "Transcript retention now rolls back safely on save failure and removes only verified in-directory exports after ticket records commit.",
                "Archived SLA clocks stop escalating, analytics use persisted intake categories, and evidence limits are explicit."
            ]
        },
        {
            name: "02 • Economy & Casinos",
            lines: [
                "Invalid token arithmetic and unsafe balances now fail without mutation; all existing prices and payout tables remain unchanged.",
                "Shop purchases, sales, quick games, table games, slots and crash settle transactionally with rollback protection."
            ]
        },
        {
            name: "03 • Pets & PMC",
            lines: [
                "Interrupted pet trades compensate token transfers, while stale battles and duplicate trade completion remain blocked.",
                "Raid loadouts reject unowned or wrong-kind gear, and reward receipts keep durable duplicate-claim protection."
            ]
        },
        {
            name: "04 • Command Hub & Operations",
            lines: [
                "The Command Hub adds direct raid, pet, shop, daily and casino goal routes with consistent Home, Back and Refresh controls.",
                "Startup, persistence recovery, health reporting, backup restore and shutdown flush behavior remain PM2/VPS compatible."
            ]
        }
    ],
    footer: "FNTCORD • Patch 068 • Reliability & Interaction Upgrade"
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
