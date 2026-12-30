"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.renderPetPortrait = renderPetPortrait;
exports.renderPetCardFrames = renderPetCardFrames;
exports.getPetCardRenderCacheStats = getPetCardRenderCacheStats;
exports.clearPetCardRenderCache = clearPetCardRenderCache;
exports.renderPetCard = renderPetCard;
exports.renderPetMutationReveal = renderPetMutationReveal;
exports.renderPetBattleResultFrames = renderPetBattleResultFrames;
exports.renderPetBattleResult = renderPetBattleResult;
const node_path_1 = __importDefault(require("node:path"));
const canvas_1 = require("@napi-rs/canvas");
const gifenc_1 = require("gifenc");
const renderCache_1 = require("../runtime/renderCache");
const pets_1 = require("../game/pets");
const ASSETS = node_path_1.default.resolve(__dirname, "..", "..", "assets");
const WIDTH = 760;
const HEIGHT = 500;
const imageCache = new Map();
let fontsReady = false;
const petCardRenderCache = new renderCache_1.RenderCache({
    maxEntries: 48,
    maxBytes: 96 * 1024 * 1024,
    ttlMs: 10 * 60000
});
const ELEMENT_COLORS = {
    Ember: "#ff914d", Nature: "#6fea92", Frost: "#a9efff", Storm: "#ffe66a",
    Arcane: "#c692ff", Void: "#c989ff", Light: "#fff2a1", Water: "#68e5f5"
};
function neonColor(color, fallback) {
    if (!/^#[0-9a-f]{6}$/i.test(color))
        return fallback;
    const red = parseInt(color.slice(1, 3), 16);
    const green = parseInt(color.slice(3, 5), 16);
    const blue = parseInt(color.slice(5, 7), 16);
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue < 60 ? fallback : color;
}
function isHolographic(pet, species) {
    const base = (0, pets_1.legacyCombatStats)(species);
    return species.rarity === "mythic" || species.rarity === "ultra-rare" || pet.mutationCount >= 5
        || Object.keys(base).some(stat => pet.stats[stat] >= base[stat] * 10);
}
function drawPetCardStyleField(ctx, style, phase, mutationPower = 0) {
    ctx.save();
    ctx.strokeStyle = style.accent;
    ctx.fillStyle = style.accent;
    ctx.lineWidth = 1.5;
    ctx.globalAlpha = 0.15;
    if (style.id === "digital-grid") {
        ctx.globalAlpha = 0.12;
        for (let x = 20; x < WIDTH; x += 24) {
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, HEIGHT);
            ctx.stroke();
        }
        for (let y = 20; y < HEIGHT; y += 24) {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(WIDTH, y);
            ctx.stroke();
        }
        for (let index = 0; index < 20; index++) {
            const x = 28 + (index * 97) % (WIDTH - 40);
            const y = ((index * 67 + phase * 90) % HEIGHT);
            ctx.fillRect(x, y, 30, 2);
        }
    }
    else if (style.id === "biolume") {
        for (let index = 0; index < 44; index++) {
            const x = (index * 83 + 31) % WIDTH;
            const y = (index * 113 + 17) % HEIGHT;
            const radius = 2 + index % 5;
            ctx.beginPath();
            ctx.arc(x, y, radius, 0, Math.PI * 2);
            ctx.fill();
            if (index % 5 === 0) {
                ctx.beginPath();
                ctx.moveTo(x, y);
                ctx.quadraticCurveTo(x + 24, y - 20, x + 34, y - 50);
                ctx.stroke();
            }
        }
    }
    else if (style.id === "holographic") {
        for (let index = 0; index < 7; index++) {
            const x = ((index / 7 + phase) % 1) * WIDTH;
            ctx.save();
            ctx.rotate(-0.35);
            ctx.fillRect(x - 120, -320, 44, HEIGHT * 2);
            ctx.restore();
        }
    }
    else if (style.id === "mutation-splice" || style.id === "quantum-fracture") {
        ctx.globalAlpha = 0.18 + Math.min(0.15, mutationPower * 0.015);
        for (let x = 0; x < WIDTH; x += 26) {
            const y = 35 + Math.sin(x * 0.035 + phase * Math.PI * 2) * 70;
            ctx.beginPath();
            ctx.moveTo(x, y + 18);
            ctx.bezierCurveTo(x + 16, y + 70, x + 28, y - 40, x + 52, y + 20);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(x, HEIGHT - y - 18);
            ctx.bezierCurveTo(x + 16, HEIGHT - y - 70, x + 28, HEIGHT - y + 40, x + 52, HEIGHT - y - 20);
            ctx.stroke();
        }
        if (style.id === "quantum-fracture") {
            for (let index = 0; index < 9; index++) {
                const x = 70 + (index * 137 + phase * 90) % (WIDTH - 140);
                const y = 50 + (index * 71) % (HEIGHT - 100);
                ctx.beginPath();
                ctx.moveTo(x, y);
                ctx.lineTo(x + 80, y + 25);
                ctx.lineTo(x + 42, y + 84);
                ctx.closePath();
                ctx.stroke();
            }
        }
    }
    else if (style.id === "bloodline-foil") {
        for (let x = -100; x < WIDTH + 100; x += 90) {
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x + 150, HEIGHT);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(x + 150, 0);
            ctx.lineTo(x, HEIGHT);
            ctx.stroke();
        }
        for (let y = 25; y < HEIGHT; y += 70) {
            ctx.fillRect(0, y, WIDTH, 1);
        }
    }
    else if (style.id === "titan-vault") {
        ctx.globalAlpha = 0.22;
        for (let inset = 18; inset < 120; inset += 22) {
            ctx.strokeRect(inset, inset, WIDTH - inset * 2, HEIGHT - inset * 2);
        }
        for (const x of [45, WIDTH - 45]) {
            for (const y of [45, HEIGHT - 45]) {
                ctx.beginPath();
                ctx.arc(x, y, 16, 0, Math.PI * 2);
                ctx.stroke();
                ctx.beginPath();
                ctx.arc(x, y, 7, 0, Math.PI * 2);
                ctx.stroke();
            }
        }
    }
    else if (style.id === "elemental-sigil") {
        for (let index = 0; index < 12; index++) {
            const angle = index * Math.PI * 2 / 12 + phase * Math.PI * 2;
            const x = 200 + Math.cos(angle) * (130 + index % 3 * 12);
            const y = 225 + Math.sin(angle) * (120 + index % 2 * 18);
            ctx.beginPath();
            ctx.arc(x, y, 5 + index % 4, 0, Math.PI * 2);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(x - 12, y);
            ctx.lineTo(x + 12, y);
            ctx.stroke();
        }
    }
    ctx.restore();
}
function drawPetCardEffectOverlay(ctx, effect, accent, phase) {
    ctx.save();
    ctx.strokeStyle = accent;
    ctx.fillStyle = accent;
    if (effect.id === "scanlines") {
        ctx.globalAlpha = 0.14;
        for (let y = 20 + phase * 18; y < HEIGHT; y += 18)
            ctx.fillRect(0, y, WIDTH, 2);
    }
    else if (effect.id === "starfield") {
        ctx.globalAlpha = 0.26;
        for (let index = 0; index < 90; index++) {
            const x = (index * 83 + phase * 120) % WIDTH;
            const y = (index * 137) % HEIGHT;
            const size = 1 + index % 3;
            ctx.beginPath();
            ctx.arc(x, y, size, 0, Math.PI * 2);
            ctx.fill();
        }
    }
    else if (effect.id === "prism-wave") {
        ctx.globalAlpha = 0.16;
        for (let index = 0; index < 4; index++) {
            const x = ((index / 4 + phase) % 1) * (WIDTH + 300) - 300;
            const gradient = ctx.createLinearGradient(x, 0, x + 260, HEIGHT);
            gradient.addColorStop(0, "rgba(255,255,255,0)");
            gradient.addColorStop(0.35, "#ff67d4");
            gradient.addColorStop(0.65, "#5eead4");
            gradient.addColorStop(1, "rgba(255,255,255,0)");
            ctx.fillStyle = gradient;
            ctx.fillRect(0, 0, WIDTH, HEIGHT);
        }
    }
    else if (effect.id === "dna-pulse") {
        ctx.globalAlpha = 0.18;
        ctx.lineWidth = 2;
        for (let index = 0; index < 12; index++) {
            const x = 18 + index * 34;
            const y1 = 60 + Math.sin(index * 0.8 + phase * Math.PI * 2) * 26;
            const y2 = 60 - Math.sin(index * 0.8 + phase * Math.PI * 2) * 26;
            ctx.beginPath();
            ctx.moveTo(x, y1);
            ctx.lineTo(x + 26, y2);
            ctx.stroke();
        }
    }
    else if (effect.id === "foil-sparks") {
        ctx.globalAlpha = 0.34;
        for (let index = 0; index < 34; index++) {
            const x = (index * 97 + phase * 130) % WIDTH;
            const y = (index * 61 + phase * 80) % HEIGHT;
            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(phase * Math.PI * 2 + index);
            ctx.fillRect(-1, -7, 2, 14);
            ctx.fillRect(-7, -1, 14, 2);
            ctx.restore();
        }
    }
    ctx.restore();
}
async function getIllustratedPetImage(pet, stage) {
    const species = pets_1.PET_SPECIES_BY_ID.get(pet.speciesId);
    if (!species?.illustration)
        throw new Error("Missing pet illustration.");
    const family = species.illustration;
    const canvas = (0, canvas_1.createCanvas)(320, 320);
    const ctx = canvas.getContext("2d");
    const body = pet.phenotype.bodyTint;
    const accent = neonColor(pet.phenotype.auraTint, ELEMENT_COLORS[pet.element]);
    const ellipse = (x, y, rx, ry, color) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
    };
    const shape = (points, color) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(points[0][0], points[0][1]);
        for (const [x, y] of points.slice(1))
            ctx.lineTo(x, y);
        ctx.closePath();
        ctx.fill();
    };
    ellipse(160, 266, 100, 19, "#080b17");
    if (family === "beast") {
        shape([[107, 225], [47, 190], [61, 231], [105, 257]], accent);
        shape([[214, 220], [278, 177], [267, 228], [220, 253]], accent);
        for (const side of [-1, 1]) {
            shape([
                [160 + side * 50, 119], [160 + side * 82, 91], [160 + side * 68, 135],
                [160 + side * 91, 116], [160 + side * 74, 163]
            ], accent);
        }
    }
    if (family === "bat" || family === "dragon" || family === "phoenix" || family === "owl") {
        shape([[113, 159], [25, 70], [42, 190], [85, 173], [105, 212]], accent);
        shape([[207, 159], [295, 70], [278, 190], [235, 173], [215, 212]], accent);
    }
    if (family === "shark") {
        shape([[216, 205], [279, 162], [267, 213], [290, 248], [215, 231]], accent);
        shape([[132, 112], [157, 48], [184, 112]], accent);
        shape([[98, 210], [55, 231], [101, 238]], accent);
    }
    else if (family === "seahorse") {
        ctx.strokeStyle = accent;
        ctx.lineWidth = 19;
        ctx.beginPath();
        ctx.arc(205, 244, 36, 0, Math.PI * 1.8);
        ctx.stroke();
        shape([[103, 180], [70, 151], [88, 210]], accent);
    }
    else if (family === "jellyfish" || family === "octopus") {
        ctx.strokeStyle = accent;
        ctx.lineWidth = family === "octopus" ? 14 : 7;
        for (let i = 0; i < 6; i++) {
            const x = 105 + i * 22;
            ctx.beginPath();
            ctx.moveTo(x, 220);
            ctx.bezierCurveTo(x - 15, 251, x + 17, 264, x + (i % 2 ? 10 : -10), 293);
            ctx.stroke();
        }
    }
    if (family === "serpent") {
        ellipse(175, 229, 103, 48, accent);
        ellipse(175, 229, 62, 24, "#121828");
    }
    else if (family === "jellyfish" || family === "octopus") {
        ellipse(160, 199, 76, 64, body);
        ellipse(160, 227, 41, 28, accent);
    }
    else {
        ellipse(160, 207, 85, 67, body);
        ellipse(160, 234, 48, 34, accent);
        ellipse(105, 257, 25, 15, body);
        ellipse(215, 257, 25, 15, body);
    }
    if (family === "turtle" || family === "beetle") {
        ellipse(160, 201, 88, 63, accent);
        ellipse(160, 199, 65, 48, body);
        shape([[160, 160], [191, 181], [181, 218], [139, 218], [129, 181]], accent);
    }
    if (family === "rabbit") {
        ellipse(115, 77, 18, 68, body);
        ellipse(205, 77, 18, 68, body);
        ellipse(115, 77, 8, 48, accent);
        ellipse(205, 77, 8, 48, accent);
    }
    else if (family === "fox" || family === "cat" || family === "wolf" || family === "dragon") {
        shape([[95, 125], [85, 38], [145, 95]], body);
        shape([[225, 125], [235, 38], [175, 95]], body);
        shape([[102, 110], [98, 62], [132, 100]], accent);
        shape([[218, 110], [222, 62], [188, 100]], accent);
    }
    else if (family === "bear") {
        ellipse(105, 85, 29, 29, body);
        ellipse(215, 85, 29, 29, body);
        ellipse(105, 85, 13, 13, accent);
        ellipse(215, 85, 13, 13, accent);
    }
    else if (family === "deer" || family === "beetle") {
        shape([[116, 100], [75, 35], [95, 40], [110, 67], [108, 25], [123, 40], [136, 101]], accent);
        shape([[204, 100], [245, 35], [225, 40], [210, 67], [212, 25], [197, 40], [184, 101]], accent);
    }
    else if (family === "beast") {
        shape([[126, 103], [99, 34], [145, 89]], accent);
        shape([[194, 103], [221, 34], [175, 89]], accent);
        shape([[118, 122], [92, 70], [132, 109]], body);
        shape([[202, 122], [228, 70], [188, 109]], body);
    }
    ellipse(160, 137, family === "jellyfish" ? 83 : 68, family === "jellyfish" ? 48 : 61, body);
    if (family === "owl" || family === "phoenix" || family === "bat") {
        ellipse(132, 133, 28, 29, accent);
        ellipse(188, 133, 28, 29, accent);
    }
    ellipse(137, 135, 8, 11, "#111827");
    ellipse(183, 135, 8, 11, "#111827");
    ellipse(139, 131, 3, 3, "#ffffff");
    ellipse(185, 131, 3, 3, "#ffffff");
    if (family === "seahorse") {
        ellipse(194, 155, 32, 13, body);
        ellipse(215, 155, 7, 5, "#111827");
    }
    else if (family === "shark") {
        shape([[143, 157], [151, 164], [160, 157], [169, 164], [177, 157], [160, 172]], "#f8fafc");
    }
    else if (family === "owl" || family === "phoenix") {
        shape([[151, 151], [169, 151], [160, 168]], "#fbbf24");
    }
    else if (family === "beast") {
        ellipse(160, 158, 10, 7, "#111827");
        shape([[138, 161], [146, 185], [153, 162]], "#f8fafc");
        shape([[182, 161], [174, 185], [167, 162]], "#f8fafc");
    }
    else {
        ellipse(160, 157, 9, 6, "#111827");
    }
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(160, 207, 72, 50, 0, 0, Math.PI * 2);
    ctx.clip();
    ctx.globalAlpha = 0.7;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 4;
    const mutationMarking = pets_1.PET_MUTATION_MARKINGS.findIndex(marking => marking === pet.phenotype.markings);
    if (mutationMarking >= 0) {
        for (let i = 0; i < 5; i++) {
            const x = 113 + i * 23;
            const y = 175 + (i % 2) * (8 + mutationMarking);
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x + 9, y);
            ctx.lineTo(x + 14, y + 9);
            ctx.lineTo(x + 14, y + 14 + mutationMarking * 2);
            ctx.stroke();
            ellipse(x, y, 2 + mutationMarking % 3, 2 + mutationMarking % 3, accent);
        }
    }
    else if (pet.phenotype.markings === "Stripes" || pet.phenotype.markings === "Flame Veins") {
        for (let i = -2; i <= 2; i++) {
            ctx.beginPath();
            ctx.moveTo(160 + i * 23, 163);
            ctx.lineTo(146 + i * 23, 190);
            ctx.lineTo(166 + i * 23, 215);
            ctx.stroke();
        }
    }
    else if (pet.phenotype.markings === "Halo Rings" || pet.phenotype.markings === "Runes") {
        for (let i = 0; i < 3; i++) {
            ctx.beginPath();
            ctx.ellipse(132 + i * 28, 186, 8, 10, 0, 0, Math.PI * 2);
            ctx.stroke();
        }
    }
    else {
        for (let i = 0; i < 7; i++)
            ellipse(112 + i * 16, 181 + (i % 2) * 10, 3 + i % 2, 3 + i % 2, accent);
    }
    ctx.restore();
    if (stage === "adult" || stage === "elder") {
        shape([[102, 202], [124, 188], [128, 226], [108, 237]], accent);
        shape([[218, 202], [196, 188], [192, 226], [212, 237]], accent);
        if (stage === "elder") {
            shape([[120, 91], [110, 53], [136, 81], [160, 55], [184, 81], [210, 53], [200, 91]], "#f8e6a1");
        }
    }
    const crest = pet.phenotype.crest;
    const mutationCrest = pets_1.PET_MUTATION_CRESTS.findIndex(item => item === crest);
    if (mutationCrest >= 0) {
        ctx.strokeStyle = accent;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(132, 83);
        ctx.lineTo(125 - mutationCrest * 3, 48);
        ctx.lineTo(145, 62 - mutationCrest * 2);
        ctx.lineTo(160, 40 + mutationCrest * 2);
        ctx.lineTo(175, 62 - mutationCrest * 2);
        ctx.lineTo(195 + mutationCrest * 3, 48);
        ctx.lineTo(188, 83);
        ctx.stroke();
        ellipse(160, 40 + mutationCrest * 2, 4, 4, accent);
    }
    else if (crest === "Halo" || crest === "Crown") {
        ctx.strokeStyle = accent;
        ctx.lineWidth = 4;
        ctx.beginPath();
        if (crest === "Halo")
            ctx.ellipse(160, 65, 34, 9, 0, 0, Math.PI * 2);
        else {
            ctx.moveTo(132, 83);
            ctx.lineTo(130, 62);
            ctx.lineTo(147, 74);
            ctx.lineTo(160, 55);
            ctx.lineTo(173, 74);
            ctx.lineTo(190, 62);
            ctx.lineTo(188, 83);
            ctx.closePath();
        }
        ctx.stroke();
    }
    else if (crest === "Horns" || crest === "Crystal Horn") {
        shape([[125, 92], [116, 55], [143, 88]], accent);
        shape([[195, 92], [204, 55], [177, 88]], accent);
    }
    else {
        shape([[147, 88], [160, 48], [173, 88]], accent);
    }
    if (species.theme === "infernal") {
        shape([[111, 102], [93, 42], [126, 78]], "#ef4444");
        shape([[209, 102], [227, 42], [194, 78]], "#ef4444");
        ellipse(160, 115, 5, 5, "#ffb54a");
    }
    else if (species.theme === "abyssal" && family !== "jellyfish" && family !== "octopus") {
        shape([[88, 186], [53, 155], [67, 207]], "#55e5ef");
        shape([[232, 186], [267, 155], [253, 207]], "#55e5ef");
        ellipse(113, 130, 5, 5, "#b8ffff");
        ellipse(207, 130, 5, 5, "#b8ffff");
    }
    else if (species.theme === "ethereal") {
        ctx.strokeStyle = "#d7c6ff";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(160, 74, 58, 15, -0.15, 0, Math.PI * 2);
        ctx.stroke();
        ellipse(105, 158, 4, 4, "#e4d7ff");
        ellipse(218, 175, 5, 5, "#e4d7ff");
    }
    else if (species.theme === "digital") {
        ctx.fillStyle = "#0b2936";
        ctx.fillRect(112, 121, 96, 28);
        ctx.strokeStyle = "#4dfff0";
        ctx.lineWidth = 3;
        ctx.strokeRect(112, 121, 96, 28);
        ctx.fillStyle = "#7afff4";
        ctx.fillRect(125, 132, 21, 4);
        ctx.fillRect(175, 132, 21, 4);
    }
    else if (species.theme === "fantasy") {
        shape([[160, 74], [170, 95], [160, 110], [150, 95]], "#ffe587");
        ellipse(107, 145, 4, 4, "#ffe587");
        ellipse(213, 145, 4, 4, "#ffe587");
    }
    const physicalDefinitions = (0, pets_1.getPetPhysicalAttributeDefinitions)(pet);
    if (physicalDefinitions.some(attribute => attribute.category === "armor")) {
        ctx.save();
        ctx.strokeStyle = accent;
        ctx.fillStyle = accent;
        ctx.globalAlpha = 0.55;
        ctx.lineWidth = 3;
        for (const offset of [-1, 1]) {
            const x = 160 + offset * 52;
            ctx.beginPath();
            ctx.moveTo(x - 22, 184);
            ctx.lineTo(x + 7, 174);
            ctx.lineTo(x + 19, 198);
            ctx.lineTo(x + 7, 221);
            ctx.lineTo(x - 22, 211);
            ctx.closePath();
            ctx.stroke();
        }
        ctx.beginPath();
        ctx.moveTo(145, 221);
        ctx.lineTo(175, 221);
        ctx.lineTo(184, 236);
        ctx.lineTo(160, 246);
        ctx.lineTo(136, 236);
        ctx.closePath();
        ctx.stroke();
        ctx.restore();
    }
    if (physicalDefinitions.some(attribute => attribute.category === "phantom")) {
        ctx.save();
        ctx.strokeStyle = "#d9ceff";
        ctx.shadowColor = "#c4b5fd";
        ctx.shadowBlur = 18;
        ctx.globalAlpha = 0.65;
        ctx.lineWidth = 3;
        ctx.setLineDash([9, 8]);
        ctx.beginPath();
        ctx.ellipse(160, 164, 91, 108, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
    }
    return (0, canvas_1.loadImage)(canvas.toBuffer("image/png"));
}
async function getPetImage(pet, stage) {
    const species = pets_1.PET_SPECIES_BY_ID.get(pet.speciesId);
    if (!species)
        throw new Error("Unknown pet species.");
    if (species.illustration) {
        const image = await getIllustratedPetImage(pet, stage);
        return { image, sx: 0, sy: 0, sw: image.width, sh: image.height };
    }
    if (species.bossPortrait) {
        const file = node_path_1.default.join(ASSETS, "bosses", species.bossPortrait);
        let image = imageCache.get(file);
        if (!image) {
            image = (0, canvas_1.loadImage)(file);
            imageCache.set(file, image);
        }
        const loaded = await image;
        return { image: loaded, sx: 0, sy: 0, sw: loaded.width, sh: loaded.height };
    }
    const file = node_path_1.default.join(ASSETS, "pets", `fantasy-sheet-${species.sheet}.png`);
    let image = imageCache.get(file);
    if (!image) {
        image = (0, canvas_1.loadImage)(file);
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
async function renderPetPortrait(pet, size = 180, now = Date.now()) {
    const safeSize = Math.max(48, Math.min(600, Math.floor(size)));
    const art = await getPetImage(pet, (0, pets_1.getPetStage)(pet, now));
    const canvas = (0, canvas_1.createCanvas)(safeSize, safeSize);
    const ctx = canvas.getContext("2d");
    const scale = Math.min((safeSize * 0.92) / art.sw, (safeSize * 0.92) / art.sh);
    const width = art.sw * scale;
    const height = art.sh * scale;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(4, 4, safeSize - 8, safeSize - 8, safeSize * 0.18);
    ctx.clip();
    ctx.fillStyle = "#07101dcc";
    ctx.fillRect(0, 0, safeSize, safeSize);
    ctx.shadowColor = (0, pets_1.getPetRarityAccent)(pets_1.PET_SPECIES_BY_ID.get(pet.speciesId)?.rarity || "common");
    ctx.shadowBlur = safeSize * 0.08;
    ctx.drawImage(art.image, art.sx, art.sy, art.sw, art.sh, (safeSize - width) / 2, (safeSize - height) / 2, width, height);
    ctx.restore();
    return canvas.toBuffer("image/png");
}
function ensureFonts() {
    if (fontsReady)
        return;
    if (!canvas_1.GlobalFonts.registerFromPath(node_path_1.default.join(ASSETS, "fonts", "Rajdhani-Bold.ttf"), "Pet Bold")
        || !canvas_1.GlobalFonts.registerFromPath(node_path_1.default.join(ASSETS, "fonts", "Rajdhani-SemiBold.ttf"), "Pet Semi")) {
        throw new Error("Pet card fonts could not be loaded.");
    }
    fontsReady = true;
}
async function renderPetCardFrames(pet, now = Date.now(), frameCount = 1) {
    ensureFonts();
    const species = pets_1.PET_SPECIES_BY_ID.get(pet.speciesId);
    if (!species)
        throw new Error("Unknown pet species.");
    const stats = (0, pets_1.getPetBattleStats)(pet, now);
    const stage = (0, pets_1.getPetStage)(pet, now);
    const art = await getPetImage(pet, stage);
    const accent = (0, pets_1.getPetRarityAccent)(species.rarity);
    const element = ELEMENT_COLORS[pet.element];
    const geneGlow = neonColor(pet.phenotype.auraTint, element);
    const holographic = isHolographic(pet, species);
    const cardStyle = (0, pets_1.getPetCardStyle)(pet);
    const cardEffect = (0, pets_1.getPetCardEffect)(pet);
    const mutationProfile = (0, pets_1.getPetMutationProfile)(pet);
    const rarityRank = pets_1.PET_RARITIES.indexOf(species.rarity);
    const battleRecord = (0, pets_1.getPetBattleRecord)(pet);
    const physicalDefinitions = (0, pets_1.getPetPhysicalAttributeDefinitions)(pet);
    const armorGenes = physicalDefinitions.filter(attribute => attribute.category === "armor" || Boolean(attribute.bonuses.armor));
    const phantomGenes = physicalDefinitions.filter(attribute => attribute.category === "phantom");
    const frames = [];
    for (let frame = 0; frame < frameCount; frame++) {
        const canvas = (0, canvas_1.createCanvas)(WIDTH, HEIGHT);
        const ctx = canvas.getContext("2d");
        const phase = frameCount > 1 ? frame / frameCount : 0;
        const base = ctx.createLinearGradient(0, 0, WIDTH, HEIGHT);
        base.addColorStop(0, cardStyle.background[0]);
        base.addColorStop(0.55, cardStyle.background[1]);
        base.addColorStop(1, "#03050a");
        ctx.fillStyle = base;
        ctx.fillRect(0, 0, WIDTH, HEIGHT);
        drawPetCardStyleField(ctx, cardStyle, phase, pet.mutationCount);
        drawPetCardEffectOverlay(ctx, cardEffect, cardStyle.accent, phase);
        if (holographic) {
            ctx.save();
            ctx.globalAlpha = 0.25;
            const rainbow = ["#ff519d", "#ffd66b", "#84f4d0", "#71b8ff", "#cf8bff", "#ff519d"];
            for (let i = 0; i < 5; i++) {
                const x = ((i / 5 + phase) % 1) * (WIDTH + 350) - 350;
                const band = ctx.createLinearGradient(x, 0, x + 250, HEIGHT);
                band.addColorStop(0, "transparent");
                band.addColorStop(0.5, rainbow[i]);
                band.addColorStop(1, "transparent");
                ctx.fillStyle = band;
                ctx.fillRect(0, 0, WIDTH, HEIGHT);
            }
            ctx.restore();
        }
        ctx.save();
        ctx.globalAlpha = 0.22;
        const glow = ctx.createRadialGradient(280, 210, 10, 280, 210, 290 + phase * 20);
        glow.addColorStop(0, accent);
        glow.addColorStop(1, "transparent");
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, WIDTH, HEIGHT);
        ctx.restore();
        if (species.theme) {
            ctx.save();
            ctx.beginPath();
            ctx.rect(22, 38, 355, 392);
            ctx.clip();
            if (species.theme === "digital") {
                ctx.font = 'bold 14px "Pet Semi"';
                ctx.fillStyle = "#6effc5";
                ctx.globalAlpha = 0.48;
                for (let row = 0; row < 14; row++) {
                    const y = 42 + ((row * 28 + phase * 28) % 392);
                    ctx.fillText(row % 2 ? "10101010100101101010" : "01011010101001010101", 28 + (row % 3) * 10, y);
                }
            }
            else {
                const themeColors = { infernal: "#ff603d", abyssal: "#71ebff", ethereal: "#e5d2ff", fantasy: "#ffe59b" };
                ctx.strokeStyle = themeColors[species.theme];
                ctx.fillStyle = themeColors[species.theme];
                ctx.globalAlpha = 0.48;
                ctx.lineWidth = 2;
                for (let i = 0; i < 14; i++) {
                    const x = 38 + (i * 73 % 320);
                    const direction = species.theme === "abyssal" || species.theme === "infernal" ? -1 : 1;
                    const y = 45 + ((i * 61 + direction * phase * 48 + 392) % 392);
                    const size = 3 + i % 4;
                    ctx.beginPath();
                    if (species.theme === "abyssal") {
                        ctx.arc(x, y, size, 0, Math.PI * 2);
                        ctx.stroke();
                    }
                    else if (species.theme === "infernal") {
                        ctx.moveTo(x, y - size * 2);
                        ctx.lineTo(x + size, y + size);
                        ctx.lineTo(x - size, y + size);
                        ctx.closePath();
                        ctx.fill();
                    }
                    else {
                        ctx.moveTo(x - size * 2, y);
                        ctx.lineTo(x + size * 2, y);
                        ctx.moveTo(x, y - size * 2);
                        ctx.lineTo(x, y + size * 2);
                        ctx.stroke();
                        if (species.theme === "fantasy")
                            ctx.strokeRect(x - size, y - size, size * 2, size * 2);
                    }
                }
            }
            ctx.restore();
        }
        ctx.save();
        ctx.strokeStyle = accent;
        ctx.fillStyle = element;
        ctx.globalAlpha = 0.18 + rarityRank * 0.025;
        ctx.lineWidth = 1 + rarityRank * 0.2;
        for (let i = 0; i < 6 + rarityRank * 2; i++) {
            const y = 62 + i * 29;
            const x = 24 + (i % 3) * 18;
            const length = 30 + (i % 4) * 12 + rarityRank * 5;
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x + length, y);
            ctx.lineTo(x + length + 12, y - 12);
            ctx.lineTo(x + length + 30, y - 12);
            ctx.stroke();
            ctx.fillRect(x + length + 28, y - 14, 4, 4);
        }
        if (rarityRank >= 1) {
            ctx.globalAlpha = 0.12 + rarityRank * 0.02;
            for (let y = 30 + phase * 12; y < 450; y += 12)
                ctx.fillRect(22, y, 355, 1);
        }
        if (rarityRank >= 2) {
            ctx.strokeStyle = element;
            ctx.globalAlpha = 0.4;
            for (let i = 0; i < rarityRank + 2; i++) {
                const y = 65 + ((i * 73 + phase * 130) % 320);
                const x = 45 + (i * 47 % 250);
                ctx.beginPath();
                ctx.moveTo(x, y);
                ctx.lineTo(x + 14 + rarityRank * 4, y);
                ctx.lineTo(x + 20 + rarityRank * 4, y - 6);
                ctx.stroke();
            }
        }
        if (rarityRank >= 3) {
            ctx.strokeStyle = accent;
            ctx.globalAlpha = 0.5;
            ctx.setLineDash([12, 9 + (5 - rarityRank) * 3]);
            ctx.lineDashOffset = -phase * 42;
            ctx.beginPath();
            ctx.moveTo(45, 98);
            ctx.lineTo(85, 58);
            ctx.lineTo(315, 58);
            ctx.lineTo(355, 98);
            ctx.lineTo(355, 325);
            ctx.lineTo(315, 365);
            ctx.lineTo(85, 365);
            ctx.lineTo(45, 325);
            ctx.closePath();
            ctx.stroke();
            ctx.setLineDash([]);
        }
        if (rarityRank >= 4) {
            ctx.globalAlpha = 0.55;
            for (let i = 0; i < 5 + rarityRank; i++) {
                const x = 50 + ((i * 53 + phase * 80) % 295);
                const y = 80 + (i * 61 % 260);
                ctx.fillRect(x, y, 6 + (i % 3) * 5, 2);
                ctx.fillRect(x + 7, y + 4, 4, 2);
            }
        }
        ctx.restore();
        ctx.save();
        ctx.strokeStyle = element;
        ctx.fillStyle = element;
        ctx.shadowColor = element;
        ctx.shadowBlur = 14;
        const ringPhase = phase * Math.PI * 2;
        ctx.globalAlpha = 0.42;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(200, 225, 160, 145, 0, ringPhase, ringPhase + Math.PI * 1.45);
        ctx.stroke();
        for (let i = 0; i < 16; i++) {
            const angle = ringPhase + i * Math.PI * 2 / 16;
            const x = 200 + Math.cos(angle) * (130 + (i % 3) * 12);
            const y = 225 + Math.sin(angle) * (120 + (i % 2) * 18);
            const size = 3 + i % 3;
            ctx.beginPath();
            ctx.moveTo(x - size * 2, y);
            ctx.lineTo(x - size, y);
            ctx.lineTo(x, y - size);
            ctx.lineTo(x + size * 2, y - size);
            ctx.stroke();
            ctx.fillRect(x + size * 2, y - size - 1, 3, 3);
        }
        ctx.restore();
        const artBox = species.rarity === "legendary" || species.rarity === "mythic" || species.rarity === "ultra-rare" ? 350 : 330;
        const scale = Math.min(artBox / art.sw, artBox / art.sh);
        const width = art.sw * scale;
        const height = art.sh * scale;
        ctx.save();
        ctx.shadowColor = accent;
        ctx.shadowBlur = 34 + Math.sin(phase * Math.PI * 2) * 14;
        ctx.drawImage(art.image, art.sx, art.sy, art.sw, art.sh, 35 + (330 - width) / 2, 58 + (320 - height) / 2, width, height);
        ctx.restore();
        if (phantomGenes.length) {
            ctx.save();
            ctx.globalAlpha = 0.16 + Math.sin(phase * Math.PI * 2) * 0.05;
            ctx.shadowColor = "#d8cfff";
            ctx.shadowBlur = 24;
            ctx.drawImage(art.image, art.sx, art.sy, art.sw, art.sh, 26 + (330 - width) / 2 + Math.sin(phase * Math.PI * 2) * 8, 54 + (320 - height) / 2, width, height);
            ctx.restore();
        }
        if (armorGenes.length) {
            ctx.save();
            ctx.strokeStyle = "#ffd36a";
            ctx.shadowColor = "#f59e0b";
            ctx.shadowBlur = 12;
            ctx.globalAlpha = 0.55 + Math.sin(phase * Math.PI * 2) * 0.1;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(70, 160);
            ctx.lineTo(95, 130);
            ctx.lineTo(118, 142);
            ctx.lineTo(99, 174);
            ctx.closePath();
            ctx.moveTo(330, 160);
            ctx.lineTo(305, 130);
            ctx.lineTo(282, 142);
            ctx.lineTo(301, 174);
            ctx.closePath();
            ctx.stroke();
            ctx.restore();
        }
        if (!species.illustration) {
            ctx.save();
            ctx.strokeStyle = geneGlow;
            ctx.fillStyle = pet.phenotype.bodyTint;
            ctx.globalAlpha = 0.8;
            ctx.lineWidth = 3;
            ctx.beginPath();
            if (pet.phenotype.crest === "Halo") {
                ctx.ellipse(200, 66, 28, 6, 0, 0, Math.PI * 2);
            }
            else if (pet.phenotype.crest === "Crown") {
                ctx.moveTo(176, 76);
                ctx.lineTo(174, 56);
                ctx.lineTo(190, 68);
                ctx.lineTo(200, 50);
                ctx.lineTo(210, 68);
                ctx.lineTo(226, 56);
                ctx.lineTo(224, 76);
                ctx.closePath();
            }
            else if (pet.phenotype.crest === "Horns" || pet.phenotype.crest === "Crystal Horn") {
                ctx.moveTo(181, 78);
                ctx.lineTo(172, 49);
                ctx.lineTo(193, 72);
                ctx.moveTo(219, 78);
                ctx.lineTo(228, 49);
                ctx.lineTo(207, 72);
            }
            else {
                ctx.moveTo(181, 77);
                ctx.lineTo(200, 48);
                ctx.lineTo(219, 77);
                if (pet.phenotype.crest === "Spines") {
                    ctx.moveTo(190, 72);
                    ctx.lineTo(200, 57);
                    ctx.lineTo(210, 72);
                }
                if (pet.phenotype.crest === "Fins") {
                    ctx.moveTo(182, 67);
                    ctx.lineTo(218, 67);
                }
            }
            ctx.stroke();
            const markings = ["Stripes", "Runes", "Speckles", "Halo Rings", "Flame Veins", "Crystal Scales", "Star Freckles"];
            const count = 3 + Math.max(0, markings.indexOf(pet.phenotype.markings));
            for (let i = 0; i < count; i++) {
                ctx.beginPath();
                ctx.arc(200 + (i - (count - 1) / 2) * 13, 375, 3, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.restore();
        }
        const mutationMarking = pets_1.PET_MUTATION_MARKINGS.findIndex(marking => marking === pet.phenotype.markings);
        const mutationCrest = pets_1.PET_MUTATION_CRESTS.findIndex(crest => crest === pet.phenotype.crest);
        if (mutationMarking >= 0 || mutationCrest >= 0) {
            ctx.save();
            ctx.strokeStyle = geneGlow;
            ctx.fillStyle = element;
            ctx.shadowColor = element;
            ctx.shadowBlur = 8;
            ctx.lineWidth = 2;
            if (mutationMarking >= 0) {
                for (let i = 0; i < 3 + mutationMarking; i++) {
                    const x = 105 + i * 22;
                    const y = 390 + (i % 2) * (3 + mutationMarking);
                    ctx.beginPath();
                    ctx.moveTo(x, y);
                    ctx.lineTo(x + 8, y);
                    ctx.lineTo(x + 12, y - 5);
                    ctx.stroke();
                    ctx.fillRect(x + 11, y - 6, 3, 3);
                }
            }
            if (mutationCrest >= 0) {
                const y = 49 - mutationCrest * 2;
                ctx.beginPath();
                ctx.moveTo(155, 76);
                ctx.lineTo(145 - mutationCrest * 3, y);
                ctx.lineTo(180, 59);
                ctx.lineTo(200, 39 + mutationCrest);
                ctx.lineTo(220, 59);
                ctx.lineTo(255 + mutationCrest * 3, y);
                ctx.lineTo(245, 76);
                ctx.stroke();
                ctx.fillRect(197, 36 + mutationCrest, 6, 6);
            }
            ctx.restore();
        }
        if (stage !== "baby") {
            ctx.save();
            ctx.strokeStyle = element;
            ctx.fillStyle = element;
            ctx.globalAlpha = 0.75;
            ctx.lineWidth = 3;
            if (stage === "juvenile") {
                ctx.beginPath();
                ctx.arc(200, 210, 148, Math.PI * 1.12, Math.PI * 1.88);
                ctx.stroke();
            }
            else {
                ctx.beginPath();
                ctx.moveTo(85, 235);
                ctx.lineTo(55, 180);
                ctx.lineTo(83, 194);
                ctx.moveTo(315, 235);
                ctx.lineTo(345, 180);
                ctx.lineTo(317, 194);
                ctx.stroke();
                if (stage === "elder") {
                    ctx.beginPath();
                    ctx.arc(200, 210, 160, 0, Math.PI * 2);
                    ctx.stroke();
                }
            }
            ctx.restore();
        }
        ctx.fillStyle = accent;
        ctx.fillRect(410, 34, 310, 5);
        ctx.font = '22px "Pet Semi"';
        ctx.fillStyle = accent;
        ctx.fillText(`${species.rarity.toUpperCase()} • ${pet.element.toUpperCase()}`, 410, 70);
        ctx.font = 'bold 13px "Pet Bold"';
        ctx.fillStyle = cardStyle.accent;
        ctx.fillText(`CARD • ${cardStyle.name.toUpperCase()}`, 410, 91, 310);
        ctx.font = 'bold 37px "Pet Bold"';
        ctx.fillStyle = "#f8fafc";
        ctx.fillText(pet.name.slice(0, 24), 410, 113, 310);
        ctx.font = '21px "Pet Semi"';
        ctx.fillStyle = "#aeb8c5";
        ctx.fillText(`${species.name} • ${stage.toUpperCase()}`, 410, 145, 310);
        const stat = (label, value, y, maximum = 180, physicalBonus = 0) => {
            ctx.font = '18px "Pet Semi"';
            ctx.fillStyle = "#94a3b8";
            ctx.fillText(label.toUpperCase(), 410, y);
            ctx.fillStyle = accent;
            ctx.fillRect(410, y + 10, 200, 9);
            ctx.fillStyle = "#1f2937";
            ctx.fillRect(410 + 200 * Math.min(1, value / maximum), y + 10, 200 * (1 - Math.min(1, value / maximum)), 9);
            ctx.font = 'bold 25px "Pet Bold"';
            ctx.fillStyle = "#ffffff";
            ctx.fillText(String(value), 625, y + 17, 100);
            if (physicalBonus > 0) {
                const segments = Math.max(1, Math.min(8, Math.ceil(physicalBonus / Math.max(1, maximum / 8))));
                ctx.fillStyle = "#fbbf24";
                ctx.shadowColor = "#f59e0b";
                ctx.shadowBlur = 7 + Math.sin(phase * Math.PI * 2) * 3;
                for (let i = 0; i < segments; i++)
                    ctx.fillRect(410 + i * 24, y + 23, 18, 5);
                ctx.shadowBlur = 0;
                ctx.font = 'bold 11px "Pet Bold"';
                ctx.fillStyle = "#fde68a";
                ctx.fillText(`PLATING +${physicalBonus}`, 610, y + 29, 105);
            }
        };
        stat("Attack", stats.attack, 185);
        stat("Stamina", stats.stamina, 225);
        stat("Speed", stats.speed, 265);
        stat("Health", stats.health, 305, 600);
        stat("Enhanced Armor", stats.armor, 345, 180, stats.physicalBonus.armor);
        const ability = (0, pets_1.getPetAbility)(pet.abilityId);
        ctx.fillStyle = pet.phenotype.bodyTint;
        ctx.shadowColor = element;
        ctx.shadowBlur = 10 + 12 * (0.5 + 0.5 * Math.sin(phase * Math.PI * 2));
        ctx.fillRect(405, 385, 8, 42);
        ctx.shadowBlur = 0;
        ctx.font = 'bold 17px "Pet Bold"';
        ctx.fillStyle = "#f8fafc";
        ctx.fillText(`SPECIAL • ${ability.name}`, 425, 402, 295);
        ctx.font = '15px "Pet Semi"';
        ctx.fillStyle = "#b6c2d1";
        ctx.fillText(ability.description, 425, 425, 295);
        ctx.fillStyle = geneGlow;
        ctx.fillText(`${pet.phenotype.markings} • ${pet.phenotype.crest}`, 35, 470);
        ctx.font = 'bold 13px "Pet Semi"';
        ctx.fillStyle = armorGenes.length ? "#fcd34d" : "#b9c7d6";
        ctx.fillText(`GENES • ${physicalDefinitions.map(attribute => attribute.name).join(" • ")}`.slice(0, 91), 35, 449, 360);
        ctx.font = '18px "Pet Semi"';
        ctx.fillStyle = "#aeb8c5";
        ctx.fillText(`LEVEL ${(0, pets_1.getPetLevel)(pet)} • POWER ${stats.power}`, 270, 470, 175);
        ctx.fillText(`${((0, pets_1.getPetAgeMs)(pet, now) / pets_1.PET_STAGE_MS).toFixed(1)}D • GEN ${pet.generation} • BLOOD +${Math.round((stats.bloodlineMultiplier - 1) * 100)}%`, 455, 470, 125);
        ctx.fillText(`${(0, pets_1.getPetValuation)(pet, now).toLocaleString("en-US")} FN Token$`, 580, 470, 150);
        if (pet.mutationCount > 0) {
            ctx.fillStyle = cardStyle.accent;
            ctx.font = 'bold 16px "Pet Bold"';
            ctx.fillText(`MUTATIONS ${pet.mutationCount} • M${mutationProfile.maternal} / P${mutationProfile.paternal}`, 35, 27, 360);
            ctx.font = 'bold 12px "Pet Semi"';
            ctx.fillStyle = "#fde68a";
            const recent = mutationProfile.records.slice(-1)[0];
            ctx.fillText(recent
                ? `${recent.tier.toUpperCase()} ${recent.stat.toUpperCase()} ×${recent.multiplier.toFixed(2)}${recent.twin ? " • TWIN" : ""}`
                : pet.mutationLabel || "LEGACY ELITE BLOODLINE", 35, 44, 360);
        }
        ctx.save();
        ctx.strokeStyle = accent;
        ctx.lineWidth = ["legendary", "mythic", "ultra-rare", "epic"].includes(species.rarity) ? 7 : 4;
        ctx.shadowColor = accent;
        ctx.shadowBlur = frameCount > 1 ? 25 + Math.sin(phase * Math.PI * 2) * 12 : 8;
        ctx.strokeRect(9, 9, WIDTH - 18, HEIGHT - 18);
        if (species.rarity === "legendary" || species.rarity === "mythic" || species.rarity === "ultra-rare"
            || pet.generation >= 5 || pet.mutationCount >= 5) {
            ctx.lineWidth = 2;
            ctx.strokeStyle = holographic ? ["#ff9bdf", "#ffe989", "#8cfad7", "#91cfff", "#e7a5ff", "#ff9bdf", "#ffe989", "#8cfad7"][frame % 8] : "#ffd98a";
            ctx.strokeRect(18, 18, WIDTH - 36, HEIGHT - 36);
            for (const x of [25, WIDTH - 25]) {
                for (const y of [25, HEIGHT - 25]) {
                    ctx.beginPath();
                    ctx.moveTo(x, y - 6);
                    ctx.lineTo(x + 6, y);
                    ctx.lineTo(x, y + 6);
                    ctx.lineTo(x - 6, y);
                    ctx.closePath();
                    ctx.stroke();
                }
            }
        }
        ctx.restore();
        if (holographic) {
            ctx.font = 'bold 14px "Pet Bold"';
            ctx.fillStyle = "#b9fbff";
            ctx.fillText("HOLOGRAPHIC", 410, 53);
        }
        ctx.font = 'bold 14px "Pet Bold"';
        ctx.fillStyle = battleRecord.wins > battleRecord.losses ? "#5eead4" : "#f8fafc";
        ctx.fillText(`RECORD ${battleRecord.wins}W • ${battleRecord.losses}L`, 610, 70, 110);
        frames.push(ctx.getImageData(0, 0, WIDTH, HEIGHT).data);
    }
    return frames;
}
function getPetCardRenderCacheStats() {
    return petCardRenderCache.stats();
}
function clearPetCardRenderCache() {
    petCardRenderCache.clear();
}
async function renderPetCard(pet, now = Date.now()) {
    const species = pets_1.PET_SPECIES_BY_ID.get(pet.speciesId);
    if (!species)
        throw new Error("Unknown pet species.");
    const ageTenthDays = Math.floor((0, pets_1.getPetAgeMs)(pet, now) / (pets_1.PET_STAGE_MS / 10));
    const key = (0, renderCache_1.hashRenderState)({
        pet,
        ageTenthDays,
        stage: (0, pets_1.getPetStage)(pet, now),
        cardStyle: (0, pets_1.getPetCardStyle)(pet).id
    });
    return petCardRenderCache.getOrSet(`pet:${pet.id}:${key}`, result => result.buffer.length, async () => {
        const frames = await renderPetCardFrames(pet, now, 8);
        return { buffer: encodeGif(frames), filename: `pet-${pet.id}-${key.slice(0, 8)}.gif` };
    });
}
async function renderPetMutationReveal(pet, now = Date.now(), frameCount = 6) {
    const profile = (0, pets_1.getPetMutationProfile)(pet);
    const latest = profile.records[profile.records.length - 1];
    if (!latest && !pet.mutationCount)
        throw new Error("This pet does not have a mutation reveal.");
    const baseFrames = await renderPetCardFrames(pet, now, frameCount);
    const frames = [];
    for (let frame = 0; frame < baseFrames.length; frame++) {
        const phase = frame / Math.max(1, baseFrames.length);
        const canvas = (0, canvas_1.createCanvas)(WIDTH, HEIGHT);
        const ctx = canvas.getContext("2d");
        const image = ctx.createImageData(WIDTH, HEIGHT);
        image.data.set(baseFrames[frame]);
        ctx.putImageData(image, 0, 0);
        const pulse = 0.5 + Math.sin(phase * Math.PI * 2) * 0.5;
        const scan = (phase * HEIGHT * 2) % HEIGHT;
        ctx.save();
        ctx.fillStyle = `rgba(5, 4, 18, ${0.38 - pulse * 0.12})`;
        ctx.fillRect(0, 0, WIDTH, HEIGHT);
        const glow = ctx.createRadialGradient(200, 215, 25, 200, 215, 210 + pulse * 30);
        glow.addColorStop(0, latest?.color || "#ff79d2");
        glow.addColorStop(0.35, "rgba(236,72,153,0.35)");
        glow.addColorStop(1, "rgba(10,8,30,0)");
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, 410, HEIGHT);
        ctx.strokeStyle = latest?.color || "#f0abfc";
        ctx.shadowColor = latest?.color || "#f0abfc";
        ctx.shadowBlur = 18;
        ctx.lineWidth = 4;
        for (let index = 0; index < 18; index++) {
            const y = 72 + index * 22;
            const x1 = 92 + Math.sin(index * 0.75 + phase * Math.PI * 2) * 38;
            const x2 = 286 - Math.sin(index * 0.75 + phase * Math.PI * 2) * 38;
            ctx.beginPath();
            ctx.moveTo(x1, y);
            ctx.lineTo(x2, y + 18);
            ctx.stroke();
        }
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = "#ffffff";
        ctx.font = 'bold 20px "Pet Bold"';
        ctx.textAlign = "left";
        ctx.fillText("GENETIC MUTATION DETECTED", 420, 40, 315);
        ctx.font = 'bold 42px "Pet Bold"';
        ctx.fillStyle = latest?.color || "#f0abfc";
        ctx.fillText(latest ? `${latest.tier.toUpperCase()} MUTATION` : "ELITE BLOODLINE", 420, 90, 315);
        ctx.font = 'bold 25px "Pet Bold"';
        ctx.fillStyle = "#f8fafc";
        if (latest) {
            ctx.fillText(`${latest.stat.toUpperCase()} ×${latest.multiplier.toFixed(2)}`, 420, 132, 315);
            ctx.font = '18px "Pet Semi"';
            ctx.fillStyle = "#e2e8f0";
            ctx.fillText(`GEN ${latest.generation} • ${latest.side.toUpperCase()} LINE`, 420, 162, 315);
            ctx.fillText(`${Math.round(latest.previousValue || 0)} → ${Math.round(latest.nextValue || 0)}${latest.twin ? " • TWIN EVENT" : ""}`, 420, 188, 315);
        }
        ctx.fillStyle = `rgba(255,255,255,${0.08 + pulse * 0.08})`;
        ctx.fillRect(0, scan, WIDTH, 4);
        ctx.restore();
        frames.push(ctx.getImageData(0, 0, WIDTH, HEIGHT).data);
    }
    return {
        buffer: encodeGif(frames),
        filename: `pet-mutation-${pet.id}.gif`
    };
}
function encodeGif(frames) {
    const gif = (0, gifenc_1.GIFEncoder)();
    for (const frame of frames) {
        const palette = (0, gifenc_1.quantize)(frame, 192, { format: "rgb444" });
        const indexed = (0, gifenc_1.applyPalette)(frame, palette, "rgb444");
        gif.writeFrame(indexed, WIDTH, HEIGHT, { palette, delay: 120, repeat: 0 });
    }
    gif.finish();
    return Buffer.from(gif.bytes());
}
async function renderPetBattleResultFrames(recipientPet, winnerPet, loserPet, won, now = Date.now(), frameCount = 8) {
    ensureFonts();
    const species = pets_1.PET_SPECIES_BY_ID.get(recipientPet.speciesId);
    if (!species)
        throw new Error("Unknown pet species.");
    const art = await getPetImage(recipientPet, (0, pets_1.getPetStage)(recipientPet, now));
    const recipientStats = (0, pets_1.getPetBattleStats)(recipientPet, now);
    const winnerStats = (0, pets_1.getPetBattleStats)(winnerPet, now);
    const recipientRecord = (0, pets_1.getPetBattleRecord)(recipientPet);
    const accent = won ? "#52f2bb" : "#ff657d";
    const secondary = won ? "#ffe38a" : "#b18bff";
    const frames = [];
    for (let frame = 0; frame < frameCount; frame++) {
        const canvas = (0, canvas_1.createCanvas)(WIDTH, HEIGHT);
        const ctx = canvas.getContext("2d");
        const phase = frame / frameCount;
        const gradient = ctx.createLinearGradient(0, 0, WIDTH, HEIGHT);
        gradient.addColorStop(0, "#05070d");
        gradient.addColorStop(0.52, won ? "#082a24" : "#27101b");
        gradient.addColorStop(1, "#05070b");
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, WIDTH, HEIGHT);
        ctx.save();
        ctx.globalAlpha = 0.14;
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1;
        for (let y = 28 + phase * 18; y < HEIGHT; y += 18) {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(WIDTH, y);
            ctx.stroke();
        }
        for (let x = 16 + phase * 24; x < WIDTH; x += 24) {
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, HEIGHT);
            ctx.stroke();
        }
        ctx.restore();
        ctx.save();
        ctx.strokeStyle = accent;
        ctx.fillStyle = secondary;
        ctx.shadowColor = accent;
        ctx.shadowBlur = 18;
        const pulse = Math.sin(phase * Math.PI * 2);
        ctx.globalAlpha = 0.32 + pulse * 0.08;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(205, 268, 158 + pulse * 8, 158 + pulse * 8, 0, 0, Math.PI * 2);
        ctx.stroke();
        for (let i = 0; i < 18; i++) {
            const x = 28 + (i * 79) % 330;
            const y = won
                ? HEIGHT - ((i * 61 + phase * 470) % 470)
                : (i * 59 + phase * 520) % HEIGHT;
            const drift = won ? Math.sin(i * 1.7 + phase * Math.PI * 2) * 10 : i % 2 ? 7 : -5;
            ctx.globalAlpha = 0.5 + (i % 3) * 0.12;
            ctx.fillRect(x + drift, y, won ? 4 : 2, won ? 4 : 18);
            if (!won && i % 3 === 0) {
                ctx.beginPath();
                ctx.moveTo(x + drift, y);
                ctx.lineTo(x + drift + 12, y + 24);
                ctx.stroke();
            }
        }
        ctx.restore();
        const artSize = 330;
        const scale = Math.min(artSize / art.sw, artSize / art.sh);
        const width = art.sw * scale;
        const height = art.sh * scale;
        ctx.save();
        ctx.shadowColor = accent;
        ctx.shadowBlur = 28 + pulse * 10;
        ctx.drawImage(art.image, art.sx, art.sy, art.sw, art.sh, 34 + (330 - width) / 2, 94 + (330 - height) / 2, width, height);
        ctx.restore();
        if (won) {
            ctx.save();
            ctx.strokeStyle = secondary;
            ctx.shadowColor = secondary;
            ctx.shadowBlur = 15;
            ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.moveTo(135, 102);
            ctx.lineTo(147, 72);
            ctx.lineTo(177, 91);
            ctx.lineTo(205, 61);
            ctx.lineTo(233, 91);
            ctx.lineTo(263, 72);
            ctx.lineTo(275, 102);
            ctx.closePath();
            ctx.stroke();
            ctx.restore();
        }
        else {
            ctx.save();
            ctx.strokeStyle = "#ff718b";
            ctx.shadowColor = "#ff284f";
            ctx.shadowBlur = 12;
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.moveTo(104, 130);
            ctx.lineTo(148, 172);
            ctx.lineTo(130, 204);
            ctx.lineTo(188, 252);
            ctx.lineTo(168, 302);
            ctx.moveTo(310, 125);
            ctx.lineTo(278, 162);
            ctx.lineTo(292, 196);
            ctx.lineTo(248, 226);
            ctx.stroke();
            ctx.restore();
        }
        ctx.fillStyle = accent;
        ctx.fillRect(370, 28, 350, 6);
        ctx.font = 'bold 17px "Pet Bold"';
        ctx.fillStyle = secondary;
        ctx.fillText("PET BATTLE COMPLETE", 378, 60);
        ctx.font = 'bold 46px "Pet Bold"';
        ctx.fillStyle = accent;
        ctx.shadowColor = accent;
        ctx.shadowBlur = 13 + pulse * 5;
        ctx.fillText(won ? "VICTORY" : "DEFEAT", 378, 112, 330);
        ctx.shadowBlur = 0;
        ctx.font = 'bold 15px "Pet Semi"';
        ctx.fillStyle = "#f8fafc";
        ctx.fillText("WINNER", 378, 150);
        ctx.font = 'bold 31px "Pet Bold"';
        ctx.fillStyle = "#ffe38a";
        ctx.fillText(winnerPet.name, 378, 185, 330);
        ctx.font = 'bold 16px "Pet Semi"';
        ctx.fillStyle = "#aab7c7";
        ctx.fillText(`DEF. ${loserPet.name}`, 378, 219, 330);
        ctx.strokeStyle = accent;
        ctx.globalAlpha = 0.55;
        ctx.beginPath();
        ctx.moveTo(378, 238);
        ctx.lineTo(715, 238);
        ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.font = 'bold 17px "Pet Bold"';
        ctx.fillStyle = "#f8fafc";
        ctx.fillText(`YOUR PET • ${recipientPet.name}`, 378, 268, 330);
        ctx.font = '17px "Pet Semi"';
        ctx.fillStyle = "#b9c5d4";
        ctx.fillText(`LEVEL ${(0, pets_1.getPetLevel)(recipientPet)} • POWER ${recipientStats.power}`, 378, 297, 330);
        ctx.fillText(`RECORD ${recipientRecord.wins}W • ${recipientRecord.losses}L`, 378, 323, 330);
        const bloodlinePercent = Math.round((winnerStats.bloodlineMultiplier - 1) * 100);
        ctx.fillText(`WINNER GEN ${winnerPet.generation} • BLOODLINE +${bloodlinePercent}%`, 378, 349, 330);
        ctx.fillStyle = accent;
        ctx.fillRect(378, 375, 330, 5);
        ctx.font = 'bold 25px "Pet Bold"';
        ctx.fillStyle = won ? "#d6fff0" : "#ffe1e8";
        ctx.fillText(won ? "+500 PET XP • VICTORY" : "+150 PET XP • REBUILD", 378, 415, 330);
        ctx.font = '15px "Pet Semi"';
        ctx.fillStyle = "#91a0b2";
        ctx.fillText(won
            ? "Bloodline, level, genetics and combat stats decided the duel."
            : "Refine the bloodline and challenge again after cooldown.", 378, 443, 330);
        ctx.save();
        ctx.strokeStyle = accent;
        ctx.shadowColor = accent;
        ctx.shadowBlur = 15 + pulse * 8;
        ctx.lineWidth = 5;
        ctx.strokeRect(10, 10, WIDTH - 20, HEIGHT - 20);
        ctx.restore();
        frames.push(ctx.getImageData(0, 0, WIDTH, HEIGHT).data);
    }
    return frames;
}
async function renderPetBattleResult(battleId, recipientPet, winnerPet, loserPet, won, now = Date.now()) {
    const frames = await renderPetBattleResultFrames(recipientPet, winnerPet, loserPet, won, now);
    return {
        buffer: encodeGif(frames),
        filename: `pet-battle-${battleId}-${won ? "victory" : "defeat"}.gif`
    };
}
