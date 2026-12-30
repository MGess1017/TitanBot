"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.BrandSettingsStore = exports.BRAND_HOLIDAY_TIME_ZONE = exports.DEFAULT_BRAND_DRAFT = exports.BRAND_COLOR_PRESETS = exports.BRAND_EMOJIS = exports.BRAND_BANNERS = exports.BRAND_LOGOS = void 0;
exports.listBrandHolidays = listBrandHolidays;
exports.getActiveBrandHoliday = getActiveBrandHoliday;
exports.getUpcomingBrandHoliday = getUpcomingBrandHoliday;
exports.normalizeBrandDraft = normalizeBrandDraft;
exports.toBrandDraft = toBrandDraft;
exports.brandDraftFingerprint = brandDraftFingerprint;
exports.defaultBrandSettings = defaultBrandSettings;
exports.normalizeBrandSettings = normalizeBrandSettings;
const fs_extra_1 = __importDefault(require("fs-extra"));
const node_path_1 = __importDefault(require("node:path"));
exports.BRAND_LOGOS = [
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
    { id: "nightfall-santa", name: "Nightfall Santa", description: "Near-black profile with crisp red outline" },
    { id: "new-year-operator", name: "New Year Operator", description: "Gold, blue and white animated midnight fireworks" },
    { id: "crimson-cupid", name: "Crimson Cupid", description: "Animated rose hearts around the tactical B3AR" },
    { id: "lucky-warden", name: "Lucky Warden", description: "Floating green clovers and spring command glow" },
    { id: "spring-sentinel", name: "Spring Sentinel", description: "Soft violet and cyan animated spring petals" },
    { id: "service-guardian", name: "Service Guardian", description: "Red, white and blue stars for remembrance service" },
    { id: "liberty-vanguard", name: "Liberty Vanguard", description: "Animated patriotic fireworks around B3AR" },
    { id: "forge-operator", name: "Forge Operator", description: "Gold and ember sparks for Labor Day operations" },
    { id: "hallow-warden", name: "Hallow Warden", description: "Orange, violet and green animated night spirits" },
    { id: "honor-guard", name: "Honor Guard", description: "Gold and crimson animated service stars" },
    { id: "harvest-chief", name: "Harvest Chief", description: "Warm animated autumn leaves and harvest gold" }
];
exports.BRAND_BANNERS = [
    { id: "lightning-run", name: "FNT Lightning Run", description: "Animated B3AR PMC runner with FNT lightning and speed trails" },
    { id: "plasma-blue", name: "FNT Plasma Blue", description: "Blue plasma streaks and electric B3AR movement" },
    { id: "void-purple", name: "FNT Void Purple", description: "Purple void energy with tactical speed lines" },
    { id: "toxic-green", name: "FNT Toxic Green", description: "Green toxic lightning and B3AR runner sparks" },
    { id: "ember-orange", name: "FNT Ember Orange", description: "Orange heat trails and burning tactical motion" },
    { id: "frost-cyan", name: "FNT Frost Cyan", description: "Cyan frost particles with a cold-running B3AR" },
    { id: "royal-gold", name: "FNT Royal Gold", description: "Gold lightning and premium tactical motion" },
    { id: "winter-white", name: "FNT Winter White", description: "White snow, steel highlights and running B3AR" },
    { id: "neon-pink", name: "FNT Neon Pink", description: "Pink neon energy with black/red tactical armor" },
    { id: "stealth-crimson", name: "FNT Stealth Crimson", description: "Dark stealth runner with deep crimson lightning" },
    { id: "firework-finale", name: "FNT Firework Finale", description: "Layered midnight fireworks, gold command frame and animated New Year presentation" }
];
exports.BRAND_EMOJIS = [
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
    { id: "fireworks", name: "New Year Fireworks", preview: "🎆", glyph: "🎆" },
    { id: "heart", name: "Crimson Heart", preview: "❤️", glyph: "❤️" },
    { id: "clover", name: "Lucky Clover", preview: "🍀", glyph: "🍀" },
    { id: "egg", name: "Spring Egg", preview: "🥚", glyph: "🥚" },
    { id: "flag", name: "Freedom Flag", preview: "🇺🇸", glyph: "🇺🇸" },
    { id: "pumpkin", name: "Night Pumpkin", preview: "🎃", glyph: "🎃" },
    { id: "medal", name: "Service Medal", preview: "🎖️", glyph: "🎖️" },
    { id: "harvest", name: "Harvest Feast", preview: "🦃", glyph: "🦃" },
    { id: "none", name: "No command emoji", preview: "Text only", glyph: null }
];
exports.BRAND_COLOR_PRESETS = [
    { id: "titan-red", name: "Titan Red", primaryColor: "#DC2626", secondaryColor: "#070707", accentColor: "#7F1D1D" },
    { id: "blood-moon", name: "Blood Moon", primaryColor: "#B91C1C", secondaryColor: "#050505", accentColor: "#450A0A" },
    { id: "crimson-command", name: "Crimson Command", primaryColor: "#EF233C", secondaryColor: "#090909", accentColor: "#7A0B18" },
    { id: "black-ice-red", name: "Black Ice Red", primaryColor: "#FF304C", secondaryColor: "#050505", accentColor: "#5D0B18" },
    { id: "inferno-ops", name: "Inferno Ops", primaryColor: "#F43F3E", secondaryColor: "#0A0808", accentColor: "#991B1B" },
    { id: "ruby-ops", name: "Ruby Ops", primaryColor: "#BE123C", secondaryColor: "#080707", accentColor: "#4C0519" },
    { id: "winter-command", name: "Winter Command", primaryColor: "#F87171", secondaryColor: "#0D0D0D", accentColor: "#7F1D1D" },
    { id: "carbon-red", name: "Carbon Red", primaryColor: "#C1121F", secondaryColor: "#101010", accentColor: "#780000" },
    { id: "signal-red", name: "Signal Red", primaryColor: "#FF0000", secondaryColor: "#000000", accentColor: "#650000" },
    { id: "plasma-blue", name: "Plasma Blue", primaryColor: "#38BDF8", secondaryColor: "#050B14", accentColor: "#0369A1" },
    { id: "void-purple", name: "Void Purple", primaryColor: "#A855F7", secondaryColor: "#0B0714", accentColor: "#6B21A8" },
    { id: "toxic-green", name: "Toxic Green", primaryColor: "#22C55E", secondaryColor: "#051009", accentColor: "#166534" },
    { id: "ember-orange", name: "Ember Orange", primaryColor: "#F97316", secondaryColor: "#130805", accentColor: "#9A3412" },
    { id: "frost-cyan", name: "Frost Cyan", primaryColor: "#22D3EE", secondaryColor: "#041116", accentColor: "#0E7490" },
    { id: "royal-gold", name: "Royal Gold", primaryColor: "#FACC15", secondaryColor: "#111006", accentColor: "#A16207" },
    { id: "winter-white", name: "Winter White", primaryColor: "#F4F4F5", secondaryColor: "#090A0A", accentColor: "#71717A" },
    { id: "neon-pink", name: "Neon Pink", primaryColor: "#EC4899", secondaryColor: "#120610", accentColor: "#9D174D" },
    { id: "stealth-crimson", name: "Stealth Crimson", primaryColor: "#B91C1C", secondaryColor: "#030303", accentColor: "#450A0A" },
    { id: "midnight-spectrum", name: "Midnight Spectrum", primaryColor: "#FACC15", secondaryColor: "#08051A", accentColor: "#38BDF8" },
    { id: "rose-nebula", name: "Rose Nebula", primaryColor: "#FB7185", secondaryColor: "#16060F", accentColor: "#C026D3" },
    { id: "emerald-luck", name: "Emerald Luck", primaryColor: "#22C55E", secondaryColor: "#041109", accentColor: "#A3E635" },
    { id: "spring-aurora", name: "Spring Aurora", primaryColor: "#A855F7", secondaryColor: "#07141B", accentColor: "#67E8F9" },
    { id: "liberty-spectrum", name: "Liberty Spectrum", primaryColor: "#EF4444", secondaryColor: "#050A14", accentColor: "#38BDF8" },
    { id: "haunted-neon", name: "Haunted Neon", primaryColor: "#F97316", secondaryColor: "#0A0610", accentColor: "#A855F7" },
    { id: "harvest-aurora", name: "Harvest Aurora", primaryColor: "#F59E0B", secondaryColor: "#160B05", accentColor: "#A3E635" }
];
exports.DEFAULT_BRAND_DRAFT = {
    logo: "tactical-santa",
    banner: "lightning-run",
    emoji: "b3ar",
    primaryColor: "#DC2626",
    secondaryColor: "#070707",
    accentColor: "#7F1D1D"
};
exports.BRAND_HOLIDAY_TIME_ZONE = "America/New_York";
const HOLIDAY_DRAFTS = {
    "new-year": { name: "New Year Fireworks", description: "Royal gold, electric light and midnight celebration styling.", draft: {
            logo: "new-year-operator", banner: "firework-finale", emoji: "fireworks",
            primaryColor: "#FACC15", secondaryColor: "#090713", accentColor: "#0EA5E9"
        } },
    valentines: { name: "Valentine's Command", description: "Neon rose, crimson glow and celebration accents.", draft: {
            logo: "crimson-cupid", banner: "neon-pink", emoji: "heart",
            primaryColor: "#EC4899", secondaryColor: "#16060F", accentColor: "#9D174D"
        } },
    "st-patricks": { name: "Lucky Ops", description: "Tactical green and clover-circuit presentation.", draft: {
            logo: "lucky-warden", banner: "toxic-green", emoji: "clover",
            primaryColor: "#22C55E", secondaryColor: "#041008", accentColor: "#166534"
        } },
    easter: { name: "Spring Signal", description: "Soft violet, frost white and spring command accents.", draft: {
            logo: "spring-sentinel", banner: "frost-cyan", emoji: "egg",
            primaryColor: "#A855F7", secondaryColor: "#0A0712", accentColor: "#67E8F9"
        } },
    "memorial-day": { name: "Memorial Honor", description: "Respectful service colors with a restrained tactical finish.", draft: {
            logo: "service-guardian", banner: "stealth-crimson", emoji: "medal",
            primaryColor: "#DC2626", secondaryColor: "#050505", accentColor: "#1D4ED8"
        } },
    "independence-day": { name: "Freedom Protocol", description: "Red, white and blue fireworks presentation.", draft: {
            logo: "liberty-vanguard", banner: "firework-finale", emoji: "flag",
            primaryColor: "#EF4444", secondaryColor: "#050A14", accentColor: "#38BDF8"
        } },
    "labor-day": { name: "Labor Day Ops", description: "Steel, crimson and gold operational styling.", draft: {
            logo: "forge-operator", banner: "royal-gold", emoji: "gear",
            primaryColor: "#F59E0B", secondaryColor: "#0B0B0B", accentColor: "#991B1B"
        } },
    halloween: { name: "Nightfall Ops", description: "Void-purple shadows, ember orange and night-watch details.", draft: {
            logo: "hallow-warden", banner: "void-purple", emoji: "pumpkin",
            primaryColor: "#F97316", secondaryColor: "#0B0714", accentColor: "#7E22CE"
        } },
    "veterans-day": { name: "Veterans Honor", description: "Gold service details with a disciplined crimson command frame.", draft: {
            logo: "honor-guard", banner: "royal-gold", emoji: "medal",
            primaryColor: "#FACC15", secondaryColor: "#090909", accentColor: "#991B1B"
        } },
    thanksgiving: { name: "Harvest Operations", description: "Warm ember, harvest gold and autumn command colors.", draft: {
            logo: "harvest-chief", banner: "ember-orange", emoji: "harvest",
            primaryColor: "#F97316", secondaryColor: "#130805", accentColor: "#A16207"
        } },
    christmas: { name: "Tactical Christmas", description: "Winter white, signal red and approved Santa command styling.", draft: {
            logo: "tactical-santa", banner: "winter-white", emoji: "christmas",
            primaryColor: "#F87171", secondaryColor: "#071011", accentColor: "#166534"
        } }
};
function calendarParts(timestamp, timeZone) {
    const parts = new Intl.DateTimeFormat("en-US", {
        timeZone, year: "numeric", month: "numeric", day: "numeric"
    }).formatToParts(timestamp);
    const value = (type) => Number(parts.find(part => part.type === type)?.value);
    return { year: value("year"), month: value("month"), day: value("day") };
}
function calendarTimestamp(year, month, day, endOfDay = false) {
    return Date.UTC(year, month - 1, day, endOfDay ? 23 : 0, endOfDay ? 59 : 0, endOfDay ? 59 : 0, endOfDay ? 999 : 0);
}
function easterDate(year) {
    const a = year % 19;
    const b = Math.floor(year / 100);
    const c = year % 100;
    const d = Math.floor(b / 4);
    const e = b % 4;
    const f = Math.floor((b + 8) / 25);
    const g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30;
    const i = Math.floor(c / 4);
    const k = c % 4;
    const l = (32 + 2 * e + 2 * i - h - k) % 7;
    const m = Math.floor((a + 11 * h + 22 * l) / 451);
    const month = Math.floor((h + l - 7 * m + 114) / 31);
    const day = ((h + l - 7 * m + 114) % 31) + 1;
    return { year, month, day };
}
function lastWeekdayOfMonth(year, month, weekday) {
    const last = new Date(Date.UTC(year, month, 0));
    const day = last.getUTCDate() - ((last.getUTCDay() - weekday + 7) % 7);
    return { year, month, day };
}
function nthWeekdayOfMonth(year, month, weekday, occurrence) {
    const first = new Date(Date.UTC(year, month - 1, 1));
    const day = 1 + ((weekday - first.getUTCDay() + 7) % 7) + ((occurrence - 1) * 7);
    return { year, month, day };
}
function shifted(date, days) {
    const value = new Date(calendarTimestamp(date.year, date.month, date.day) + days * 86400000);
    return { year: value.getUTCFullYear(), month: value.getUTCMonth() + 1, day: value.getUTCDate() };
}
function holiday(id, start, end) {
    return {
        id,
        ...HOLIDAY_DRAFTS[id],
        startsAt: calendarTimestamp(start.year, start.month, start.day),
        endsAt: calendarTimestamp(end.year, end.month, end.day, true)
    };
}
function listBrandHolidays(now = Date.now(), timeZone = exports.BRAND_HOLIDAY_TIME_ZONE) {
    const currentYear = calendarParts(now, timeZone).year;
    const years = [currentYear - 1, currentYear, currentYear + 1];
    return years.flatMap(year => {
        const easter = easterDate(year);
        const memorial = lastWeekdayOfMonth(year, 5, 1);
        const labor = nthWeekdayOfMonth(year, 9, 1, 1);
        const thanksgiving = nthWeekdayOfMonth(year, 11, 4, 4);
        return [
            holiday("new-year", shifted({ year, month: 1, day: 1 }, -6), shifted({ year, month: 1, day: 1 }, 4)),
            holiday("valentines", { year, month: 2, day: 10 }, { year, month: 2, day: 16 }),
            holiday("st-patricks", { year, month: 3, day: 12 }, { year, month: 3, day: 19 }),
            holiday("easter", shifted(easter, -4), shifted(easter, 2)),
            holiday("memorial-day", shifted(memorial, -4), memorial),
            holiday("independence-day", { year, month: 7, day: 1 }, { year, month: 7, day: 7 }),
            holiday("labor-day", shifted(labor, -3), labor),
            holiday("halloween", { year, month: 10, day: 20 }, { year, month: 11, day: 1 }),
            holiday("veterans-day", { year, month: 11, day: 9 }, { year, month: 11, day: 12 }),
            holiday("thanksgiving", shifted(thanksgiving, -3), shifted(thanksgiving, 3)),
            holiday("christmas", { year, month: 12, day: 1 }, { year, month: 12, day: 25 })
        ];
    }).sort((a, b) => a.startsAt - b.startsAt);
}
function getActiveBrandHoliday(now = Date.now(), timeZone = exports.BRAND_HOLIDAY_TIME_ZONE) {
    return listBrandHolidays(now, timeZone).find(item => now >= item.startsAt && now <= item.endsAt) || null;
}
function getUpcomingBrandHoliday(now = Date.now(), timeZone = exports.BRAND_HOLIDAY_TIME_ZONE) {
    return listBrandHolidays(now, timeZone).find(item => item.startsAt > now) || null;
}
const HEX_COLOR = /^#[0-9a-f]{6}$/i;
const LOGO_IDS = new Set(exports.BRAND_LOGOS.map(item => item.id));
const BANNER_IDS = new Set(exports.BRAND_BANNERS.map(item => item.id));
const EMOJI_IDS = new Set(exports.BRAND_EMOJIS.map(item => item.id));
function normalizeColor(value, fallback) {
    return typeof value === "string" && HEX_COLOR.test(value) ? value.toUpperCase() : fallback;
}
function normalizeBrandDraft(value, fallback = exports.DEFAULT_BRAND_DRAFT) {
    const source = value && typeof value === "object" ? value : {};
    return {
        logo: typeof source.logo === "string" && LOGO_IDS.has(source.logo) ? source.logo : fallback.logo,
        banner: typeof source.banner === "string" && BANNER_IDS.has(source.banner) ? source.banner : fallback.banner,
        emoji: typeof source.emoji === "string" && EMOJI_IDS.has(source.emoji) ? source.emoji : fallback.emoji,
        primaryColor: normalizeColor(source.primaryColor, fallback.primaryColor),
        secondaryColor: normalizeColor(source.secondaryColor, fallback.secondaryColor),
        accentColor: normalizeColor(source.accentColor, fallback.accentColor)
    };
}
function toBrandDraft(settings) {
    return normalizeBrandDraft(settings);
}
function brandDraftFingerprint(settings) {
    const draft = normalizeBrandDraft(settings);
    return JSON.stringify(draft);
}
function normalizeHistoryEntry(value) {
    if (!value || typeof value !== "object")
        return null;
    const source = value;
    if (typeof source.at !== "number" || !Number.isFinite(source.at)
        || typeof source.actorId !== "string" || typeof source.reason !== "string"
        || !source.before || !source.after)
        return null;
    return {
        at: Math.max(0, Math.floor(source.at)),
        actorId: source.actorId.slice(0, 32),
        reason: source.reason.trim().slice(0, 300),
        before: normalizeBrandDraft(source.before),
        after: normalizeBrandDraft(source.after)
    };
}
function defaultBrandSettings() {
    return {
        version: 2,
        automationMode: "automatic",
        ...exports.DEFAULT_BRAND_DRAFT,
        updatedAt: 0,
        updatedBy: null,
        history: []
    };
}
function normalizeBrandSettings(value) {
    const source = value && typeof value === "object" ? value : {};
    const fallback = defaultBrandSettings();
    return {
        version: 2,
        automationMode: source.automationMode === "manual" ? "manual" : "automatic",
        ...normalizeBrandDraft(source, fallback),
        updatedAt: typeof source.updatedAt === "number" && Number.isFinite(source.updatedAt)
            ? Math.max(0, Math.floor(source.updatedAt)) : 0,
        updatedBy: typeof source.updatedBy === "string" ? source.updatedBy : null,
        history: Array.isArray(source.history)
            ? source.history.map(normalizeHistoryEntry).filter((item) => Boolean(item)).slice(-20)
            : []
    };
}
class BrandSettingsStore {
    constructor(filePath, persist = true) {
        this.filePath = filePath;
        this.persist = persist;
        let raw = null;
        try {
            if (fs_extra_1.default.existsSync(this.filePath))
                raw = fs_extra_1.default.readJsonSync(this.filePath);
        }
        catch {
            try {
                if (fs_extra_1.default.existsSync(`${this.filePath}.bak`))
                    raw = fs_extra_1.default.readJsonSync(`${this.filePath}.bak`);
            }
            catch {
                raw = null;
            }
        }
        this.settings = normalizeBrandSettings(raw);
    }
    get() {
        return this.settings;
    }
    getActiveDraft(now = Date.now()) {
        if (this.settings.automationMode === "manual")
            return toBrandDraft(this.settings);
        return normalizeBrandDraft(getActiveBrandHoliday(now)?.draft || this.settings);
    }
    update(actorId, draft, reason, expectedFingerprint, automationMode) {
        if (expectedFingerprint !== brandDraftFingerprint(this.settings)) {
            throw new Error("The brand settings changed after preview. Reopen Brand Studio and review the new values.");
        }
        const cleanReason = reason.trim();
        if (!cleanReason || cleanReason.length > 300)
            throw new Error("A reason of 1-300 characters is required.");
        const before = toBrandDraft(this.settings);
        const after = normalizeBrandDraft(draft);
        const previous = this.settings;
        const next = {
            version: 2,
            automationMode: automationMode || previous.automationMode,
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
            fs_extra_1.default.ensureDirSync(node_path_1.default.dirname(this.filePath));
            if (fs_extra_1.default.existsSync(this.filePath))
                fs_extra_1.default.copyFileSync(this.filePath, `${this.filePath}.bak`);
            const temp = `${this.filePath}.${process.pid}.tmp`;
            fs_extra_1.default.writeJsonSync(temp, next, { spaces: 2 });
            fs_extra_1.default.moveSync(temp, this.filePath, { overwrite: true });
            this.settings = next;
            return true;
        }
        catch (error) {
            this.settings = previous;
            console.error("[brand] Brand settings save failed; the previous configuration remains active.", error);
            return false;
        }
    }
    updateAutomationMode(actorId, automationMode, reason, expectedMode) {
        if (expectedMode !== this.settings.automationMode) {
            throw new Error("The holiday automation mode changed after preview. Reopen Brand Studio and review it.");
        }
        const cleanReason = reason.trim();
        if (!cleanReason || cleanReason.length > 300)
            throw new Error("A reason of 1-300 characters is required.");
        if (!["automatic", "manual"].includes(automationMode))
            throw new Error("Choose automatic or manual brand mode.");
        const draft = toBrandDraft(this.settings);
        const previous = this.settings;
        const next = {
            ...previous,
            version: 2,
            automationMode,
            updatedAt: Date.now(),
            updatedBy: actorId,
            history: [
                ...previous.history,
                { at: Date.now(), actorId, reason: cleanReason, before: draft, after: draft }
            ].slice(-20)
        };
        if (!this.persist) {
            this.settings = next;
            return true;
        }
        try {
            fs_extra_1.default.ensureDirSync(node_path_1.default.dirname(this.filePath));
            if (fs_extra_1.default.existsSync(this.filePath))
                fs_extra_1.default.copyFileSync(this.filePath, `${this.filePath}.bak`);
            const temp = `${this.filePath}.${process.pid}.tmp`;
            fs_extra_1.default.writeJsonSync(temp, next, { spaces: 2 });
            fs_extra_1.default.moveSync(temp, this.filePath, { overwrite: true });
            this.settings = next;
            return true;
        }
        catch (error) {
            this.settings = previous;
            console.error("[brand] Brand automation save failed; the previous configuration remains active.", error);
            return false;
        }
    }
}
exports.BrandSettingsStore = BrandSettingsStore;
