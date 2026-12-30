import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { createCanvas, type SKRSContext2D } from "@napi-rs/canvas";
import type { Guild } from "discord.js";
import {
    BRAND_BANNERS, BRAND_EMOJIS, BRAND_LOGOS, BrandSettingsStore, brandDraftFingerprint,
    type BrandBannerId, type BrandDraft, type BrandLogoId, type BrandSettings
} from "../../features/brandSettings";
import { BRAND_SETTINGS_FILE } from "../core/config";

type RawBrandFile = {
    name: string;
    data: Buffer;
    contentType: "image/gif" | "image/png";
};

export type DigitalBrandTheme = {
    id: "operations" | "raids" | "progression" | "economy" | "games" | "support" | "pets";
    color: number;
    bannerName: string;
    label: string;
};

type ThemeDefinition = Omit<DigitalBrandTheme, "color" | "bannerName"> & {
    colorField: "primaryColor" | "accentColor";
};

const BRAND_ASSET_DIRECTORY = path.resolve(__dirname, "..", "..", "..", "assets", "mascot");
const ANIMATED_BANNER_FILES: Record<BrandBannerId, string> = {
    "lightning-run": "fnt-lightning-run.gif",
    "plasma-blue": "fnt-plasma-blue.gif",
    "void-purple": "fnt-void-purple.gif",
    "toxic-green": "fnt-toxic-green.gif",
    "ember-orange": "fnt-ember-orange.gif",
    "frost-cyan": "fnt-frost-cyan.gif",
    "royal-gold": "fnt-royal-gold.gif",
    "winter-white": "fnt-winter-white.gif",
    "neon-pink": "fnt-neon-pink.gif",
    "stealth-crimson": "fnt-stealth-crimson.gif",
    "firework-finale": "fnt-firework-finale.gif"
};
const LOGO_FILES = Object.fromEntries(
    BRAND_LOGOS.map(item => [item.id, `b3ar-${item.id}.gif`] as const)
) as Record<BrandLogoId, string>;
export const B3AR_SANTA_ATTACHMENT_NAME = "b3ar-santa.gif";
export const B3AR_FALLBACK_MARK = "🐻";
const CUSTOM_EMOJI_NAME = "b3ar_blackred";
const BRAND_WIDTH = 960;
const BRAND_HEIGHT = 128;
const MAX_BRAND_CACHE_ENTRIES = 64;
const THEME_DEFINITIONS: Record<DigitalBrandTheme["id"], ThemeDefinition> = {
    operations: { id: "operations", colorField: "primaryColor", label: "OPERATIONS" },
    raids: { id: "raids", colorField: "accentColor", label: "RAID OPS" },
    progression: { id: "progression", colorField: "primaryColor", label: "PROGRESSION" },
    economy: { id: "economy", colorField: "accentColor", label: "ECONOMY" },
    games: { id: "games", colorField: "primaryColor", label: "CASINO" },
    support: { id: "support", colorField: "accentColor", label: "SUPPORT" },
    pets: { id: "pets", colorField: "primaryColor", label: "PETS" }
};

export const brandSettingsStore = new BrandSettingsStore(BRAND_SETTINGS_FILE);
const brandAssetCache = new Map<string, RawBrandFile>();
let activeB3arMark = B3AR_FALLBACK_MARK;

function hexNumber(value: string): number {
    return Number.parseInt(value.replace("#", ""), 16);
}

function rgb(value: string): [number, number, number] {
    return [
        Number.parseInt(value.slice(1, 3), 16),
        Number.parseInt(value.slice(3, 5), 16),
        Number.parseInt(value.slice(5, 7), 16)
    ];
}

function rgba(value: string, alpha: number): string {
    const [red, green, blue] = rgb(value);
    return `rgba(${red},${green},${blue},${alpha})`;
}

function mixHex(left: string, right: string, ratio: number): string {
    const a = rgb(left);
    const b = rgb(right);
    const channel = (index: number) => Math.round(a[index] + (b[index] - a[index]) * ratio)
        .toString(16).padStart(2, "0").toUpperCase();
    return `#${channel(0)}${channel(1)}${channel(2)}`;
}

function draftHash(draft: BrandDraft): string {
    return crypto.createHash("sha1").update(brandDraftFingerprint(draft)).digest("hex").slice(0, 8);
}

function storeFile(file: RawBrandFile): RawBrandFile {
    brandAssetCache.set(file.name, file);
    while (brandAssetCache.size > MAX_BRAND_CACHE_ENTRIES) {
        const oldest = brandAssetCache.keys().next().value as string | undefined;
        if (!oldest) break;
        brandAssetCache.delete(oldest);
    }
    return file;
}

export function getBrandSettings(): Readonly<BrandSettings> {
    return brandSettingsStore.get();
}

export function getB3arBrandMark(draftOverride?: BrandDraft): string {
    const emoji = (draftOverride || brandSettingsStore.getActiveDraft()).emoji;
    if (emoji === "b3ar") return activeB3arMark;
    return BRAND_EMOJIS.find(item => item.id === emoji)?.glyph || "";
}

export function getBrandLogoAttachmentName(draft: BrandDraft = brandSettingsStore.getActiveDraft()): string {
    return `b3ar-${draft.logo}-${draftHash(draft)}.gif`;
}

export function getBrandLogoAttachmentUrl(draft?: BrandDraft): string {
    return `attachment://${getBrandLogoAttachmentName(draft)}`;
}

function resolveThemeId(commandOrScope: string): DigitalBrandTheme["id"] {
    const key = commandOrScope.toLowerCase();
    if (/\b(raid|pmc|boss|gear|condition|loadout)\b/.test(key)) return "raids";
    if (/\b(xp|profile|progress|level|leaderboard|achievement)\b/.test(key)) return "progression";
    if (/\b(bank|balance|token|shop|inventory|buy|sell|trade|economy)\b/.test(key)) return "economy";
    if (/\b(game|dice|roulette|blackjack|crash|slots|coin|baccarat|hilo|keno|casino)\b/.test(key)) return "games";
    if (/\b(ticket|support|moderation|warn|ban|staff|health|incident)\b/.test(key)) return "support";
    if (/\b(pet|hatch|beast|egg|mutation|trophy)\b/.test(key)) return "pets";
    return "operations";
}

function themeFor(definition: ThemeDefinition, draft: BrandDraft): DigitalBrandTheme {
    const colorKey = [
        draft.primaryColor.slice(1),
        draft.secondaryColor.slice(1),
        draft.accentColor.slice(1)
    ].join("-");
    const bannerRevision = crypto.createHash("sha1")
        .update(`${draft.banner}:${definition.id}:${colorKey}`)
        .digest("hex")
        .slice(0, 8);
    return {
        id: definition.id,
        label: definition.label,
        color: hexNumber(draft[definition.colorField]),
        bannerName: `fnt-brand-${draft.banner}-${definition.id}-${colorKey}-${bannerRevision}.gif`
    };
}

export function getDigitalCommandTheme(commandOrScope: string, draftOverride?: BrandDraft): DigitalBrandTheme {
    const draft = draftOverride || brandSettingsStore.getActiveDraft();
    return themeFor(THEME_DEFINITIONS[resolveThemeId(commandOrScope)], draft);
}

export function getDigitalBannerUrl(theme: DigitalBrandTheme): string {
    return `attachment://${theme.bannerName}`;
}

function drawRedline(ctx: SKRSContext2D, draft: BrandDraft): void {
    for (let x = -BRAND_HEIGHT; x < BRAND_WIDTH + BRAND_HEIGHT; x += 84) {
        ctx.save();
        ctx.translate(x, 0);
        ctx.rotate(-0.52);
        ctx.fillStyle = rgba(draft.primaryColor, 0.14);
        ctx.fillRect(0, -80, 24, BRAND_HEIGHT * 2.5);
        ctx.restore();
    }
}

function drawGrid(ctx: SKRSContext2D, draft: BrandDraft): void {
    ctx.strokeStyle = rgba(draft.primaryColor, 0.18);
    ctx.lineWidth = 1;
    for (let x = 0; x <= BRAND_WIDTH; x += 32) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, BRAND_HEIGHT);
        ctx.stroke();
    }
    for (let y = 0; y <= BRAND_HEIGHT; y += 24) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(BRAND_WIDTH, y);
        ctx.stroke();
    }
}

function drawCircuit(ctx: SKRSContext2D, draft: BrandDraft): void {
    ctx.strokeStyle = rgba(draft.primaryColor, 0.48);
    ctx.lineWidth = 2;
    for (let row = 0; row < 4; row++) {
        const y = 18 + row * 31;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(120 + row * 73, y);
        ctx.lineTo(152 + row * 73, y + (row % 2 ? -9 : 9));
        ctx.lineTo(BRAND_WIDTH, y + (row % 2 ? -9 : 9));
        ctx.stroke();
    }
}

function drawWinter(ctx: SKRSContext2D, draft: BrandDraft): void {
    for (let index = 0; index < 90; index++) {
        const x = (index * 97) % BRAND_WIDTH;
        const y = (index * 53) % BRAND_HEIGHT;
        const radius = 0.5 + (index % 4) * 0.35;
        ctx.fillStyle = `rgba(255,255,255,${0.12 + (index % 3) * 0.07})`;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.fillStyle = rgba(draft.primaryColor, 0.18);
    ctx.fillRect(0, BRAND_HEIGHT - 22, BRAND_WIDTH, 22);
}

function drawRadar(ctx: SKRSContext2D, draft: BrandDraft): void {
    const centers = [190, 600, 880];
    ctx.strokeStyle = rgba(draft.primaryColor, 0.42);
    for (const center of centers) {
        for (let radius = 18; radius <= 72; radius += 18) {
            ctx.beginPath();
            ctx.arc(center, BRAND_HEIGHT / 2, radius, 0, Math.PI * 2);
            ctx.stroke();
        }
        ctx.beginPath();
        ctx.moveTo(center, 8);
        ctx.lineTo(center, BRAND_HEIGHT - 8);
        ctx.moveTo(center - 78, BRAND_HEIGHT / 2);
        ctx.lineTo(center + 78, BRAND_HEIGHT / 2);
        ctx.stroke();
    }
}

function drawSector(ctx: SKRSContext2D, draft: BrandDraft): void {
    for (let index = 0; index < 8; index++) {
        const x = 40 + index * 132;
        ctx.fillStyle = rgba(index % 2 ? draft.accentColor : draft.primaryColor, 0.2);
        ctx.beginPath();
        ctx.moveTo(x, 16);
        ctx.lineTo(x + 90, 16);
        ctx.lineTo(x + 58, BRAND_HEIGHT - 16);
        ctx.lineTo(x - 32, BRAND_HEIGHT - 16);
        ctx.closePath();
        ctx.fill();
    }
}

function drawDiamonds(ctx: SKRSContext2D, draft: BrandDraft): void {
    ctx.strokeStyle = rgba(draft.primaryColor, 0.26);
    ctx.lineWidth = 2;
    for (let row = 0; row < 3; row++) {
        for (let column = 0; column < 14; column++) {
            const x = 26 + column * 72 + (row % 2) * 36;
            const y = 20 + row * 42;
            ctx.beginPath();
            ctx.moveTo(x, y - 18);
            ctx.lineTo(x + 30, y);
            ctx.lineTo(x, y + 18);
            ctx.lineTo(x - 30, y);
            ctx.closePath();
            ctx.stroke();
        }
    }
}

function drawChevrons(ctx: SKRSContext2D, draft: BrandDraft): void {
    ctx.lineWidth = 8;
    for (let column = 0; column < 11; column++) {
        ctx.strokeStyle = rgba(column % 2 ? draft.accentColor : draft.primaryColor, 0.28);
        const x = column * 104 - 50;
        ctx.beginPath();
        ctx.moveTo(x, 14);
        ctx.lineTo(x + 54, BRAND_HEIGHT / 2);
        ctx.lineTo(x, BRAND_HEIGHT - 14);
        ctx.stroke();
    }
}

function drawHeatSignal(ctx: SKRSContext2D, draft: BrandDraft): void {
    for (let index = 0; index < 28; index++) {
        const height = 18 + ((index * 37) % 92);
        ctx.fillStyle = rgba(index % 3 ? draft.primaryColor : draft.accentColor, 0.18 + (index % 4) * 0.05);
        ctx.fillRect(index * 36, BRAND_HEIGHT - height, 22, height);
    }
}

function drawCarbon(ctx: SKRSContext2D, draft: BrandDraft, redDominant = false): void {
    for (let row = 0; row < 8; row++) {
        for (let column = 0; column < 30; column++) {
            const x = column * 34 + (row % 2) * 17;
            const y = row * 17 - 2;
            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(-0.65);
            ctx.fillStyle = rgba((row + column) % 3 ? draft.primaryColor : draft.secondaryColor,
                redDominant ? 0.27 : 0.12);
            ctx.fillRect(-8, -22, 11, 34);
            ctx.restore();
        }
    }
}

function drawScanlines(ctx: SKRSContext2D, draft: BrandDraft): void {
    for (let y = 4; y < BRAND_HEIGHT; y += 7) {
        ctx.fillStyle = rgba(draft.primaryColor, y % 3 ? 0.1 : 0.24);
        ctx.fillRect(0, y, BRAND_WIDTH, y % 3 ? 1 : 2);
    }
    for (let x = 24; x < BRAND_WIDTH; x += 84) {
        ctx.fillStyle = rgba("#F4F4F5", 0.06);
        ctx.fillRect(x, 0, 1, BRAND_HEIGHT);
    }
}

function drawCrosshair(ctx: SKRSContext2D, draft: BrandDraft): void {
    ctx.strokeStyle = rgba(draft.primaryColor, 0.48);
    ctx.lineWidth = 2;
    for (const centerX of [160, 480, 800]) {
        ctx.beginPath();
        ctx.arc(centerX, BRAND_HEIGHT / 2, 42, 0, Math.PI * 2);
        ctx.moveTo(centerX - 66, BRAND_HEIGHT / 2);
        ctx.lineTo(centerX + 66, BRAND_HEIGHT / 2);
        ctx.moveTo(centerX, 8);
        ctx.lineTo(centerX, BRAND_HEIGHT - 8);
        ctx.stroke();
    }
}

function drawVortex(ctx: SKRSContext2D, draft: BrandDraft): void {
    for (let radius = 18; radius < BRAND_WIDTH; radius += 18) {
        ctx.strokeStyle = rgba(draft.primaryColor, Math.max(0.04, 0.3 - radius / 3500));
        ctx.beginPath();
        ctx.ellipse(BRAND_WIDTH * 0.74, BRAND_HEIGHT * 0.5, radius, radius * 0.34, -0.12, 0, Math.PI * 2);
        ctx.stroke();
    }
}

function drawHorizon(ctx: SKRSContext2D, draft: BrandDraft): void {
    for (let layer = 0; layer < 5; layer++) {
        ctx.fillStyle = rgba(layer % 2 ? draft.accentColor : draft.primaryColor, 0.12 + layer * 0.03);
        ctx.beginPath();
        ctx.moveTo(0, BRAND_HEIGHT);
        for (let x = 0; x <= BRAND_WIDTH; x += 80) {
            ctx.lineTo(x, 58 + layer * 11 + ((x / 80 + layer) % 3) * 9);
        }
        ctx.lineTo(BRAND_WIDTH, BRAND_HEIGHT);
        ctx.closePath();
        ctx.fill();
    }
}

function drawSignalBars(ctx: SKRSContext2D, draft: BrandDraft): void {
    for (let index = 0; index < 32; index++) {
        const height = 8 + index * 3.5;
        ctx.fillStyle = rgba(index % 4 ? draft.primaryColor : draft.accentColor, 0.18 + (index % 5) * 0.04);
        ctx.fillRect(20 + index * 29, BRAND_HEIGHT - height, 15, height);
    }
}

function drawFrostShards(ctx: SKRSContext2D, draft: BrandDraft): void {
    for (let index = 0; index < 28; index++) {
        const x = (index * 83) % BRAND_WIDTH;
        const y = (index * 41) % BRAND_HEIGHT;
        ctx.fillStyle = rgba(index % 3 ? draft.primaryColor : "#F4F4F5", 0.1 + (index % 4) * 0.04);
        ctx.beginPath();
        ctx.moveTo(x, y - 28);
        ctx.lineTo(x + 12, y + 10);
        ctx.lineTo(x - 17, y + 18);
        ctx.closePath();
        ctx.fill();
    }
}

function drawBunker(ctx: SKRSContext2D, draft: BrandDraft): void {
    for (let panel = 0; panel < 12; panel++) {
        const x = panel * 84;
        ctx.fillStyle = rgba(draft.secondaryColor, 0.52);
        ctx.fillRect(x + 3, 8, 72, BRAND_HEIGHT - 16);
        ctx.strokeStyle = rgba(draft.primaryColor, 0.26);
        ctx.lineWidth = 3;
        ctx.strokeRect(x + 3, 8, 72, BRAND_HEIGHT - 16);
        ctx.fillStyle = rgba(draft.primaryColor, 0.2);
        ctx.fillRect(x + 10, 14, 8, BRAND_HEIGHT - 28);
    }
}

function drawPulse(ctx: SKRSContext2D, draft: BrandDraft): void {
    ctx.strokeStyle = rgba(draft.primaryColor, 0.64);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 70);
    for (let x = 0; x <= BRAND_WIDTH; x += 48) {
        const center = x + 24;
        ctx.lineTo(center - 18, 70);
        ctx.lineTo(center - 8, 70);
        ctx.lineTo(center, 18 + (x % 96 ? 8 : 0));
        ctx.lineTo(center + 9, 106);
        ctx.lineTo(center + 18, 70);
        ctx.lineTo(x + 48, 70);
    }
    ctx.stroke();
}

function drawMatrixDots(ctx: SKRSContext2D, draft: BrandDraft): void {
    for (let row = 0; row < 9; row++) {
        for (let column = 0; column < 62; column++) {
            const active = (row * 19 + column * 7) % 11 < 3;
            ctx.fillStyle = rgba(active ? draft.primaryColor : "#F4F4F5", active ? 0.32 : 0.04);
            ctx.beginPath();
            ctx.arc(12 + column * 16, 8 + row * 14, active ? 1.7 : 0.8, 0, Math.PI * 2);
            ctx.fill();
        }
    }
}

function drawIronGrid(ctx: SKRSContext2D, draft: BrandDraft): void {
    drawGrid(ctx, draft);
    for (let x = 0; x < BRAND_WIDTH; x += 160) {
        ctx.fillStyle = rgba(draft.primaryColor, 0.16);
        ctx.fillRect(x, 0, 8, BRAND_HEIGHT);
        ctx.fillStyle = rgba("#F4F4F5", 0.05);
        ctx.fillRect(x + 8, 0, 3, BRAND_HEIGHT);
    }
}

function drawTopographic(ctx: SKRSContext2D, draft: BrandDraft): void {
    ctx.strokeStyle = rgba(draft.primaryColor, 0.26);
    ctx.lineWidth = 1.5;
    for (let layer = 0; layer < 9; layer++) {
        ctx.beginPath();
        for (let x = 0; x <= BRAND_WIDTH; x += 12) {
            const y = 16 + layer * 13 + Math.sin(x / 48 + layer * 0.8) * 7;
            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        }
        ctx.stroke();
    }
}

function drawHoliday(ctx: SKRSContext2D, draft: BrandDraft): void {
    drawWinter(ctx, draft);
    for (let index = 0; index < 32; index++) {
        const x = 18 + (index * 61) % BRAND_WIDTH;
        const y = 12 + (index % 4) * 8;
        ctx.fillStyle = rgba(index % 2 ? draft.primaryColor : "#F4F4F5", 0.58);
        ctx.beginPath();
        ctx.arc(x, y, 2.5, 0, Math.PI * 2);
        ctx.fill();
    }
}

function drawBannerPattern(ctx: SKRSContext2D, draft: BrandDraft): void {
    const banner = draft.banner as string;
    if (banner === "redline") drawRedline(ctx, draft);
    else if (banner === "blackout-grid") drawGrid(ctx, draft);
    else if (banner === "crimson-circuit") drawCircuit(ctx, draft);
    else if (banner === "winter-alert") drawWinter(ctx, draft);
    else if (banner === "radar-sweep") drawRadar(ctx, draft);
    else if (banner === "sector-lock") drawSector(ctx, draft);
    else if (banner === "diamond-armor") drawDiamonds(ctx, draft);
    else if (banner === "tactical-chevron") drawChevrons(ctx, draft);
    else if (banner === "heat-signal") drawHeatSignal(ctx, draft);
    else if (banner === "carbon-fiber") drawCarbon(ctx, draft);
    else if (banner === "scanlines") drawScanlines(ctx, draft);
    else if (banner === "crosshair") drawCrosshair(ctx, draft);
    else if (banner === "crimson-vortex") drawVortex(ctx, draft);
    else if (banner === "black-horizon") drawHorizon(ctx, draft);
    else if (banner === "snowstorm-grid") { drawGrid(ctx, draft); drawWinter(ctx, draft); }
    else if (banner === "signal-bars") drawSignalBars(ctx, draft);
    else if (banner === "red-carbon") drawCarbon(ctx, draft, true);
    else if (banner === "frost-shards") drawFrostShards(ctx, draft);
    else if (banner === "bunker-doors") drawBunker(ctx, draft);
    else if (banner === "pulse-line") drawPulse(ctx, draft);
    else if (banner === "matrix-dots") drawMatrixDots(ctx, draft);
    else if (banner === "iron-grid") drawIronGrid(ctx, draft);
    else if (banner === "topographic") drawTopographic(ctx, draft);
    else drawHoliday(ctx, draft);
}

function renderBanner(theme: DigitalBrandTheme, draft: BrandDraft): Buffer {
    const canvas = createCanvas(BRAND_WIDTH, BRAND_HEIGHT);
    const ctx = canvas.getContext("2d");
    const gradient = ctx.createLinearGradient(0, 0, BRAND_WIDTH, BRAND_HEIGHT);
    gradient.addColorStop(0, draft.secondaryColor);
    gradient.addColorStop(0.46, mixHex(draft.secondaryColor, draft.accentColor, 0.26));
    gradient.addColorStop(0.78, mixHex(draft.secondaryColor, draft.primaryColor, 0.54));
    gradient.addColorStop(1, draft.secondaryColor);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, BRAND_WIDTH, BRAND_HEIGHT);

    drawBannerPattern(ctx, draft);

    ctx.fillStyle = rgba(draft.secondaryColor, 0.58);
    ctx.fillRect(0, 0, 18, BRAND_HEIGHT);
    ctx.fillStyle = draft.primaryColor;
    ctx.fillRect(18, 0, 7, BRAND_HEIGHT);
    ctx.fillStyle = rgba(draft.primaryColor, 0.74);
    ctx.fillRect(0, BRAND_HEIGHT - 8, BRAND_WIDTH, 8);
    ctx.shadowColor = rgba(draft.primaryColor, 0.72);
    ctx.shadowBlur = 8;
    ctx.fillStyle = "#F4F4F5";
    ctx.font = "bold 34px sans-serif";
    ctx.fillText(`FNT ${theme.label}`, 52, 69, BRAND_WIDTH - 88);
    ctx.shadowBlur = 0;
    return canvas.toBuffer("image/png");
}

function cachedRawFile(name: string, filePath: string, contentType: RawBrandFile["contentType"]): RawBrandFile {
    const cached = brandAssetCache.get(name);
    if (cached) return cached;
    if (!fs.existsSync(filePath)) throw new Error(`Brand asset is missing: ${filePath}`);
    return storeFile({ name, data: fs.readFileSync(filePath), contentType });
}

function knownLogoFile(name: string, _draft: BrandDraft): RawBrandFile | null {
    if (name === B3AR_SANTA_ATTACHMENT_NAME) {
        return cachedRawFile(name, path.join(BRAND_ASSET_DIRECTORY, B3AR_SANTA_ATTACHMENT_NAME), "image/gif");
    }
    const match = name.match(/^b3ar-([a-z0-9-]+)-[0-9a-f]{8}\.gif$/);
    if (!match) return null;
    const logo = match[1] as BrandLogoId;
    if (!LOGO_FILES[logo]) return null;
    return cachedRawFile(name, path.join(BRAND_ASSET_DIRECTORY, LOGO_FILES[logo]), "image/gif");
}

function knownBannerFile(name: string, draft: BrandDraft): RawBrandFile | null {
    const match = name.match(/^fnt-brand-([a-z0-9-]+)-(operations|raids|progression|economy|games|support|pets)-([0-9A-F]{6})-([0-9A-F]{6})-([0-9A-F]{6})-[0-9a-f]{8}\.(gif|png)$/);
    if (!match) return null;
    if (!BRAND_BANNERS.some(item => item.id === match[1])) return null;
    const previewDraft: BrandDraft = {
        ...draft,
        banner: match[1] as BrandBannerId,
        primaryColor: `#${match[3]}`,
        secondaryColor: `#${match[4]}`,
        accentColor: `#${match[5]}`
    };
    const theme = themeFor(THEME_DEFINITIONS[match[2] as DigitalBrandTheme["id"]], previewDraft);
    if (theme.bannerName !== name) return null;
    const cached = brandAssetCache.get(name);
    if (cached) return cached;
    const animatedFile = ANIMATED_BANNER_FILES[previewDraft.banner];
    if (animatedFile) return cachedRawFile(name, path.join(BRAND_ASSET_DIRECTORY, animatedFile), "image/gif");
    return storeFile({ name, data: renderBanner(theme, previewDraft), contentType: "image/png" });
}

export function referencedBrandFiles(value: unknown): RawBrandFile[] {
    const serialized = JSON.stringify(value);
    const matches = [...serialized.matchAll(/attachment:\/\/([a-zA-Z0-9_.-]+)/g)].map(match => match[1]);
    const draft = brandSettingsStore.getActiveDraft();
    const files = new Map<string, RawBrandFile>();
    for (const name of matches) {
        const file = knownLogoFile(name, draft) || knownBannerFile(name, draft);
        if (file) files.set(file.name, file);
    }
    return [...files.values()];
}

export function verifyB3arBrandAssets(): void {
    const required = [
        B3AR_SANTA_ATTACHMENT_NAME,
        ...Object.values(ANIMATED_BANNER_FILES),
        ...Object.values(LOGO_FILES)
    ];
    const missing = [...new Set(required)].filter(name => !fs.existsSync(path.join(BRAND_ASSET_DIRECTORY, name)));
    if (missing.length) {
        console.error(`[brand] ${missing.length} B3AR black/red asset(s) are missing: ${missing.join(", ")}`);
        return;
    }
    console.log(`[brand] Verified ${BRAND_LOGOS.length} B3AR logo variants and ${BRAND_BANNERS.length} animated banner themes.`);
}

export async function ensureB3arSantaEmoji(guild: Guild): Promise<string> {
    verifyB3arBrandAssets();
    try {
        const emojis = await guild.emojis.fetch();
        const existing = emojis.find(emoji => emoji.name === CUSTOM_EMOJI_NAME);
        if (existing) {
            activeB3arMark = existing.toString();
            console.log(`[brand] Using black/red B3AR emoji ${activeB3arMark}.`);
            return activeB3arMark;
        }
        const created = await guild.emojis.create({
            attachment: path.join(BRAND_ASSET_DIRECTORY, B3AR_SANTA_ATTACHMENT_NAME),
            name: CUSTOM_EMOJI_NAME,
            reason: "Install the approved black/red tactical B3AR Santa mascot."
        });
        activeB3arMark = created.toString();
        console.log(`[brand] Installed black/red B3AR emoji ${activeB3arMark}.`);
    } catch (error) {
        console.warn("[brand] The custom B3AR emoji could not be installed; the black/red fallback remains active.", error);
        activeB3arMark = B3AR_FALLBACK_MARK;
    }
    return activeB3arMark;
}
