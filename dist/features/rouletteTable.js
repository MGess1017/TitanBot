"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.renderRouletteTable = renderRouletteTable;
const canvas_1 = require("@napi-rs/canvas");
const node_path_1 = __importDefault(require("node:path"));
const casinoBalance_1 = require("../game/casinoBalance");
function renderRouletteTable(landed, choice) {
    if (landed !== null && !casinoBalance_1.AMERICAN_ROULETTE_WHEEL.some(pocket => pocket === landed))
        throw new Error("Invalid roulette pocket.");
    if (!canvas_1.GlobalFonts.registerFromPath(node_path_1.default.resolve(__dirname, "..", "..", "assets", "fonts", "Rajdhani-Bold.ttf"), "RouletteFont")) {
        throw new Error("Roulette font could not be loaded.");
    }
    const canvas = (0, canvas_1.createCanvas)(1200, 620);
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#101522";
    ctx.fillRect(0, 0, 1200, 620);
    ctx.fillStyle = "#f4d184";
    ctx.font = "bold 42px RouletteFont";
    ctx.fillText("FNT CASINO  /  ROULETTE", 38, 58);
    ctx.fillStyle = "#d6dfdb";
    ctx.font = "bold 24px RouletteFont";
    ctx.fillText(`YOUR BET: ${choice.toUpperCase()}     ${landed === null ? "CHOOSE A BET AND SPIN" : `BALL LANDED: ${landed}`}`, 40, 100);
    const colors = { red: "#bd343e", black: "#20242e", green: "#21855e" };
    const cx = 210, cy = 335, radius = 175;
    for (let index = 0; index < casinoBalance_1.AMERICAN_ROULETTE_WHEEL.length; index++) {
        const pocket = casinoBalance_1.AMERICAN_ROULETTE_WHEEL[index];
        const start = index * Math.PI * 2 / casinoBalance_1.AMERICAN_ROULETTE_WHEEL.length - Math.PI / 2;
        const end = (index + 1) * Math.PI * 2 / casinoBalance_1.AMERICAN_ROULETTE_WHEEL.length - Math.PI / 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, radius, start, end);
        ctx.closePath();
        ctx.fillStyle = colors[(0, casinoBalance_1.getAmericanRouletteColor)(pocket)];
        ctx.fill();
        if (pocket === landed) {
            const angle = (start + end) / 2;
            ctx.beginPath();
            ctx.arc(cx + Math.cos(angle) * 144, cy + Math.sin(angle) * 144, 9, 0, Math.PI * 2);
            ctx.fillStyle = "#fffdf2";
            ctx.fill();
        }
    }
    ctx.beginPath();
    ctx.arc(cx, cy, 88, 0, Math.PI * 2);
    ctx.fillStyle = "#c29b4d";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy, 72, 0, Math.PI * 2);
    ctx.fillStyle = "#181e2a";
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.font = "bold 38px RouletteFont";
    ctx.fillText(landed ?? "SPIN", cx, cy + 14);
    const x0 = 450, y0 = 210, cellW = 58, cellH = 70;
    const cell = (pocket, x, y, width, height) => {
        ctx.fillStyle = colors[(0, casinoBalance_1.getAmericanRouletteColor)(pocket)];
        ctx.fillRect(x, y, width, height);
        ctx.strokeStyle = pocket === landed ? "#ffe595" : "#c2cfbb";
        ctx.lineWidth = pocket === landed ? 5 : 1;
        ctx.strokeRect(x, y, width, height);
        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 25px RouletteFont";
        ctx.textAlign = "center";
        ctx.fillText(pocket, x + width / 2, y + height / 2 + 9);
        if (pocket === landed) {
            ctx.beginPath();
            ctx.arc(x + width - 10, y + 10, 7, 0, Math.PI * 2);
            ctx.fillStyle = "#fffdf2";
            ctx.fill();
        }
    };
    cell("0", x0 - 65, y0, 60, 102);
    cell("00", x0 - 65, y0 + 108, 60, 102);
    for (let column = 0; column < 12; column++) {
        for (let row = 0; row < 3; row++)
            cell(String(column * 3 + 3 - row), x0 + column * cellW, y0 + row * cellH, cellW - 2, cellH - 2);
    }
    ctx.textAlign = "left";
    ctx.fillStyle = "#d6dfdb";
    ctx.font = "bold 22px RouletteFont";
    ctx.fillText("AMERICAN DOUBLE-ZERO  •  WHITE BALL MARKS THE RESULT", 405, 470);
    ctx.fillText("RED / BLACK / ODD / EVEN: 1:1     GREEN: 17:1     NUMBER: 35:1", 405, 505);
    return canvas.toBuffer("image/png");
}
