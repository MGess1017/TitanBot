import path from "node:path";
import { createCanvas, GlobalFonts, ImageData, loadImage, type Image } from "@napi-rs/canvas";
import { GIFEncoder, applyPalette, quantize } from "gifenc";
import {
    PET_SPECIES_BY_ID, getPetAbility, getPetAgeMs, getPetBattleStats, getPetLevel, getPetRarityAccent,
    getPetStage, getPetValuation, PET_STAGE_MS, type OwnedPet
} from "../game/pets";

const ASSETS = path.resolve(__dirname, "..", "..", "assets");
const WIDTH = 760;
const HEIGHT = 500;
const imageCache = new Map<string, Promise<Image>>();
let fontsReady = false;

async function getPetImage(pet: OwnedPet): Promise<{ image: Image; sx: number; sy: number; sw: number; sh: number }> {
    const species = PET_SPECIES_BY_ID.get(pet.speciesId);
    if (!species) throw new Error("Unknown pet species.");
    if (species.bossPortrait) {
        const file = path.join(ASSETS, "bosses", species.bossPortrait);
        let image = imageCache.get(file);
        if (!image) {
            image = loadImage(file);
            imageCache.set(file, image);
        }
        const loaded = await image;
        return { image: loaded, sx: 0, sy: 0, sw: loaded.width, sh: loaded.height };
    }
    const file = path.join(ASSETS, "pets", `fantasy-sheet-${species.sheet}.png`);
    let image = imageCache.get(file);
    if (!image) {
        image = loadImage(file);
        imageCache.set(file, image);
    }
    const loaded = await image;
    const cell = species.cell || 0;
    const sw = loaded.width / 4;
    const sh = loaded.height / 4;
    return {
        image: loaded,
        sx: (cell % 4) * sw,
        sy: Math.floor(cell / 4) * sh,
        sw, sh
    };
}

function ensureFonts(): void {
    if (fontsReady) return;
    if (!GlobalFonts.registerFromPath(path.join(ASSETS, "fonts", "Rajdhani-Bold.ttf"), "Pet Bold")
        || !GlobalFonts.registerFromPath(path.join(ASSETS, "fonts", "Rajdhani-SemiBold.ttf"), "Pet Semi")) {
        throw new Error("Pet card fonts could not be loaded.");
    }
    fontsReady = true;
}

export async function renderPetCardFrames(pet: OwnedPet, now = Date.now(), frameCount = 1): Promise<Uint8ClampedArray[]> {
    ensureFonts();
    const species = PET_SPECIES_BY_ID.get(pet.speciesId);
    if (!species) throw new Error("Unknown pet species.");
    const art = await getPetImage(pet);
    const stats = getPetBattleStats(pet, now);
    const stage = getPetStage(pet, now);
    const accent = getPetRarityAccent(species.rarity);
    const frames: Uint8ClampedArray[] = [];
    for (let frame = 0; frame < frameCount; frame++) {
        const canvas = createCanvas(WIDTH, HEIGHT);
        const ctx = canvas.getContext("2d");
        const phase = frameCount > 1 ? frame / frameCount : 0;
        const base = ctx.createLinearGradient(0, 0, WIDTH, HEIGHT);
        base.addColorStop(0, "#05070d");
        base.addColorStop(0.55, "#111827");
        base.addColorStop(1, "#03050a");
        ctx.fillStyle = base;
        ctx.fillRect(0, 0, WIDTH, HEIGHT);

        ctx.save();
        ctx.globalAlpha = 0.22;
        const glow = ctx.createRadialGradient(280, 210, 10, 280, 210, 290 + phase * 20);
        glow.addColorStop(0, accent);
        glow.addColorStop(1, "transparent");
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, WIDTH, HEIGHT);
        ctx.restore();

        const scale = Math.min(330 / art.sw, 320 / art.sh);
        const width = art.sw * scale;
        const height = art.sh * scale;
        ctx.save();
        ctx.shadowColor = accent;
        ctx.shadowBlur = 34 + Math.sin(phase * Math.PI * 2) * 14;
        ctx.drawImage(art.image, art.sx, art.sy, art.sw, art.sh, 35 + (330 - width) / 2, 58 + (320 - height) / 2, width, height);
        ctx.restore();

        ctx.fillStyle = accent;
        ctx.fillRect(410, 34, 310, 5);
        ctx.font = '22px "Pet Semi"';
        ctx.fillStyle = accent;
        ctx.fillText(`${species.rarity.toUpperCase()} • ${pet.element.toUpperCase()}`, 410, 70);
        ctx.font = 'bold 37px "Pet Bold"';
        ctx.fillStyle = "#f8fafc";
        ctx.fillText(pet.name.slice(0, 24), 410, 113, 310);
        ctx.font = '21px "Pet Semi"';
        ctx.fillStyle = "#aeb8c5";
        ctx.fillText(`${species.name} • ${stage.toUpperCase()}`, 410, 145, 310);

        const stat = (label: string, value: number, y: number, maximum = 180) => {
            ctx.font = '18px "Pet Semi"';
            ctx.fillStyle = "#94a3b8";
            ctx.fillText(label.toUpperCase(), 410, y);
            ctx.fillStyle = accent;
            ctx.fillRect(410, y + 10, 200, 9);
            ctx.fillStyle = "#1f2937";
            ctx.fillRect(410 + 200 * Math.min(1, value / maximum), y + 10, 200 * (1 - Math.min(1, value / maximum)), 9);
            ctx.font = 'bold 25px "Pet Bold"';
            ctx.fillStyle = "#ffffff";
            ctx.fillText(String(value), 625, y + 17);
        };
        stat("Attack", stats.attack, 185);
        stat("Stamina", stats.stamina, 225);
        stat("Speed", stats.speed, 265);
        stat("Health", stats.health, 305, 600);
        stat("Enhanced Armor", stats.armor, 345);

        const ability = getPetAbility(pet.abilityId);
        ctx.fillStyle = pet.phenotype.bodyTint;
        ctx.fillRect(405, 385, 8, 42);
        ctx.font = 'bold 17px "Pet Bold"';
        ctx.fillStyle = "#f8fafc";
        ctx.fillText(`SPECIAL • ${ability.name}`, 425, 402, 295);
        ctx.font = '15px "Pet Semi"';
        ctx.fillStyle = "#b6c2d1";
        ctx.fillText(ability.description, 425, 425, 295);
        ctx.fillStyle = pet.phenotype.auraTint;
        ctx.fillText(`${pet.phenotype.markings} • ${pet.phenotype.crest}`, 35, 470);

        ctx.font = '18px "Pet Semi"';
        ctx.fillStyle = "#aeb8c5";
        ctx.fillText(`LEVEL ${getPetLevel(pet)} • POWER ${stats.power}`, 270, 470);
        ctx.fillText(`${(getPetAgeMs(pet, now) / PET_STAGE_MS).toFixed(1)}D • GEN ${pet.generation}`, 455, 470);
        ctx.fillText(`${getPetValuation(pet, now).toLocaleString("en-US")} FN Token$`, 580, 470);
        if (pet.mutationCount > 0) {
            ctx.fillStyle = "#fde047";
            ctx.font = 'bold 16px "Pet Bold"';
            ctx.fillText(`MUTATIONS ${pet.mutationCount} • ${pet.mutationLabel || "ELITE BLOODLINE"}`, 35, 35, 360);
        }

        ctx.save();
        ctx.strokeStyle = accent;
        ctx.lineWidth = ["legendary", "mythic", "epic"].includes(species.rarity) ? 7 : 4;
        ctx.shadowColor = accent;
        ctx.shadowBlur = frameCount > 1 ? 25 + Math.sin(phase * Math.PI * 2) * 12 : 8;
        ctx.strokeRect(9, 9, WIDTH - 18, HEIGHT - 18);
        ctx.restore();
        frames.push(ctx.getImageData(0, 0, WIDTH, HEIGHT).data);
    }
    return frames;
}

export async function renderPetCard(pet: OwnedPet, now = Date.now()): Promise<{ buffer: Buffer; filename: string }> {
    const species = PET_SPECIES_BY_ID.get(pet.speciesId);
    if (!species) throw new Error("Unknown pet species.");
    const animated = ["epic", "legendary", "mythic"].includes(species.rarity);
    const frames = await renderPetCardFrames(pet, now, animated ? 5 : 1);
    if (!animated) {
        const frameCanvas = createCanvas(WIDTH, HEIGHT);
        frameCanvas.getContext("2d").putImageData(new ImageData(frames[0], WIDTH, HEIGHT), 0, 0);
        return { buffer: frameCanvas.toBuffer("image/png"), filename: `pet-${pet.id}.png` };
    }
    const gif = GIFEncoder();
    for (const frame of frames) {
        const palette = quantize(frame, 192, { format: "rgb444" });
        const indexed = applyPalette(frame, palette, "rgb444");
        gif.writeFrame(indexed, WIDTH, HEIGHT, { palette, delay: 120, repeat: 0 });
    }
    gif.finish();
    return { buffer: Buffer.from(gif.bytes()), filename: `pet-${pet.id}.gif` };
}
