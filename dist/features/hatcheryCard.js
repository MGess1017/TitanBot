"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getPetHatcheryAttachmentName = getPetHatcheryAttachmentName;
exports.renderPetHatcheryFrames = renderPetHatcheryFrames;
exports.getPetHatcheryRenderCacheStats = getPetHatcheryRenderCacheStats;
exports.clearPetHatcheryRenderCache = clearPetHatcheryRenderCache;
exports.renderPetHatchery = renderPetHatchery;
const node_path_1 = __importDefault(require("node:path"));
const canvas_1 = require("@napi-rs/canvas");
const gifenc_1 = require("gifenc");
const pets_1 = require("../game/pets");
const petCard_1 = require("./petCard");
const renderCache_1 = require("../runtime/renderCache");
const ASSETS = node_path_1.default.resolve(__dirname, "..", "..", "assets");
const BASE_IMAGE = node_path_1.default.join(ASSETS, "pets", "hatchery-nest-base.png");
const WIDTH = 1280;
const HEIGHT = 853;
const FRAME_COUNT = 4;
const CHAMBER_COLUMNS = 5;
const CHAMBER_CENTERS_X = [0.175, 0.337, 0.5, 0.663, 0.825];
const CHAMBER_CENTERS_Y = [0.238, 0.39, 0.535, 0.695];
let baseImagePromise;
let fontsReady = false;
const trophyRoomRenderCache = new renderCache_1.RenderCache({
    maxEntries: 16,
    maxBytes: 48 * 1024 * 1024,
    ttlMs: 60000
});
function getPetHatcheryAttachmentName(ownerId, settings, contentRevision = "") {
    const revision = Number.isSafeInteger(settings.updatedAt) ? settings.updatedAt : 0;
    const colors = [settings.primaryColor, settings.secondaryColor, settings.accentColor]
        .map(color => color.replace("#", "").toLowerCase())
        .join("-");
    const content = contentRevision ? `-${contentRevision}` : "";
    return `fnt-hatchery-${ownerId}-${revision}-${settings.design}-${colors}${content}.gif`;
}
function hexRgb(hex) {
    const clean = hex.replace("#", "");
    return [
        Number.parseInt(clean.slice(0, 2), 16),
        Number.parseInt(clean.slice(2, 4), 16),
        Number.parseInt(clean.slice(4, 6), 16)
    ];
}
function rgba(hex, alpha) {
    const [red, green, blue] = hexRgb(hex);
    return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
}
function mixHex(first, second, ratio = 0.5) {
    const a = hexRgb(first);
    const b = hexRgb(second);
    const channel = (index) => Math.round(a[index] + (b[index] - a[index]) * ratio)
        .toString(16).padStart(2, "0");
    return `#${channel(0)}${channel(1)}${channel(2)}`;
}
function ensureFonts() {
    if (fontsReady)
        return;
    if (!canvas_1.GlobalFonts.registerFromPath(node_path_1.default.join(ASSETS, "fonts", "Rajdhani-Bold.ttf"), "Hatchery Bold")
        || !canvas_1.GlobalFonts.registerFromPath(node_path_1.default.join(ASSETS, "fonts", "Rajdhani-SemiBold.ttf"), "Hatchery Semi")) {
        throw new Error("Hatchery fonts could not be loaded.");
    }
    fontsReady = true;
}
function baseImage() {
    baseImagePromise || (baseImagePromise = (0, canvas_1.loadImage)(BASE_IMAGE));
    return baseImagePromise;
}
function drawRoundedGlass(ctx, x, y, width, height, settings) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, 24);
    ctx.fillStyle = rgba(settings.primaryColor, 0.22);
    ctx.fill();
    ctx.strokeStyle = rgba(settings.secondaryColor, 0.92);
    ctx.lineWidth = 3;
    ctx.stroke();
    const reflection = ctx.createLinearGradient(x, y, x + width, y + height);
    reflection.addColorStop(0, rgba(settings.secondaryColor, 0.34));
    reflection.addColorStop(0.22, "rgba(255,255,255,0.02)");
    reflection.addColorStop(0.65, rgba(settings.accentColor, 0.16));
    reflection.addColorStop(1, rgba(settings.primaryColor, 0.28));
    ctx.fillStyle = reflection;
    ctx.fill();
    ctx.restore();
}
function drawNestBackground(ctx, x, y, width, height, slot, phase, settings) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x + 4, y + 4, width - 8, height - 8, 20);
    ctx.clip();
    const nest = ctx.createRadialGradient(x + width / 2, y + height * 0.65, 8, x + width / 2, y + height / 2, width * 0.68);
    nest.addColorStop(0, rgba(settings.accentColor, 0.35));
    nest.addColorStop(0.32, rgba(settings.primaryColor, 0.22));
    nest.addColorStop(1, "rgba(2,6,23,0.94)");
    ctx.fillStyle = nest;
    ctx.fillRect(x, y, width, height);
    ctx.lineWidth = 1.5;
    if (settings.design === "quantum-nest") {
        ctx.strokeStyle = rgba(settings.secondaryColor, 0.5);
        for (let index = 0; index < 8; index++) {
            const py = y + 20 + index * 13;
            ctx.beginPath();
            ctx.moveTo(x + 8, py);
            ctx.lineTo(x + 65, py);
            ctx.lineTo(x + 82, py + 9);
            ctx.lineTo(x + width - 8, py + 9);
            ctx.stroke();
        }
    }
    else if (settings.design === "biolume-garden") {
        for (let index = 0; index < 18; index++) {
            const px = x + 12 + (index * 29 + slot * 7) % (width - 24);
            const py = y + 20 + (index * 41) % (height - 40);
            ctx.fillStyle = rgba(index % 2 ? settings.accentColor : settings.secondaryColor, 0.32);
            ctx.beginPath();
            ctx.arc(px, py, 2 + index % 4, 0, Math.PI * 2);
            ctx.fill();
            if (index % 4 === 0) {
                ctx.strokeStyle = rgba(settings.primaryColor, 0.55);
                ctx.beginPath();
                ctx.moveTo(px, py);
                ctx.quadraticCurveTo(px + 12, py - 18, px + 18, py - 34);
                ctx.stroke();
            }
        }
    }
    else if (settings.design === "void-orbit") {
        for (let index = 0; index < 5; index++) {
            ctx.strokeStyle = rgba(index % 2 ? settings.primaryColor : settings.secondaryColor, 0.52);
            ctx.beginPath();
            ctx.ellipse(x + width / 2, y + height / 2, 42 + index * 19, 16 + index * 8, phase * 0.4 + index * 0.17, 0, Math.PI * 2);
            ctx.stroke();
        }
    }
    else if (settings.design === "reactor-cradle") {
        ctx.strokeStyle = rgba(settings.secondaryColor, 0.52);
        for (let index = 0; index < 8; index++) {
            const py = y + 15 + index * 14;
            ctx.beginPath();
            ctx.moveTo(x + 5, py);
            ctx.lineTo(x + width - 5, py);
            ctx.stroke();
        }
        ctx.fillStyle = rgba(settings.accentColor, 0.45);
        ctx.fillRect(x + ((phase * width * 1.4 + slot * 17) % (width - 42)), y + height / 2 - 3, 42, 6);
    }
    else if (settings.design === "celestial-sanctum") {
        for (let index = 0; index < 32; index++) {
            const px = x + 8 + (index * 47 + slot * 11) % (width - 16);
            const py = y + 8 + (index * 29) % (height - 16);
            ctx.fillStyle = rgba(index % 3 ? settings.accentColor : settings.secondaryColor, 0.46);
            ctx.beginPath();
            ctx.arc(px, py, 1.2 + index % 2, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.strokeStyle = rgba(settings.primaryColor, 0.58);
        ctx.beginPath();
        ctx.arc(x + width / 2, y + height / 2, 34, 0, Math.PI * 2);
        ctx.stroke();
    }
    else {
        ctx.strokeStyle = rgba(settings.secondaryColor, 0.46);
        ctx.fillStyle = rgba(settings.primaryColor, 0.24);
        for (let index = 0; index < 6; index++) {
            const px = x + 10 + index * 32;
            ctx.fillRect(px, y + 10, 14, height - 20);
            ctx.beginPath();
            ctx.moveTo(px + 7, y + 8);
            ctx.lineTo(px + 1, y + 22);
            ctx.lineTo(px + 13, y + 22);
            ctx.closePath();
            ctx.stroke();
        }
    }
    ctx.restore();
}
function drawEgg(ctx, x, y, size, egg, phase) {
    const species = pets_1.PET_SPECIES_BY_ID.get(egg.speciesId);
    const color = species ? (0, pets_1.getPetRarityAccent)(species.rarity) : "#f8fafc";
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 8 + Math.sin(phase * Math.PI * 2) * 4;
    ctx.fillStyle = mixHex(color, "#ffffff", 0.25);
    ctx.beginPath();
    ctx.ellipse(x, y, size * 0.52, size * 0.68, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(x - size * 0.12, y - size * 0.12, size * 0.12, size * 0.22, -0.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
}
function drawDesignField(ctx, settings, phase) {
    ctx.save();
    if (settings.design === "quantum-nest") {
        ctx.strokeStyle = rgba(settings.secondaryColor, 0.23);
        ctx.lineWidth = 1.5;
        for (let index = 0; index < 36; index++) {
            const x = 18 + (index * 83) % WIDTH;
            const y = 72 + (index * 137 + phase * 20) % (HEIGHT - 100);
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x + 28, y);
            ctx.lineTo(x + 44, y + 18);
            ctx.lineTo(x + 78, y + 18);
            ctx.stroke();
            ctx.fillStyle = rgba(settings.accentColor, 0.35);
            ctx.fillRect(x + 76, y + 16, 4, 4);
        }
    }
    else if (settings.design === "biolume-garden") {
        for (let index = 0; index < 65; index++) {
            const x = (index * 101 + phase * 18) % WIDTH;
            const y = 95 + (index * 67) % (HEIGHT - 120);
            const size = 2 + index % 4;
            ctx.fillStyle = rgba(index % 2 ? settings.secondaryColor : settings.accentColor, 0.16 + (index % 3) * 0.05);
            ctx.beginPath();
            ctx.arc(x, y, size, 0, Math.PI * 2);
            ctx.fill();
            if (index % 4 === 0) {
                ctx.strokeStyle = rgba(settings.primaryColor, 0.18);
                ctx.beginPath();
                ctx.moveTo(x, y);
                ctx.quadraticCurveTo(x + 20, y - 18, x + 28, y - 46);
                ctx.stroke();
            }
        }
    }
    else if (settings.design === "void-orbit") {
        ctx.translate(WIDTH / 2, HEIGHT / 2);
        for (let index = 0; index < 8; index++) {
            ctx.strokeStyle = rgba(index % 2 ? settings.primaryColor : settings.secondaryColor, 0.14);
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.ellipse(0, 0, 150 + index * 88, 72 + index * 42, phase * 0.2 + index * 0.21, 0, Math.PI * 2);
            ctx.stroke();
        }
    }
    else if (settings.design === "reactor-cradle") {
        for (let index = 0; index < 26; index++) {
            const y = 70 + index * 31;
            ctx.strokeStyle = rgba(settings.accentColor, 0.12);
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(WIDTH, y);
            ctx.stroke();
            ctx.fillStyle = rgba(settings.primaryColor, 0.22);
            ctx.fillRect(((index * 113 + phase * 120) % (WIDTH + 120)) - 120, y - 3, 70, 6);
        }
    }
    else if (settings.design === "celestial-sanctum") {
        for (let index = 0; index < 90; index++) {
            const x = (index * 47 + 19) % WIDTH;
            const y = (index * 83 + 31) % HEIGHT;
            const size = 1 + index % 3;
            ctx.fillStyle = rgba(index % 2 ? "#ffffff" : settings.accentColor, 0.18 + Math.sin(phase * Math.PI * 2 + index) * 0.06);
            ctx.beginPath();
            ctx.arc(x, y, size, 0, Math.PI * 2);
            ctx.fill();
        }
    }
    else {
        ctx.strokeStyle = rgba(settings.secondaryColor, 0.16);
        for (let x = -400; x < WIDTH + 400; x += 64) {
            ctx.beginPath();
            ctx.moveTo(WIDTH / 2, HEIGHT * 0.42);
            ctx.lineTo(x, HEIGHT);
            ctx.stroke();
        }
        for (let y = HEIGHT * 0.44; y < HEIGHT; y += 58) {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(WIDTH, y);
            ctx.stroke();
        }
    }
    ctx.restore();
}
async function renderPetHatcheryFrames(input) {
    ensureFonts();
    const now = Number.isSafeInteger(input.now) ? Number(input.now) : Date.now();
    const frameCount = Math.max(1, Math.min(6, Math.floor(input.frameCount || FRAME_COUNT)));
    const base = await baseImage();
    const showcase = Array.from({ length: pets_1.PET_HATCHERY_SLOT_COUNT }, (_, index) => input.showcase[index] || null);
    const portraits = await Promise.all(showcase.map(async (pet) => pet ? (0, canvas_1.loadImage)(await (0, petCard_1.renderPetPortrait)(pet, 180, now)) : null));
    const frames = [];
    for (let frame = 0; frame < frameCount; frame++) {
        const phase = frameCount > 1 ? frame / frameCount : 0;
        const canvas = (0, canvas_1.createCanvas)(WIDTH, HEIGHT);
        const ctx = canvas.getContext("2d");
        ctx.drawImage(base, 0, 0, WIDTH, HEIGHT);
        const tint = ctx.createLinearGradient(0, 0, WIDTH, HEIGHT);
        tint.addColorStop(0, rgba(input.settings.primaryColor, 0.34));
        tint.addColorStop(0.52, rgba(input.settings.accentColor, 0.08));
        tint.addColorStop(1, rgba(input.settings.secondaryColor, 0.32));
        ctx.fillStyle = tint;
        ctx.fillRect(0, 0, WIDTH, HEIGHT);
        drawDesignField(ctx, input.settings, phase);
        ctx.save();
        const header = ctx.createLinearGradient(22, 18, 480, 90);
        header.addColorStop(0, "rgba(4,8,20,0.92)");
        header.addColorStop(1, rgba(input.settings.primaryColor, 0.18));
        ctx.fillStyle = header;
        ctx.beginPath();
        ctx.roundRect(22, 18, 470, 72, 18);
        ctx.fill();
        ctx.font = 'bold 31px "Hatchery Bold"';
        ctx.fillStyle = "#f8fafc";
        ctx.fillText("FNT LIVE PET HATCHERY", 45, 62);
        ctx.font = '18px "Hatchery Semi"';
        ctx.fillStyle = input.settings.secondaryColor;
        ctx.fillText(`${input.settings.design.toUpperCase().replace(/-/g, " ")} • ${pets_1.PET_HATCHERY_SLOT_COUNT} GLASS NESTS`, 45, 84);
        ctx.restore();
        for (let slot = 0; slot < pets_1.PET_HATCHERY_SLOT_COUNT; slot++) {
            const column = slot % CHAMBER_COLUMNS;
            const row = Math.floor(slot / CHAMBER_COLUMNS);
            const centerX = CHAMBER_CENTERS_X[column] * WIDTH;
            const centerY = CHAMBER_CENTERS_Y[row] * HEIGHT;
            const width = 190;
            const height = 126;
            const x = centerX - width / 2;
            const y = centerY - height / 2;
            const pet = showcase[slot];
            const egg = input.eggs[slot] || null;
            drawRoundedGlass(ctx, x, y, width, height, input.settings);
            drawNestBackground(ctx, x, y, width, height, slot, phase, input.settings);
            if (pet) {
                const portrait = portraits[slot];
                const portraitSize = 88;
                ctx.save();
                ctx.shadowColor = input.settings.secondaryColor;
                ctx.shadowBlur = 10 + Math.sin(phase * Math.PI * 2 + slot) * 4;
                ctx.drawImage(portrait, x + 50, y + 20, portraitSize, portraitSize);
                ctx.restore();
            }
            else {
                ctx.save();
                ctx.globalAlpha = 0.36;
                ctx.strokeStyle = input.settings.secondaryColor;
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.arc(centerX, y + 61, 29, 0, Math.PI * 2);
                ctx.stroke();
                ctx.font = 'bold 23px "Hatchery Bold"';
                ctx.fillStyle = "#dbeafe";
                ctx.textAlign = "center";
                ctx.fillText("+", centerX, y + 69);
                ctx.restore();
            }
            if (egg)
                drawEgg(ctx, x + 25, y + 62, 24, egg, phase + slot * 0.03);
            const label = pet ? pet.name : egg ? "INCUBATING" : "EMPTY NEST";
            ctx.save();
            ctx.textAlign = "center";
            ctx.font = 'bold 13px "Hatchery Bold"';
            ctx.fillStyle = pet ? "#f8fafc" : "#94a3b8";
            ctx.shadowColor = "#020617";
            ctx.shadowBlur = 5;
            ctx.fillText(label.slice(0, 22), centerX, y + height - 9, width - 12);
            ctx.font = '11px "Hatchery Semi"';
            ctx.fillStyle = input.settings.accentColor;
            const nestLabel = `N${String(slot + 1).padStart(2, "0")}`;
            const subline = pet
                ? `${nestLabel} • LV ${(0, pets_1.getPetLevel)(pet)} • PWR ${(0, pets_1.getPetBattleStats)(pet, now).power}`
                : egg ? `${nestLabel} • EGG LINK ACTIVE` : nestLabel;
            ctx.fillText(subline, centerX, y + 17, width - 18);
            ctx.restore();
        }
        ctx.save();
        const footer = ctx.createLinearGradient(20, HEIGHT - 72, WIDTH - 20, HEIGHT - 12);
        footer.addColorStop(0, "rgba(4,8,20,0.94)");
        footer.addColorStop(0.5, rgba(input.settings.primaryColor, 0.34));
        footer.addColorStop(1, "rgba(4,8,20,0.94)");
        ctx.fillStyle = footer;
        ctx.beginPath();
        ctx.roundRect(20, HEIGHT - 66, WIDTH - 40, 48, 16);
        ctx.fill();
        ctx.font = 'bold 18px "Hatchery Bold"';
        ctx.fillStyle = "#f8fafc";
        ctx.fillText(`${input.pets.length.toLocaleString()} PETS • ${input.eggs.length} LIVE EGGS`, 42, HEIGHT - 36);
        ctx.textAlign = "right";
        ctx.fillStyle = input.settings.secondaryColor;
        const auto = input.incubator.tier === "augmented"
            ? `AUTO-HATCH ${input.incubator.autoHatchEnabled ? "ONLINE" : "PAUSED"}`
            : "STANDARD INCUBATOR";
        ctx.fillText(`${auto} • ${input.settings.showcaseMode.toUpperCase()} SHOWCASE`, WIDTH - 42, HEIGHT - 36);
        ctx.restore();
        frames.push(ctx.getImageData(0, 0, WIDTH, HEIGHT).data);
    }
    return frames;
}
function getPetHatcheryRenderCacheStats() {
    return trophyRoomRenderCache.stats();
}
function clearPetHatcheryRenderCache() {
    trophyRoomRenderCache.clear();
}
async function renderPetHatchery(input) {
    const key = (0, renderCache_1.hashRenderState)({
        ownerId: input.ownerId,
        pets: input.showcase.map(pet => pet ? {
            id: pet.id,
            name: pet.name,
            xp: pet.xp,
            generation: pet.generation,
            stats: pet.stats,
            phenotype: pet.phenotype,
            mutationCount: pet.mutationCount,
            training: pet.training
        } : null),
        eggs: input.eggs.map(egg => ({
            id: egg.id,
            speciesId: egg.speciesId,
            generation: egg.generation,
            failedHatchCount: egg.failedHatchCount,
            autoHatchAfter: egg.autoHatchAfter
        })),
        settings: input.settings,
        incubator: input.incubator,
        frameCount: input.frameCount || FRAME_COUNT
    });
    return trophyRoomRenderCache.getOrSet(`hatchery:${input.ownerId}:${key}`, result => result.buffer.length, async () => {
        const frames = await renderPetHatcheryFrames(input);
        const gif = (0, gifenc_1.GIFEncoder)();
        for (const frame of frames) {
            const palette = (0, gifenc_1.quantize)(frame, 160, { format: "rgb444" });
            const indexed = (0, gifenc_1.applyPalette)(frame, palette, "rgb444");
            gif.writeFrame(indexed, WIDTH, HEIGHT, { palette, delay: 180, repeat: 0 });
        }
        gif.finish();
        return {
            buffer: Buffer.from(gif.bytes()),
            filename: getPetHatcheryAttachmentName(input.ownerId, input.settings, key.slice(0, 10))
        };
    });
}
