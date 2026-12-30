/* eslint-disable no-console */
const fs = require("node:fs");
const path = require("node:path");
const { createCanvas, loadImage } = require("@napi-rs/canvas");

const sheetPath = process.argv[2] ? path.resolve(process.argv[2])
    : path.resolve(process.env.TITANBOT_SEASONAL_SKIN_SHEET || "");
if (!sheetPath || !fs.existsSync(sheetPath)) {
    throw new Error("Pass the generated seasonal outfit-sheet PNG path as the first argument.");
}
const outputDirectory = path.resolve(__dirname, "..", "assets", "mascot");
const skins = [
    "new-year-operator",
    "crimson-cupid",
    "lucky-warden",
    "spring-sentinel",
    "service-guardian",
    "liberty-vanguard",
    "forge-operator",
    "hallow-warden",
    "honor-guard",
    "harvest-chief"
];

async function main() {
    const sheet = await loadImage(sheetPath);
    const columns = 5;
    const rows = 2;
    const cellWidth = sheet.width / columns;
    const cellHeight = sheet.height / rows;
    for (let index = 0; index < skins.length; index++) {
        const column = index % columns;
        const row = Math.floor(index / columns);
        const canvas = createCanvas(192, 192);
        const context = canvas.getContext("2d");
        const sourceX = Math.round(column * cellWidth + cellWidth * 0.01);
        const sourceY = Math.round(row * cellHeight + cellHeight * 0.01);
        const sourceWidth = Math.round(cellWidth * 0.98);
        const sourceHeight = Math.round(cellHeight * 0.98);
        context.drawImage(sheet, sourceX, sourceY, sourceWidth, sourceHeight, 0, 0, 192, 192);
        fs.writeFileSync(path.join(outputDirectory, `b3ar-${skins[index]}.png`), canvas.toBuffer("image/png"));
        console.log(`Imported ${skins[index]}`);
    }
}

main().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
