import path from "node:path";
import { createCanvas, GlobalFonts, loadImage, type Image } from "@napi-rs/canvas";

export type ProgressionCardKind = "xp" | "pmc";
export type ProgressionCardSnapshot = {
    kind: ProgressionCardKind;
    name: string;
    level: number;
    xp: number;
    prestige: string;
    progress: number;
    next: string;
    stats: Array<{ label: string; value: string }>;
    background?: "checkpoint" | "radio";
    accent?: string;
    appearance?: {
        title?: string | null;
        nameplate?: string | null;
        badges?: string[];
        borderColor?: string;
        borderId?: string;
        effectId?: string;
        decoration?: string | null;
        cardId?: string;
        clan?: {
            emoji: string;
            tag: string;
            name: string;
            color: string;
        };
    };
};

const ASSETS = path.resolve(__dirname, "..", "..", "assets");
export const PROGRESSION_CARD_WIDTH = 1100;
export const PROGRESSION_CARD_HEIGHT = 580;
const backgrounds = new Map<string, Promise<Image>>();
let fontsReady = false;

export async function renderProgressionCard(snapshot: ProgressionCardSnapshot): Promise<Buffer> {
    if (!fontsReady) {
        if (!GlobalFonts.registerFromPath(path.join(ASSETS, "fonts", "Rajdhani-Bold.ttf"), "Card Bold")
            || !GlobalFonts.registerFromPath(path.join(ASSETS, "fonts", "Rajdhani-SemiBold.ttf"), "Card Semi")) {
            throw new Error("Profile card fonts could not be loaded.");
        }
        fontsReady = true;
    }
    const backgroundKey = snapshot.background || (snapshot.kind === "xp" ? "radio" : "checkpoint");
    let background = backgrounds.get(backgroundKey);
    if (!background) {
        background = loadImage(path.join(ASSETS, "profile-cards",
            backgroundKey === "radio" ? "radio-background.png" : "extraction-background.png"));
        backgrounds.set(backgroundKey, background);
        background.catch(() => { backgrounds.delete(backgroundKey); });
    }
    const canvas = createCanvas(PROGRESSION_CARD_WIDTH, PROGRESSION_CARD_HEIGHT);
    const ctx = canvas.getContext("2d");
    const image = await background;
    const scale = Math.max(canvas.width / image.width, canvas.height / image.height);
    ctx.drawImage(image, (canvas.width - image.width * scale) / 2, (canvas.height - image.height * scale) / 2,
        image.width * scale, image.height * scale);
    const shade = ctx.createLinearGradient(0, 0, canvas.width, 0);
    shade.addColorStop(0, "rgba(5,10,14,0.65)");
    shade.addColorStop(0.65, "rgba(5,10,14,0.35)");
    shade.addColorStop(1, "rgba(5,10,14,0.05)");
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const accent = snapshot.accent || (snapshot.kind === "xp" ? "#bda0ff" : "#dfba77");
    const holographic = Boolean(snapshot.appearance?.effectId?.includes("holographic")
        || snapshot.appearance?.effectId?.includes("nebula")
        || snapshot.appearance?.effectId?.includes("supernova")
        || snapshot.appearance?.cardId?.includes("engagement"));
    if (holographic) {
        ctx.save();
        const foil = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
        foil.addColorStop(0, "rgba(34,211,238,0.04)");
        foil.addColorStop(0.25, "rgba(192,38,211,0.18)");
        foil.addColorStop(0.5, "rgba(250,204,21,0.08)");
        foil.addColorStop(0.75, "rgba(139,92,246,0.2)");
        foil.addColorStop(1, "rgba(34,211,238,0.05)");
        ctx.fillStyle = foil;
        for (let x = -600; x < canvas.width + 600; x += 180) {
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x + 120, 0);
            ctx.lineTo(x + 700, canvas.height);
            ctx.lineTo(x + 580, canvas.height);
            ctx.closePath();
            ctx.fill();
        }
        ctx.restore();
    }
    if (snapshot.appearance?.effectId?.includes("glow")
        || snapshot.appearance?.effectId?.includes("halo")
        || snapshot.appearance?.effectId?.includes("supernova")
        || snapshot.appearance?.effectId?.includes("pulse")) {
        ctx.save();
        ctx.shadowColor = accent;
        ctx.shadowBlur = 70;
        ctx.strokeStyle = `${accent}99`;
        ctx.lineWidth = 16;
        ctx.strokeRect(28, 28, canvas.width - 56, canvas.height - 56);
        ctx.restore();
    }
    const text = (value: string, x: number, y: number, size: number, color = "#f4f4ef", width = 670) => {
        let fontSize = size;
        ctx.font = `${fontSize}px "Card Bold"`;
        while (ctx.measureText(value).width > width && fontSize > 14) {
            ctx.font = `${--fontSize}px "Card Bold"`;
        }
        ctx.fillStyle = color;
        ctx.fillText(value, x, y, width);
    };
    ctx.fillStyle = accent;
    ctx.fillRect(38, 42, 5, 490);
    text(snapshot.kind === "xp" ? "FNTCORD / ENGAGEMENT" : "FNTCORD / PMC DOSSIER", 65, 75, 24, accent);
    text(snapshot.name, 65, 139, 48);
    if (snapshot.appearance?.title) {
        text(snapshot.appearance.title.toUpperCase(), 68, 171, 20, accent);
    }
    text(`LEVEL ${snapshot.level.toLocaleString("en-US")}`, 65, 216, 64);
    text(`PRESTIGE ${snapshot.prestige}`, 65, 253, 24, "#d0d5d4");
    text(`${snapshot.xp.toLocaleString("en-US")} ${snapshot.kind === "xp" ? "SERVER XP" : "RAID XP"}`, 65, 310, 32, accent);
    ctx.fillStyle = "rgba(255,255,255,0.15)";
    ctx.fillRect(65, 333, 630, 12);
    ctx.fillStyle = accent;
    ctx.fillRect(65, 333, 630 * Math.max(0, Math.min(1, snapshot.progress)), 12);
    text(snapshot.next, 65, 377, 23, "#d0d5d4", 630);
    for (const [index, stat] of snapshot.stats.slice(0, 3).entries()) {
        const x = 65 + index * 215;
        text(stat.label.toUpperCase(), x, 448, 20, "#b8c0bf", 200);
        text(stat.value, x, 488, 32, "#f4f4ef", 200);
    }
    const badges = snapshot.appearance?.badges?.filter(Boolean).slice(0, 5) || [];
    if (badges.length) {
        ctx.textAlign = "right";
        text(badges.join("   "), canvas.width - 65, 82, 32, "#ffffff", 430);
        ctx.textAlign = "left";
    }
    if (snapshot.kind === "xp" && snapshot.appearance?.clan) {
        const clan = snapshot.appearance.clan;
        const label = `${clan.emoji}  [${clan.tag}]  ${clan.name}`;
        ctx.font = '22px "Card Bold"';
        const width = Math.min(520, Math.ceil(ctx.measureText(label).width) + 36);
        const x = canvas.width - 65 - width;
        ctx.fillStyle = "rgba(5,10,14,0.82)";
        ctx.fillRect(x, 100, width, 48);
        ctx.strokeStyle = clan.color;
        ctx.lineWidth = 3;
        ctx.strokeRect(x, 100, width, 48);
        ctx.fillStyle = clan.color;
        ctx.fillText(label, x + 18, 132, width - 36);
    }
    if (snapshot.appearance?.nameplate) {
        ctx.textAlign = "right";
        text(snapshot.appearance.nameplate.toUpperCase(), canvas.width - 65, 524, 18, accent, 430);
        ctx.textAlign = "left";
    }
    if (snapshot.appearance?.decoration) {
        ctx.textAlign = "right";
        text(snapshot.appearance.decoration, canvas.width - 65, 130, 28, accent, 430);
        ctx.textAlign = "left";
    }
    const frameColor = snapshot.appearance?.borderColor || accent;
    ctx.save();
    ctx.strokeStyle = frameColor;
    ctx.lineWidth = snapshot.appearance?.borderId?.includes("event_horizon") ? 10 : 5;
    ctx.strokeRect(22, 22, canvas.width - 44, canvas.height - 44);
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 1;
    ctx.strokeRect(31, 31, canvas.width - 62, canvas.height - 62);
    ctx.restore();
    text("BOT-TRACKED / SNAPSHOT / REFRESH TO UPDATE", 65, 543, 16, "#9fa8a7");
    return canvas.toBuffer("image/png");
}
