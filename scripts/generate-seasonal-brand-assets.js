/* eslint-disable no-console */
const fs = require("node:fs");
const path = require("node:path");
const { createCanvas, loadImage } = require("@napi-rs/canvas");
const { GIFEncoder, applyPalette, quantize } = require("gifenc");

const assetDirectory = path.resolve(__dirname, "..", "assets", "mascot");
const TAU = Math.PI * 2;
const palettes = {
    "new-year-operator": ["#FACC15", "#38BDF8", "#F8FAFC"],
    "crimson-cupid": ["#EC4899", "#FB7185", "#F8FAFC"],
    "lucky-warden": ["#22C55E", "#A3E635", "#F8FAFC"],
    "spring-sentinel": ["#A855F7", "#67E8F9", "#F0ABFC"],
    "service-guardian": ["#EF4444", "#F8FAFC", "#3B82F6"],
    "liberty-vanguard": ["#EF4444", "#F8FAFC", "#38BDF8"],
    "forge-operator": ["#F59E0B", "#EF4444", "#FDE68A"],
    "hallow-warden": ["#F97316", "#A855F7", "#84CC16"],
    "honor-guard": ["#FACC15", "#EF4444", "#F8FAFC"],
    "harvest-chief": ["#F97316", "#FACC15", "#A16207"]
};

const logoVariants = [
    ["new-year-operator", "b3ar-new-year-operator.png"],
    ["crimson-cupid", "b3ar-crimson-cupid.png"],
    ["lucky-warden", "b3ar-lucky-warden.png"],
    ["spring-sentinel", "b3ar-spring-sentinel.png"],
    ["service-guardian", "b3ar-service-guardian.png"],
    ["liberty-vanguard", "b3ar-liberty-vanguard.png"],
    ["forge-operator", "b3ar-forge-operator.png"],
    ["hallow-warden", "b3ar-hallow-warden.png"],
    ["honor-guard", "b3ar-honor-guard.png"],
    ["harvest-chief", "b3ar-harvest-chief.png"]
];

function burst(ctx, x, y, radius, color, alpha, rays = 12, phase = 0) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.shadowColor = color;
    ctx.shadowBlur = 8;
    for (let ray = 0; ray < rays; ray++) {
        const angle = (ray / rays) * TAU + phase;
        const inner = radius * 0.2;
        const outer = radius * (0.72 + (ray % 3) * 0.1);
        ctx.beginPath();
        ctx.moveTo(x + Math.cos(angle) * inner, y + Math.sin(angle) * inner);
        ctx.lineTo(x + Math.cos(angle) * outer, y + Math.sin(angle) * outer);
        ctx.stroke();
    }
    ctx.restore();
}

function star(ctx, x, y, radius, color, alpha = 1) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = radius;
    ctx.beginPath();
    for (let point = 0; point < 10; point++) {
        const angle = -Math.PI / 2 + point * Math.PI / 5;
        const length = point % 2 ? radius * 0.42 : radius;
        const px = x + Math.cos(angle) * length;
        const py = y + Math.sin(angle) * length;
        if (!point) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
}

function clover(ctx, x, y, size, color, alpha = 1) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 1]]) {
        ctx.beginPath();
        ctx.arc(x + dx * size * 0.45, y + dy * size * 0.45, size * 0.52, 0, TAU);
        ctx.fill();
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = size * 0.18;
    ctx.beginPath();
    ctx.moveTo(x, y + size * 0.3);
    ctx.quadraticCurveTo(x + size * 0.15, y + size, x + size * 0.42, y + size * 1.25);
    ctx.stroke();
    ctx.restore();
}

function drawLogoFrame(image, id, frame, frameCount, size = 240) {
    const canvas = createCanvas(size, size);
    const ctx = canvas.getContext("2d");
    const colors = palettes[id];
    const phase = frame / frameCount;
    const breathe = 1.008 + Math.sin(phase * TAU) * 0.008;
    const offset = size * (1 - breathe) / 2;
    ctx.drawImage(image, offset, offset, size * breathe, size * breathe);
    const vignette = ctx.createRadialGradient(size / 2, size / 2, size * 0.18, size / 2, size / 2, size * 0.7);
    vignette.addColorStop(0, "rgba(0,0,0,0)");
    vignette.addColorStop(0.72, "rgba(0,0,0,0.08)");
    vignette.addColorStop(1, "rgba(0,0,0,0.78)");
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = colors[frame % colors.length];
    ctx.lineWidth = 4;
    ctx.shadowColor = colors[frame % colors.length];
    ctx.shadowBlur = 12 + Math.sin(phase * TAU) * 3;
    ctx.strokeRect(5, 5, size - 10, size - 10);
    ctx.shadowBlur = 0;

    for (let index = 0; index < 18; index++) {
        const seed = index * 0.61803398875;
        const x = ((seed + phase * (index % 2 ? 0.08 : -0.05)) % 1) * size;
        const y = ((index * 43 + phase * size * 0.7) % (size + 40)) - 20;
        const color = colors[index % colors.length];
        if (id.includes("cupid")) {
            ctx.save();
            ctx.globalAlpha = 0.7;
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.moveTo(x, y + 5);
            ctx.bezierCurveTo(x - 8, y - 6, x - 14, y + 9, x, y + 15);
            ctx.bezierCurveTo(x + 14, y + 9, x + 8, y - 6, x, y + 5);
            ctx.fill();
            ctx.restore();
        } else if (id === "lucky-warden") {
            clover(ctx, x, y, 3 + index % 3, color, 0.72);
        } else if (id === "spring-sentinel") {
            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(phase * TAU + index);
            ctx.fillStyle = color;
            ctx.globalAlpha = 0.6;
            ctx.beginPath();
            ctx.ellipse(0, 0, 3, 7, 0, 0, TAU);
            ctx.fill();
            ctx.restore();
        } else if (id === "service-guardian" || id === "honor-guard") {
            star(ctx, x, y, 3 + index % 2, color, 0.55);
        } else if (id === "harvest-chief") {
            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(phase * TAU + index);
            ctx.fillStyle = color;
            ctx.globalAlpha = 0.58;
            ctx.beginPath();
            ctx.ellipse(0, 0, 3, 8, 0.5, 0, TAU);
            ctx.fill();
            ctx.restore();
        } else if (id === "hallow-warden") {
            ctx.fillStyle = color;
            ctx.globalAlpha = 0.62;
            ctx.beginPath();
            ctx.moveTo(x - 7, y);
            ctx.quadraticCurveTo(x, y - 7, x + 7, y);
            ctx.quadraticCurveTo(x, y + 3, x - 7, y);
            ctx.fill();
            ctx.globalAlpha = 1;
        } else if (id === "forge-operator") {
            ctx.strokeStyle = color;
            ctx.globalAlpha = 0.72;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(x - 5, y + 8);
            ctx.lineTo(x + 5, y - 8);
            ctx.stroke();
            ctx.globalAlpha = 1;
        } else {
            burst(ctx, x, y, 7 + index % 4, color, 0.42, 6, phase * TAU);
        }
    }
    if (id === "new-year-operator" || id === "liberty-vanguard") {
        burst(ctx, size * 0.23, size * 0.18, 20 + Math.sin(phase * TAU) * 4, colors[0], 0.95, 16, phase);
        burst(ctx, size * 0.78, size * 0.25, 16 + Math.cos(phase * TAU) * 5, colors[1], 0.9, 14, -phase);
    }
    return canvas;
}

function encodeGif(frames, width, height, paletteSize, delay) {
    const gif = GIFEncoder();
    for (const frame of frames) {
        const rgba = frame.getContext("2d").getImageData(0, 0, width, height).data;
        const palette = quantize(rgba, paletteSize, { format: "rgb444" });
        gif.writeFrame(applyPalette(rgba, palette, "rgb444"), width, height, {
            palette, delay, repeat: 0, dispose: 1
        });
    }
    gif.finish();
    return Buffer.from(gif.bytes());
}

function drawFireworksBannerFrame(frame, frameCount) {
    const width = 960;
    const height = 128;
    const phase = frame / frameCount;
    const canvas = createCanvas(width, height);
    const ctx = canvas.getContext("2d");
    const background = ctx.createLinearGradient(0, 0, width, height);
    background.addColorStop(0, "#05030D");
    background.addColorStop(0.45, "#111A36");
    background.addColorStop(0.72, "#25071A");
    background.addColorStop(1, "#030408");
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, width, height);

    for (let index = 0; index < 9; index++) {
        const cycle = (phase + index * 0.137) % 1;
        const x = 70 + ((index * 197) % 840);
        const y = 24 + ((index * 29) % 58);
        const radius = 7 + Math.sin(cycle * Math.PI) * (24 + index % 4 * 7);
        const color = ["#FACC15", "#38BDF8", "#F43F5E", "#F8FAFC", "#A855F7"][index % 5];
        const alpha = Math.sin(cycle * Math.PI) * 0.95;
        burst(ctx, x, y, radius, color, Math.max(0.08, alpha), 18 + index, phase * 0.5 + index);
        if (cycle > 0.36 && cycle < 0.9) {
            for (let spark = 0; spark < 4; spark++) {
                ctx.globalAlpha = (1 - cycle) * 0.65;
                ctx.fillStyle = color;
                ctx.beginPath();
                ctx.arc(x + Math.cos(spark * 1.7) * radius, y + Math.sin(spark * 1.7) * radius + cycle * 18, 1.2, 0, TAU);
                ctx.fill();
            }
            ctx.globalAlpha = 1;
        }
    }
    ctx.fillStyle = "rgba(2,2,6,0.38)";
    ctx.fillRect(0, 38, width, 54);
    ctx.strokeStyle = "rgba(250,204,21,0.66)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 38);
    ctx.lineTo(width, 38);
    ctx.moveTo(0, 92);
    ctx.lineTo(width, 92);
    ctx.stroke();
    ctx.shadowColor = "#38BDF8";
    ctx.shadowBlur = 12;
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "900 38px sans-serif";
    ctx.fillText("FNT • NEW YEAR FIREWORKS", 42, 79, 630);
    ctx.shadowColor = "#FACC15";
    ctx.fillStyle = "#FACC15";
    ctx.font = "800 19px sans-serif";
    ctx.fillText("MIDNIGHT COMMAND • 2027", 682, 76, 235);
    ctx.shadowBlur = 0;
    return canvas;
}

async function main() {
    for (const [id, sourceName] of logoVariants) {
        const source = await loadImage(path.join(assetDirectory, sourceName));
        const frames = Array.from({ length: 10 }, (_, frame) => drawLogoFrame(source, id, frame, 10, 192));
        fs.writeFileSync(path.join(assetDirectory, `b3ar-${id}.gif`), encodeGif(frames, 192, 192, 64, 100));
        console.log(`Generated ${id}`);
    }
    const bannerFrames = Array.from({ length: 24 }, (_, frame) => drawFireworksBannerFrame(frame, 24));
    fs.writeFileSync(path.join(assetDirectory, "fnt-firework-finale.gif"), encodeGif(bannerFrames, 960, 128, 96, 70));
    console.log("Generated firework-finale banner");
}

main().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
