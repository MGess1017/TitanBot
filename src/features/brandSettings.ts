import fs from "fs-extra";
import path from "node:path";

export const BRAND_LOGOS = [
    { id: "tactical-santa", name: "Tactical Santa", description: "The approved full B3AR mascot profile" },
    { id: "shadow-ops", name: "Shadow Ops", description: "Close blacked-out tactical crop" },
    { id: "crimson-guard", name: "Crimson Guard", description: "Red duotone with a heavy command border" },
    { id: "winter-watch", name: "Winter Watch", description: "Frosted close-up with snow animation" },
    { id: "redline-elite", name: "Redline Elite", description: "Diagonal crimson edge and compact crop" },
    { id: "santa-sentinel", name: "Santa Sentinel", description: "Centered emblem with a steel perimeter" },
    { id: "frostbite-operator", name: "Frostbite Operator", description: "Snow-heavy red winter profile" },
    { id: "midnight-warden", name: "Midnight Warden", description: "Dark zoom with red eye emphasis" },
    { id: "bloodline-chief", name: "Bloodline Chief", description: "Deep-crimson pulse and close command crop" },
    { id: "snowstorm-vanguard", name: "Snowstorm Vanguard", description: "Bright snow over black tactical armor" },
    { id: "crimson-extraction", name: "Crimson Extraction", description: "Action-focused crop and red target glow" },
    { id: "nightfall-santa", name: "Nightfall Santa", description: "Near-black profile with crisp red outline" }
] as const;
export type BrandLogoId = typeof BRAND_LOGOS[number]["id"];

export const BRAND_BANNERS = [
    { id: "lightning-run", name: "FNT Lightning Run", description: "Animated B3AR PMC runner with FNT lightning and speed trails" },
    { id: "plasma-blue", name: "FNT Plasma Blue", description: "Blue plasma streaks and electric B3AR movement" },
    { id: "void-purple", name: "FNT Void Purple", description: "Purple void energy with tactical speed lines" },
    { id: "toxic-green", name: "FNT Toxic Green", description: "Green toxic lightning and B3AR runner sparks" },
    { id: "ember-orange", name: "FNT Ember Orange", description: "Orange heat trails and burning tactical motion" },
    { id: "frost-cyan", name: "FNT Frost Cyan", description: "Cyan frost particles with a cold-running B3AR" },
    { id: "royal-gold", name: "FNT Royal Gold", description: "Gold lightning and premium tactical motion" },
    { id: "winter-white", name: "FNT Winter White", description: "White snow, steel highlights and running B3AR" },
    { id: "neon-pink", name: "FNT Neon Pink", description: "Pink neon energy with black/red tactical armor" },
    { id: "stealth-crimson", name: "FNT Stealth Crimson", description: "Dark stealth runner with deep crimson lightning" }
] as const;
export type BrandBannerId = typeof BRAND_BANNERS[number]["id"];

export const BRAND_EMOJIS = [
    { id: "b3ar", name: "Animated B3AR", preview: "B3AR", glyph: null },
    { id: "red-bear", name: "Red Bear", preview: "🐻", glyph: "🐻" },
    { id: "snow", name: "Winter Snow", preview: "❄️", glyph: "❄️" },
    { id: "shield", name: "Tactical Shield", preview: "🛡️", glyph: "🛡️" },
    { id: "crosshair", name: "Redline Target", preview: "🎯", glyph: "🎯" },
    { id: "skull", name: "Black Ops Skull", preview: "☠️", glyph: "☠️" },
    { id: "fire", name: "Command Fire", preview: "🔥", glyph: "🔥" },
    { id: "santa", name: "Santa Command", preview: "🎅", glyph: "🎅" },
    { id: "christmas", name: "Winter Tree", preview: "🎄", glyph: "🎄" },
    { id: "ice", name: "Black Ice", preview: "🧊", glyph: "🧊" },
    { id: "wolf", name: "Night Wolf", preview: "🐺", glyph: "🐺" },
    { id: "blood", name: "Crimson Drop", preview: "🩸", glyph: "🩸" },
    { id: "warning", name: "Signal Warning", preview: "⚠️", glyph: "⚠️" },
    { id: "gear", name: "Steel Gear", preview: "⚙️", glyph: "⚙️" },
    { id: "compass", name: "Tactical Compass", preview: "🧭", glyph: "🧭" },
    { id: "none", name: "No command emoji", preview: "Text only", glyph: null }
] as const;
export type BrandEmojiId = typeof BRAND_EMOJIS[number]["id"];

export const BRAND_COLOR_PRESETS = [
    { id: "titan-red", name: "Titan Red", primaryColor: "#DC2626", secondaryColor: "#070707", accentColor: "#7F1D1D" },
    { id: "blood-moon", name: "Blood Moon", primaryColor: "#B91C1C", secondaryColor: "#050505", accentColor: "#450A0A" },
    { id: "crimson-command", name: "Crimson Command", primaryColor: "#EF233C", secondaryColor: "#090909", accentColor: "#7A0B18" },
    { id: "black-ice-red", name: "Black Ice Red", primaryColor: "#FF304C", secondaryColor: "#050505", accentColor: "#5D0B18" },
    { id: "red-alert", name: "Red Alert", primaryColor: "#FF1F2D", secondaryColor: "#050505", accentColor: "#5A050D" },
    { id: "inferno-ops", name: "Inferno Ops", primaryColor: "#F43F3E", secondaryColor: "#0A0808", accentColor: "#991B1B" },
    { id: "ruby-ops", name: "Ruby Ops", primaryColor: "#BE123C", secondaryColor: "#080707", accentColor: "#4C0519" },
    { id: "dark-rose", name: "Dark Rose", primaryColor: "#E11D48", secondaryColor: "#070707", accentColor: "#881337" },
    { id: "scarlet-steel", name: "Scarlet Steel", primaryColor: "#EF4444", secondaryColor: "#111111", accentColor: "#7F1D1D" },
    { id: "iron-crimson", name: "Iron Crimson", primaryColor: "#DC2626", secondaryColor: "#181818", accentColor: "#6B1D1D" },
    { id: "bloodline", name: "Bloodline", primaryColor: "#991B1B", secondaryColor: "#050505", accentColor: "#450A0A" },
    { id: "winter-command", name: "Winter Command", primaryColor: "#F87171", secondaryColor: "#0D0D0D", accentColor: "#7F1D1D" },
    { id: "carbon-red", name: "Carbon Red", primaryColor: "#C1121F", secondaryColor: "#101010", accentColor: "#780000" },
    { id: "scarlet-noir", name: "Scarlet Noir", primaryColor: "#FF2D3F", secondaryColor: "#050505", accentColor: "#8A0B13" },
    { id: "matte-red", name: "Matte Red", primaryColor: "#C0262D", secondaryColor: "#141414", accentColor: "#5C0D12" },
    { id: "signal-red", name: "Signal Red", primaryColor: "#FF0000", secondaryColor: "#000000", accentColor: "#650000" },
    { id: "plasma-blue", name: "Plasma Blue", primaryColor: "#38BDF8", secondaryColor: "#050B14", accentColor: "#0369A1" },
    { id: "void-purple", name: "Void Purple", primaryColor: "#A855F7", secondaryColor: "#0B0714", accentColor: "#6B21A8" },
    { id: "toxic-green", name: "Toxic Green", primaryColor: "#22C55E", secondaryColor: "#051009", accentColor: "#166534" },
    { id: "ember-orange", name: "Ember Orange", primaryColor: "#F97316", secondaryColor: "#130805", accentColor: "#9A3412" },
    { id: "frost-cyan", name: "Frost Cyan", primaryColor: "#22D3EE", secondaryColor: "#041116", accentColor: "#0E7490" },
    { id: "royal-gold", name: "Royal Gold", primaryColor: "#FACC15", secondaryColor: "#111006", accentColor: "#A16207" },
    { id: "winter-white", name: "Winter White", primaryColor: "#F4F4F5", secondaryColor: "#090A0A", accentColor: "#71717A" },
    { id: "neon-pink", name: "Neon Pink", primaryColor: "#EC4899", secondaryColor: "#120610", accentColor: "#9D174D" },
    { id: "stealth-crimson", name: "Stealth Crimson", primaryColor: "#B91C1C", secondaryColor: "#030303", accentColor: "#450A0A" }
] as const;
export type BrandColorPresetId = typeof BRAND_COLOR_PRESETS[number]["id"];

export type BrandDraft = {
    logo: BrandLogoId;
    banner: BrandBannerId;
    emoji: BrandEmojiId;
    primaryColor: string;
    secondaryColor: string;
    accentColor: string;
};

export type BrandHistoryEntry = {
    at: number;
    actorId: string;
    reason: string;
    before: BrandDraft;
    after: BrandDraft;
};

export type BrandSettings = BrandDraft & {
    version: 1;
    updatedAt: number;
    updatedBy: string | null;
    history: BrandHistoryEntry[];
};

export const DEFAULT_BRAND_DRAFT: BrandDraft = {
    logo: "tactical-santa",
    banner: "lightning-run",
    emoji: "b3ar",
    primaryColor: "#DC2626",
    secondaryColor: "#070707",
    accentColor: "#7F1D1D"
};

const HEX_COLOR = /^#[0-9a-f]{6}$/i;
const LOGO_IDS = new Set<string>(BRAND_LOGOS.map(item => item.id));
const BANNER_IDS = new Set<string>(BRAND_BANNERS.map(item => item.id));
const EMOJI_IDS = new Set<string>(BRAND_EMOJIS.map(item => item.id));

function normalizeColor(value: unknown, fallback: string): string {
    return typeof value === "string" && HEX_COLOR.test(value) ? value.toUpperCase() : fallback;
}

export function normalizeBrandDraft(value: unknown, fallback: BrandDraft = DEFAULT_BRAND_DRAFT): BrandDraft {
    const source = value && typeof value === "object" ? value as Partial<BrandDraft> : {};
    return {
        logo: typeof source.logo === "string" && LOGO_IDS.has(source.logo) ? source.logo as BrandLogoId : fallback.logo,
        banner: typeof source.banner === "string" && BANNER_IDS.has(source.banner) ? source.banner as BrandBannerId : fallback.banner,
        emoji: typeof source.emoji === "string" && EMOJI_IDS.has(source.emoji) ? source.emoji as BrandEmojiId : fallback.emoji,
        primaryColor: normalizeColor(source.primaryColor, fallback.primaryColor),
        secondaryColor: normalizeColor(source.secondaryColor, fallback.secondaryColor),
        accentColor: normalizeColor(source.accentColor, fallback.accentColor)
    };
}

export function toBrandDraft(settings: BrandDraft): BrandDraft {
    return normalizeBrandDraft(settings);
}

export function brandDraftFingerprint(settings: BrandDraft): string {
    const draft = normalizeBrandDraft(settings);
    return JSON.stringify(draft);
}

function normalizeHistoryEntry(value: unknown): BrandHistoryEntry | null {
    if (!value || typeof value !== "object") return null;
    const source = value as Partial<BrandHistoryEntry>;
    if (typeof source.at !== "number" || !Number.isFinite(source.at)
        || typeof source.actorId !== "string" || typeof source.reason !== "string"
        || !source.before || !source.after) return null;
    return {
        at: Math.max(0, Math.floor(source.at)),
        actorId: source.actorId.slice(0, 32),
        reason: source.reason.trim().slice(0, 300),
        before: normalizeBrandDraft(source.before),
        after: normalizeBrandDraft(source.after)
    };
}

export function defaultBrandSettings(): BrandSettings {
    return {
        version: 1,
        ...DEFAULT_BRAND_DRAFT,
        updatedAt: 0,
        updatedBy: null,
        history: []
    };
}

export function normalizeBrandSettings(value: unknown): BrandSettings {
    const source = value && typeof value === "object" ? value as Partial<BrandSettings> : {};
    const fallback = defaultBrandSettings();
    return {
        version: 1,
        ...normalizeBrandDraft(source, fallback),
        updatedAt: typeof source.updatedAt === "number" && Number.isFinite(source.updatedAt)
            ? Math.max(0, Math.floor(source.updatedAt)) : 0,
        updatedBy: typeof source.updatedBy === "string" ? source.updatedBy : null,
        history: Array.isArray(source.history)
            ? source.history.map(normalizeHistoryEntry).filter((item): item is BrandHistoryEntry => Boolean(item)).slice(-20)
            : []
    };
}

export class BrandSettingsStore {
    private settings: BrandSettings;

    constructor(private readonly filePath: string, private readonly persist = true) {
        let raw: unknown = null;
        try {
            if (fs.existsSync(this.filePath)) raw = fs.readJsonSync(this.filePath);
        } catch {
            try {
                if (fs.existsSync(`${this.filePath}.bak`)) raw = fs.readJsonSync(`${this.filePath}.bak`);
            } catch {
                raw = null;
            }
        }
        this.settings = normalizeBrandSettings(raw);
    }

    get(): Readonly<BrandSettings> {
        return this.settings;
    }

    update(actorId: string, draft: BrandDraft, reason: string, expectedFingerprint: string): boolean {
        if (expectedFingerprint !== brandDraftFingerprint(this.settings)) {
            throw new Error("The brand settings changed after preview. Reopen Brand Studio and review the new values.");
        }
        const cleanReason = reason.trim();
        if (!cleanReason || cleanReason.length > 300) throw new Error("A reason of 1-300 characters is required.");
        const before = toBrandDraft(this.settings);
        const after = normalizeBrandDraft(draft);
        const previous = this.settings;
        const next: BrandSettings = {
            version: 1,
            ...after,
            updatedAt: Date.now(),
            updatedBy: actorId,
            history: [
                ...previous.history,
                { at: Date.now(), actorId, reason: cleanReason, before, after }
            ].slice(-20)
        };
        if (!this.persist) {
            this.settings = next;
            return true;
        }
        try {
            fs.ensureDirSync(path.dirname(this.filePath));
            if (fs.existsSync(this.filePath)) fs.copyFileSync(this.filePath, `${this.filePath}.bak`);
            const temp = `${this.filePath}.${process.pid}.tmp`;
            fs.writeJsonSync(temp, next, { spaces: 2 });
            fs.moveSync(temp, this.filePath, { overwrite: true });
            this.settings = next;
            return true;
        } catch (error) {
            this.settings = previous;
            console.error("[brand] Brand settings save failed; the previous configuration remains active.", error);
            return false;
        }
    }
}
