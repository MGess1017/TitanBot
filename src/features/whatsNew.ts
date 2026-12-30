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
    id: "fnt-patch-077",
    title: "FNTCORD — Patch 077: Game Identity Signals",
    intro: "Signal Studio now includes cosmetic game identity roles for Rob Run, EFT / Escape from Tarkov, Valorant and CSGO in the permanent role channel.",
    sections: [
        {
            name: "01 • Cosmetic Game Roles",
            lines: [
                "Choose Rob Run, EFT, Valorant or CSGO directly from the Signal Studio game selector.",
                "Every game role is reversible, unhoisted, unmentionable and cosmetic only."
            ]
        },
        {
            name: "02 • Rob Run Purple",
            lines: [
                "Rob Run uses the requested purple role color while retaining the FNT game identity style.",
                "Selecting a game again removes it at any time."
            ]
        },
        {
            name: "03 • Dedicated Game Studio",
            lines: [
                "Game roles use a dedicated selector, preserving all 25 existing signal and identity roles without removing anything.",
                "The existing permanent Signal Studio panel updates in channel 1578327971503149157."
            ]
        },
        {
            name: "04 • Safety",
            lines: [
                "Game roles do not change permissions, AP, XP, rewards, raids, tokens, inventory or moderation authority.",
                "Role creation and toggling remain audited and Discord-authorized."
            ]
        }
    ],
    footer: "FNTCORD • Patch 077 • Game Identity Signals"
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
