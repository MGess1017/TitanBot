import { normalizeHubPreferences, type HubPreferences } from "./hubPreferences";

/** Cosmetic-only catalog: nothing here may affect XP, raids, casino odds, or other competitive systems. */
export type CosmeticKind =
    | "theme" | "background" | "border" | "badge" | "title" | "nameplate"
    | "emoji" | "effect" | "decoration" | "card";
export type CosmeticRarity = "common" | "uncommon" | "rare" | "epic" | "legendary" | "mythic";
export type CosmeticUnlockSource =
    | "starter" | "shop" | "achievement" | "event" | "seasonal" | "community"
    | "server" | "premium" | "staff" | "prestige" | "engagement" | "owner";

export type CosmeticItem = {
    id: string;
    kind: CosmeticKind;
    name: string;
    price: number;
    description: string;
    color?: number;
    gradient?: readonly [number, number];
    emoji?: string;
    text?: string;
    rarity?: CosmeticRarity;
    unlock?: CosmeticUnlockSource;
    cardStyle?: "classic" | "gaming" | "cyberpunk" | "fantasy" | "scifi" | "neon" | "minimalist" | "titan" | "seasonal" | "prestige";
    asset?: string;
    animated?: boolean;
    engagementXp?: number;
    tags?: string[];
};

export const DEFAULT_THEME_ID = "theme_fnt_purple";
export const DEFAULT_CARD_ID = "card_fnt_classic";
export const BOT_OWNER_BADGE_ID = "badge_fnt_architect_crown";
export const MAX_SHOWCASE_BADGES = 3;
export const MAX_LOADOUT_EMOJIS = 5;

export const COSMETICS: CosmeticItem[] = [
    { id: DEFAULT_THEME_ID, kind: "theme", name: "FNT Signature Purple", price: 0, color: 0x9b59b6, description: "The classic FNT purple. Free for every operator." },
    { id: "theme_fnt_midnight", kind: "theme", name: "FNT Midnight", price: 400, color: 0x2b1d52, description: "Deep night-ops violet." },
    { id: "theme_fnt_neon", kind: "theme", name: "FNT Neon Rift", price: 650, color: 0xc026d3, description: "Electric magenta FNT glow." },
    { id: "theme_fnt_arctic", kind: "theme", name: "FNT Arctic Ops", price: 650, color: 0x38bdf8, description: "Cold blue FNT frost." },
    { id: "theme_fnt_toxic", kind: "theme", name: "FNT Toxic Zone", price: 800, color: 0x22c55e, description: "Radiation-green FNT hazard." },
    { id: "theme_fnt_crimson", kind: "theme", name: "FNT Crimson Protocol", price: 900, color: 0xdc2626, description: "Blood-red FNT alert." },
    { id: "theme_fnt_gold", kind: "theme", name: "FNT Gold Reserve", price: 2500, color: 0xf5b82e, description: "Prestige gold FNT finish." },
    { id: BOT_OWNER_BADGE_ID, kind: "badge", name: "FNT Architect's Crown", price: 0, emoji: "👁️‍🗨️", color: 0xf5b82e, gradient: [0x000000, 0x7c3aed], rarity: "mythic", unlock: "owner", animated: true, tags: ["owner", "founder", "architect"], description: "The one-of-one crown of the TitanBot architect. Never purchasable, transferable, or earnable." },

    { id: "title_night_raider", kind: "title", name: "Night Raider", price: 150, text: "Night Raider", description: "For operators who live after dark." },
    { id: "title_extract_artist", kind: "title", name: "Extraction Artist", price: 250, text: "Extraction Artist", description: "Always finds the way out." },
    { id: "title_loot_goblin", kind: "title", name: "Loot Goblin", price: 300, text: "Loot Goblin", description: "If it's not bolted down..." },
    { id: "title_fnt_vanguard", kind: "title", name: "FNT Vanguard", price: 500, text: "FNT Vanguard", description: "First through the door." },
    { id: "title_boss_hunter", kind: "title", name: "Boss Hunter", price: 750, text: "Boss Hunter", description: "Collector of bad days for bosses." },
    { id: "title_purple_legend", kind: "title", name: "Purple Legend", price: 1200, text: "Purple Legend", description: "A name the FNT channel remembers." },

    { id: "badge_dogtag", kind: "badge", name: "Dog Tag", price: 100, emoji: "🪪", description: "Standard-issue collectible." },
    { id: "badge_ammo", kind: "badge", name: "Golden Round", price: 200, emoji: "🔸", description: "A single polished round." },
    { id: "badge_skull", kind: "badge", name: "Raid Skull", price: 350, emoji: "💀", description: "Survived what others didn't." },
    { id: "badge_radio", kind: "badge", name: "Squad Radio", price: 350, emoji: "📻", description: "Always on comms." },
    { id: "badge_flame", kind: "badge", name: "Ember Mark", price: 500, emoji: "🔥", description: "Burned into memory." },
    { id: "badge_crown", kind: "badge", name: "FNT Crown", price: 1500, emoji: "👑", description: "Royal purple distinction." },
    { id: "badge_gem", kind: "badge", name: "Astral Gem", price: 3000, emoji: "💎", description: "Rare purple-blue gemstone." },
    { id: "badge_eagle", kind: "badge", name: "Eclipse Eagle", price: 5000, emoji: "🦅", description: "The rarest collectible in the FNT vault." },

    { id: DEFAULT_CARD_ID, kind: "card", name: "FNT Classic Card", price: 0, cardStyle: "classic", rarity: "common", unlock: "starter", description: "The original clean TitanBot showcase card." },
    { id: "card_fnt_gaming", kind: "card", name: "FNT Gaming Card", price: 900, cardStyle: "gaming", rarity: "rare", description: "A competitive gaming layout." },
    { id: "card_fnt_cyberpunk", kind: "card", name: "FNT Cyberpunk Card", price: 1400, cardStyle: "cyberpunk", rarity: "epic", description: "Neon-grid identity for cyber operators." },
    { id: "card_fnt_fantasy", kind: "card", name: "FNT Fantasy Card", price: 1400, cardStyle: "fantasy", rarity: "epic", description: "A fantasy-inspired collectible frame." },
    { id: "card_fnt_scifi", kind: "card", name: "FNT Sci-Fi Card", price: 1600, cardStyle: "scifi", rarity: "epic", description: "A clean interstellar dossier." },
    { id: "card_fnt_neon", kind: "card", name: "FNT Neon Card", price: 1800, cardStyle: "neon", rarity: "legendary", description: "High-contrast neon profile frame." },
    { id: "card_fnt_minimal", kind: "card", name: "FNT Minimalist Card", price: 700, cardStyle: "minimalist", rarity: "uncommon", description: "Compact, organized, and distraction-free." },
    { id: "card_fnt_titan", kind: "card", name: "FNT Titan Card", price: 2400, cardStyle: "titan", rarity: "legendary", description: "Titan-forged flagship identity card." },
    { id: "card_fnt_winter", kind: "card", name: "FNT Winter Solstice Card", price: 0, cardStyle: "seasonal", rarity: "rare", unlock: "seasonal", description: "A seasonal winter event card." },
    { id: "card_fnt_prestige", kind: "card", name: "FNT Prestige Card", price: 0, cardStyle: "prestige", rarity: "mythic", unlock: "prestige", description: "Reserved for prestige milestones." },

    { id: "background_fnt_checkpoint", kind: "background", name: "FNT Checkpoint", price: 0, asset: "checkpoint", rarity: "common", unlock: "starter", description: "Tactical checkpoint artwork." },
    { id: "background_fnt_radio", kind: "background", name: "FNT Radio Room", price: 0, asset: "radio", rarity: "common", unlock: "starter", description: "The classic FNT radio-room backdrop." },
    { id: "background_fnt_cyber", kind: "background", name: "FNT Cyber Grid", price: 1200, cardStyle: "cyberpunk", rarity: "epic", description: "Cyber grid treatment for compatible cards." },
    { id: "background_fnt_stellar", kind: "background", name: "FNT Stellar Drift", price: 1800, cardStyle: "scifi", rarity: "legendary", description: "Deep-space identity backdrop." },
    { id: "border_fnt_basic", kind: "border", name: "FNT Clean Border", price: 0, rarity: "common", unlock: "starter", description: "Subtle default profile border." },
    { id: "border_fnt_neon", kind: "border", name: "FNT Neon Border", price: 900, color: 0x00e5ff, rarity: "rare", animated: true, description: "Bright animated-style neon edge." },
    { id: "border_fnt_gold", kind: "border", name: "FNT Gold Border", price: 3000, color: 0xf5b82e, rarity: "legendary", unlock: "prestige", description: "Prestige gold profile frame." },
    { id: "border_fnt_event", kind: "border", name: "FNT Event Comet", price: 0, color: 0x8b5cf6, rarity: "rare", unlock: "event", animated: true, description: "Community-event border." },

    { id: "effect_fnt_none", kind: "effect", name: "FNT No Effect", price: 0, rarity: "common", unlock: "starter", description: "A clean static profile." },
    { id: "effect_fnt_glow", kind: "effect", name: "FNT Soft Glow", price: 700, rarity: "rare", animated: true, description: "A subtle profile glow treatment." },
    { id: "effect_fnt_scanline", kind: "effect", name: "FNT Scanline", price: 1000, rarity: "epic", animated: true, description: "Cyber scanline styling." },
    { id: "nameplate_fnt_standard", kind: "nameplate", name: "FNT Standard Nameplate", price: 0, rarity: "common", unlock: "starter", description: "Standard identity nameplate." },
    { id: "nameplate_fnt_founder", kind: "nameplate", name: "FNT Founder Nameplate", price: 0, rarity: "mythic", unlock: "server", description: "Server-exclusive early identity plate." },
    { id: "decoration_fnt_chevrons", kind: "decoration", name: "FNT Chevrons", price: 500, rarity: "uncommon", description: "Tactical corner decorations." },
    { id: "decoration_fnt_stars", kind: "decoration", name: "FNT Starfield", price: 0, rarity: "rare", unlock: "seasonal", description: "Seasonal star decorations." },

    { id: "emoji_fnt_gg", kind: "emoji", name: "FNT GG", price: 200, emoji: "🎮", rarity: "common", tags: ["gaming", "reaction"], description: "A gaming-good-game reaction." },
    { id: "emoji_fnt_signal", kind: "emoji", name: "FNT Signal", price: 200, emoji: "📡", rarity: "common", tags: ["status", "titan"], description: "A branded signal reaction." },
    { id: "emoji_fnt_rift", kind: "emoji", name: "FNT Rift", price: 800, emoji: "🌀", rarity: "epic", tags: ["scifi", "rpg"], description: "A rare sci-fi reaction." },
    { id: "emoji_fnt_dragon", kind: "emoji", name: "FNT Dragon", price: 800, emoji: "🐉", rarity: "epic", tags: ["fantasy", "rpg"], description: "A fantasy collectible reaction." },
    { id: "emoji_fnt_memelord", kind: "emoji", name: "FNT Memelord", price: 500, emoji: "🤡", rarity: "rare", tags: ["meme", "community"], description: "Community meme collectible." },
    { id: "emoji_fnt_trophy", kind: "emoji", name: "FNT Trophy", price: 0, emoji: "🏆", rarity: "rare", unlock: "achievement", tags: ["achievement"], description: "Unlocked through profile achievements." },
    { id: "emoji_fnt_winter", kind: "emoji", name: "FNT Winter Star", price: 0, emoji: "❄️", rarity: "rare", unlock: "seasonal", tags: ["seasonal"], description: "Seasonal community reaction." },
    { id: "emoji_fnt_level", kind: "emoji", name: "FNT Level Up", price: 0, emoji: "⬆️", rarity: "uncommon", unlock: "achievement", tags: ["leveling", "status"], description: "Unlocked by progression milestones." },
    { id: "badge_support_recruit", kind: "badge", name: "Support Recruit", price: 0, emoji: "🛟", rarity: "common", unlock: "achievement", tags: ["support"], description: "Awarded for the first official ticket resolution." },
    { id: "title_support_helper", kind: "title", name: "Support Helper", text: "Support Helper", price: 0, rarity: "uncommon", unlock: "achievement", description: "Awarded for ten official resolutions." },
    { id: "border_support_gold", kind: "border", name: "Support Gold Frame", price: 0, color: 0xf1c40f, rarity: "legendary", unlock: "achievement", description: "Professional support progression frame." },
    { id: "card_support_titan", kind: "card", name: "Titan Support Card", price: 0, cardStyle: "titan", rarity: "legendary", unlock: "achievement", description: "Prestigious support identity card." },
    { id: "theme_support_mythic", kind: "theme", name: "Support Mythic Guardian", price: 0, color: 0xf59e0b, gradient: [0x312e81, 0xf59e0b], rarity: "mythic", unlock: "achievement", description: "Mythic support service theme." },
    { id: "badge_support_star", kind: "badge", name: "Five-Star Hero", price: 0, emoji: "🌟", rarity: "legendary", unlock: "achievement", tags: ["support"], description: "Awarded for exceptional review performance." },
    { id: "effect_support_lightning", kind: "effect", name: "Lightning Responder", price: 0, rarity: "epic", animated: true, unlock: "achievement", description: "Fast-response support effect." },
    { id: "badge_support_guardian", kind: "badge", name: "Community Guardian", price: 0, emoji: "🛡️", rarity: "legendary", unlock: "achievement", tags: ["support"], description: "Awarded for exceptional community approval." },
    { id: "border_support_titan", kind: "border", name: "Titan Guardian Frame", price: 0, color: 0x8b5cf6, rarity: "mythic", animated: true, unlock: "achievement", description: "Mythic support reputation frame." },

    { id: "theme_fnt_gradient_aurora", kind: "theme", name: "FNT Aurora Gradient", price: 1800, color: 0x9b59b6, gradient: [0x7c3aed, 0x22d3ee], rarity: "legendary", description: "Purple-to-cyan gradient identity." },
    { id: "theme_fnt_gradient_sunset", kind: "theme", name: "FNT Sunset Gradient", price: 1800, color: 0xf97316, gradient: [0xdc2626, 0xf59e0b], rarity: "legendary", description: "Crimson-to-amber gradient identity." },
    { id: "theme_fnt_animated_rift", kind: "theme", name: "FNT Animated Rift", price: 3000, color: 0xc026d3, gradient: [0x312e81, 0xdb2777], rarity: "mythic", animated: true, description: "Animated-style rift theme metadata for future renderers." },

    { id: "title_engagement_signal_initiate", kind: "title", name: "Signal Initiate", price: 0, text: "Signal Initiate", rarity: "epic", unlock: "engagement", engagementXp: 5_000, description: "Earn 5K server XP through chat and voice." },
    { id: "badge_engagement_comms_spark", kind: "badge", name: "Comms Spark", price: 0, emoji: "⚡", rarity: "epic", unlock: "engagement", engagementXp: 5_000, tags: ["engagement"], description: "A live-frequency mark for 5K chat and voice XP." },
    { id: "emoji_engagement_signal", kind: "emoji", name: "Pure Signal", price: 0, emoji: "📶", rarity: "epic", unlock: "engagement", engagementXp: 5_000, tags: ["engagement"], description: "A top-tier signal reaction earned through activity." },

    { id: "theme_engagement_ion_aurora", kind: "theme", name: "FNT Ion Aurora", price: 0, color: 0x8b5cf6, gradient: [0x22d3ee, 0xc026d3], rarity: "legendary", unlock: "engagement", engagementXp: 25_000, description: "Iridescent ion color earned at 25K engagement XP." },
    { id: "border_engagement_prismatic", kind: "border", name: "Prismatic Edge", price: 0, color: 0x22d3ee, rarity: "legendary", unlock: "engagement", engagementXp: 25_000, animated: true, description: "A shifting multi-color edge for sustained activity." },
    { id: "effect_engagement_chromatic", kind: "effect", name: "Chromatic Pulse", price: 0, rarity: "legendary", unlock: "engagement", engagementXp: 25_000, animated: true, description: "A pulsing chromatic profile aura." },

    { id: "card_engagement_holo_operator", kind: "card", name: "Holographic Operator", price: 0, cardStyle: "titan", rarity: "legendary", unlock: "engagement", engagementXp: 50_000, animated: true, description: "Premium holographic card unlocked at 50K engagement XP." },
    { id: "nameplate_engagement_frequency", kind: "nameplate", name: "Elite Frequency", price: 0, rarity: "legendary", unlock: "engagement", engagementXp: 50_000, animated: true, description: "A prestige nameplate for always-on operators." },
    { id: "decoration_engagement_signal_wings", kind: "decoration", name: "Signal Wings", price: 0, emoji: "〰️", rarity: "legendary", unlock: "engagement", engagementXp: 50_000, animated: true, description: "Twin signal-wave corner ornaments." },

    { id: "title_engagement_comms_elite", kind: "title", name: "Comms Elite", price: 0, text: "Comms Elite", rarity: "legendary", unlock: "engagement", engagementXp: 100_000, description: "A 100K chat and voice XP distinction." },
    { id: "badge_engagement_broadcast", kind: "badge", name: "Master Broadcaster", price: 0, emoji: "📡", rarity: "legendary", unlock: "engagement", engagementXp: 100_000, tags: ["engagement"], description: "Marks a player heard throughout the server." },
    { id: "emoji_engagement_crown", kind: "emoji", name: "Signal Crown", price: 0, emoji: "👑", rarity: "legendary", unlock: "engagement", engagementXp: 100_000, tags: ["engagement"], description: "Royal comms identity at 100K engagement XP." },

    { id: "background_engagement_nightglass", kind: "background", name: "Nightglass Spectrum", price: 0, asset: "radio", cardStyle: "cyberpunk", rarity: "legendary", unlock: "engagement", engagementXp: 250_000, animated: true, description: "A spectral overlay for the radio-room backdrop." },
    { id: "effect_engagement_arc_light", kind: "effect", name: "Arc-Light Halo", price: 0, rarity: "legendary", unlock: "engagement", engagementXp: 250_000, animated: true, description: "An electric halo surrounding the identity card." },
    { id: "border_engagement_royal_foil", kind: "border", name: "Royal Foil", price: 0, color: 0xfacc15, rarity: "legendary", unlock: "engagement", engagementXp: 250_000, animated: true, description: "Reflective royal-gold profile foil." },

    { id: "card_engagement_prism_veteran", kind: "card", name: "Prism Veteran Card", price: 0, cardStyle: "neon", rarity: "mythic", unlock: "engagement", engagementXp: 500_000, animated: true, description: "Mythic full-spectrum foil at 500K engagement XP." },
    { id: "theme_engagement_violet_star", kind: "theme", name: "FNT Violet Starfall", price: 0, color: 0xa855f7, gradient: [0x1e1b4b, 0xdb2777], rarity: "mythic", unlock: "engagement", engagementXp: 500_000, animated: true, description: "A deep-space violet prestige gradient." },
    { id: "nameplate_engagement_sovereign", kind: "nameplate", name: "Voice Sovereign", price: 0, rarity: "mythic", unlock: "engagement", engagementXp: 500_000, animated: true, description: "A sovereign identity plate at half a million engagement XP." },

    { id: "title_engagement_voice_of_fnt", kind: "title", name: "Voice of FNT", price: 0, text: "Voice of FNT", rarity: "mythic", unlock: "engagement", engagementXp: 1_000_000, description: "One million chat and voice XP. The server knows the name." },
    { id: "badge_engagement_million_frequency", kind: "badge", name: "Million Frequency", price: 0, emoji: "💠", rarity: "mythic", unlock: "engagement", engagementXp: 1_000_000, tags: ["engagement"], description: "A million-strength FNT signal badge." },
    { id: "decoration_engagement_orbitals", kind: "decoration", name: "Mythic Orbitals", price: 0, emoji: "🪐", rarity: "mythic", unlock: "engagement", engagementXp: 1_000_000, animated: true, description: "Orbiting insignia reserved for million-XP operators." },

    { id: "card_engagement_cosmic_signature", kind: "card", name: "Cosmic Signature Card", price: 0, cardStyle: "scifi", rarity: "mythic", unlock: "engagement", engagementXp: 2_000_000, animated: true, description: "A cosmic foil signature at 2M engagement XP." },
    { id: "effect_engagement_nebula", kind: "effect", name: "Living Nebula", price: 0, rarity: "mythic", unlock: "engagement", engagementXp: 2_000_000, animated: true, description: "A living purple-cyan nebula treatment." },
    { id: "border_engagement_black_ice", kind: "border", name: "Black-Ice Hologram", price: 0, color: 0xe0f2fe, rarity: "mythic", unlock: "engagement", engagementXp: 2_000_000, animated: true, description: "Obsidian and ice holographic framing." },

    { id: "theme_engagement_solar_apex", kind: "theme", name: "FNT Solar Apex", price: 0, color: 0xf97316, gradient: [0x7c2d12, 0xfde047], rarity: "mythic", unlock: "engagement", engagementXp: 5_000_000, animated: true, description: "Solar-plasma identity for 5M engagement XP." },
    { id: "nameplate_engagement_eternal", kind: "nameplate", name: "Eternal Operator", price: 0, rarity: "mythic", unlock: "engagement", engagementXp: 5_000_000, animated: true, description: "The ultimate long-service operator plate." },
    { id: "emoji_engagement_apex", kind: "emoji", name: "Apex Signal", price: 0, emoji: "☄️", rarity: "mythic", unlock: "engagement", engagementXp: 5_000_000, tags: ["engagement"], description: "A falling-star reaction for five million engagement XP." },

    { id: "card_engagement_astral_monarch", kind: "card", name: "Astral Monarch Card", price: 0, cardStyle: "prestige", rarity: "mythic", unlock: "engagement", engagementXp: 10_000_000, animated: true, description: "An astral monarch full-art collectible." },
    { id: "border_engagement_event_horizon", kind: "border", name: "Event Horizon", price: 0, color: 0x7c3aed, rarity: "mythic", unlock: "engagement", engagementXp: 10_000_000, animated: true, description: "A purple-black holographic event horizon." },
    { id: "effect_engagement_supernova", kind: "effect", name: "Supernova Bloom", price: 0, rarity: "mythic", unlock: "engagement", engagementXp: 10_000_000, animated: true, description: "A supernova-grade animated card bloom." },

    { id: "title_engagement_legend_manifest", kind: "title", name: "Living Legend", price: 0, text: "Living Legend", rarity: "mythic", unlock: "engagement", engagementXp: 25_000_000, description: "A living server legend with 25M engagement XP." },
    { id: "badge_engagement_titan_frequency", kind: "badge", name: "Titan Frequency", price: 0, emoji: "🜲", rarity: "mythic", unlock: "engagement", engagementXp: 25_000_000, tags: ["engagement"], description: "A signature badge for the server's absolute core." },
    { id: "decoration_engagement_celestial", kind: "decoration", name: "Celestial Crownwork", price: 0, emoji: "✨", rarity: "mythic", unlock: "engagement", engagementXp: 25_000_000, animated: true, description: "Celestial corner work for 25M engagement XP." },

    { id: "card_engagement_immortal_spectrum", kind: "card", name: "Immortal Spectrum Card", price: 0, cardStyle: "prestige", rarity: "mythic", unlock: "engagement", engagementXp: 50_000_000, animated: true, description: "The signature spectral card unlocked at 50M engagement XP." },
    { id: "theme_engagement_infinity", kind: "theme", name: "FNT Infinity", price: 0, color: 0x22d3ee, gradient: [0x000000, 0x9333ea], rarity: "mythic", unlock: "engagement", engagementXp: 50_000_000, animated: true, description: "The complete FNT spectrum at maximum engagement XP." },
    { id: "effect_engagement_holographic_infinity", kind: "effect", name: "Holographic Infinity", price: 0, rarity: "mythic", unlock: "engagement", engagementXp: 50_000_000, animated: true, description: "A complete spectral foil effect at 50M engagement XP." },

    { id: "badge_engagement_cosmic_regent", kind: "badge", name: "Cosmic Regent Sigil", price: 0, emoji: "🌌", rarity: "mythic", unlock: "engagement", engagementXp: 75_000_000, tags: ["engagement", "cosmic"], description: "A galaxy-core badge reserved for 75M XP operators." },
    { id: "card_engagement_cosmic_regent", kind: "card", name: "Cosmic Regent Card", price: 0, cardStyle: "prestige", rarity: "mythic", unlock: "engagement", engagementXp: 75_000_000, animated: true, description: "Deep-space regalia framed in moving starlight." },
    { id: "border_engagement_nebula_crown", kind: "border", name: "Nebula Crown", price: 0, color: 0xd946ef, rarity: "mythic", unlock: "engagement", engagementXp: 75_000_000, animated: true, description: "A crowned nebula frame with violet-gold highlights." },

    { id: "badge_engagement_rift_emperor", kind: "badge", name: "Rift Emperor Crest", price: 0, emoji: "♛", rarity: "mythic", unlock: "engagement", engagementXp: 100_000_000, tags: ["engagement", "rift"], description: "The fractured imperial crest of a 100M XP veteran." },
    { id: "theme_engagement_rift_royalty", kind: "theme", name: "FNT Rift Royalty", price: 0, color: 0x7c3aed, gradient: [0x111827, 0xdb2777], rarity: "mythic", unlock: "engagement", engagementXp: 100_000_000, animated: true, description: "Imperial violet and magenta rift energy." },
    { id: "effect_engagement_rift_tears", kind: "effect", name: "Rift Tears", price: 0, rarity: "mythic", unlock: "engagement", engagementXp: 100_000_000, animated: true, description: "Fractured dimensional light crosses the profile." },

    { id: "badge_engagement_quantum", kind: "badge", name: "Quantum Crown", price: 0, emoji: "⚛️", rarity: "mythic", unlock: "engagement", engagementXp: 150_000_000, tags: ["engagement", "quantum"], description: "A quantum-entangled crown at 150M engagement XP." },
    { id: "nameplate_engagement_quantum", kind: "nameplate", name: "Quantum Sovereign", price: 0, rarity: "mythic", unlock: "engagement", engagementXp: 150_000_000, animated: true, description: "A shifting identity plate outside normal spacetime." },
    { id: "decoration_engagement_probability", kind: "decoration", name: "Probability Orbits", price: 0, emoji: "⚛️", rarity: "mythic", unlock: "engagement", engagementXp: 150_000_000, animated: true, description: "Atomic orbit decorations for quantum prestige." },

    { id: "badge_engagement_horizon", kind: "badge", name: "Event Horizon Seal", price: 0, emoji: "🕳️", rarity: "mythic", unlock: "engagement", engagementXp: 200_000_000, tags: ["engagement", "singularity"], description: "A black-hole seal earned beyond the visible horizon." },
    { id: "border_engagement_horizon", kind: "border", name: "Event Horizon Royale", price: 0, color: 0x0ea5e9, rarity: "mythic", unlock: "engagement", engagementXp: 200_000_000, animated: true, description: "Black-hole violet with a blue accretion edge." },
    { id: "effect_engagement_accretion", kind: "effect", name: "Accretion Disc", price: 0, rarity: "mythic", unlock: "engagement", engagementXp: 200_000_000, animated: true, description: "An energized accretion halo surrounds the card." },

    { id: "badge_engagement_astral_architect", kind: "badge", name: "Astral Architect Mark", price: 0, emoji: "🪄", rarity: "mythic", unlock: "engagement", engagementXp: 250_000_000, tags: ["engagement", "astral"], description: "A worldbuilder's sigil for 250M engagement XP." },
    { id: "card_engagement_constellation", kind: "card", name: "Constellation Forge Card", price: 0, cardStyle: "scifi", rarity: "mythic", unlock: "engagement", engagementXp: 250_000_000, animated: true, description: "A premium map of the stars forged into identity." },
    { id: "emoji_engagement_starforge", kind: "emoji", name: "Starforge", price: 0, emoji: "🌠", rarity: "mythic", unlock: "engagement", engagementXp: 250_000_000, tags: ["engagement"], description: "A falling constellation reaction." },

    { id: "badge_engagement_omni", kind: "badge", name: "Omni Sovereign Halo", price: 0, emoji: "🔱", rarity: "mythic", unlock: "engagement", engagementXp: 300_000_000, tags: ["engagement", "omni"], description: "A prismatic halo marking total sovereignty." },
    { id: "theme_engagement_omni_spectrum", kind: "theme", name: "FNT Omni Spectrum", price: 0, color: 0x06b6d4, gradient: [0x312e81, 0xf59e0b], rarity: "mythic", unlock: "engagement", engagementXp: 300_000_000, animated: true, description: "Every prestige spectrum unified in one identity." },
    { id: "nameplate_engagement_omni", kind: "nameplate", name: "Omni Sovereign", price: 0, rarity: "mythic", unlock: "engagement", engagementXp: 300_000_000, animated: true, description: "An absolute endgame profile plate." },

    { id: "badge_engagement_paradox", kind: "badge", name: "Paradox Warden Key", price: 0, emoji: "🧿", rarity: "mythic", unlock: "engagement", engagementXp: 350_000_000, tags: ["engagement", "paradox"], description: "A paradox-lock key from beyond the timeline." },
    { id: "border_engagement_timeline", kind: "border", name: "Timeline Fracture", price: 0, color: 0xf43f5e, rarity: "mythic", unlock: "engagement", engagementXp: 350_000_000, animated: true, description: "Split crimson and cyan layers mark a broken timeline." },
    { id: "decoration_engagement_hourglass", kind: "decoration", name: "Infinite Hourglass", price: 0, emoji: "⌛", rarity: "mythic", unlock: "engagement", engagementXp: 350_000_000, animated: true, description: "Eternal temporal corner ornaments." },

    { id: "badge_engagement_multiversal", kind: "badge", name: "Multiversal Crown", price: 0, emoji: "🌐", rarity: "mythic", unlock: "engagement", engagementXp: 400_000_000, tags: ["engagement", "multiverse"], description: "The crown of one identity across infinite realities." },
    { id: "card_engagement_multiverse", kind: "card", name: "Multiverse Monarch Card", price: 0, cardStyle: "prestige", rarity: "mythic", unlock: "engagement", engagementXp: 400_000_000, animated: true, description: "Layered realities converge in a royal card finish." },
    { id: "effect_engagement_reality_shift", kind: "effect", name: "Reality Shift", price: 0, rarity: "mythic", unlock: "engagement", engagementXp: 400_000_000, animated: true, description: "A premium multiversal phase treatment." },

    { id: "badge_engagement_eternal_ascendant", kind: "badge", name: "Eternal Ascendant Star", price: 0, emoji: "✦", rarity: "mythic", unlock: "engagement", engagementXp: 450_000_000, tags: ["engagement", "eternal"], description: "A star that can only be earned by 450M XP." },
    { id: "theme_engagement_eternity", kind: "theme", name: "FNT Eternal Ascension", price: 0, color: 0xfde68a, gradient: [0x312e81, 0xffffff], rarity: "mythic", unlock: "engagement", engagementXp: 450_000_000, animated: true, description: "White-gold ascension over an abyssal purple base." },
    { id: "emoji_engagement_eternity", kind: "emoji", name: "Eternal Spark", price: 0, emoji: "✨", rarity: "mythic", unlock: "engagement", engagementXp: 450_000_000, tags: ["engagement"], description: "The final spark before Titan status beyond." },

    { id: "badge_engagement_titan_beyond", kind: "badge", name: "Titan Beyond Insignia", price: 0, emoji: "🌟", rarity: "mythic", unlock: "engagement", engagementXp: 500_000_000, tags: ["engagement", "capstone"], description: "The sole capstone insignia at 500M engagement XP." },
    { id: "title_engagement_titan_beyond", kind: "title", name: "Titan Beyond", price: 0, text: "Titan Beyond", rarity: "mythic", unlock: "engagement", engagementXp: 500_000_000, description: "A title granted only at the final 500M threshold." },
    { id: "card_engagement_titan_beyond", kind: "card", name: "Titan Beyond Card", price: 0, cardStyle: "prestige", rarity: "mythic", unlock: "engagement", engagementXp: 500_000_000, animated: true, description: "The definitive FNT card: beyond immortal, beyond measurable." }
];

const engagementMilestones = COSMETICS.filter(item => item.unlock === "engagement" && item.engagementXp !== undefined)
    .sort((left, right) => (left.engagementXp || 0) - (right.engagementXp || 0));

export const ENGAGEMENT_COSMETIC_MILESTONES = [...new Set(engagementMilestones.map(item => item.engagementXp!))];

export function grantEngagementCosmetics(state: CosmeticState, engagementXp: number): CosmeticItem[] {
    const newlyGranted: CosmeticItem[] = [];
    for (const item of engagementMilestones) {
        if (engagementXp >= item.engagementXp!
            && !state.owned.includes(item.id)
            && grantCosmetic(state, item.id)) newlyGranted.push(item);
    }
    return newlyGranted;
}

export function getNextEngagementCosmeticMilestone(engagementXp: number): {
    threshold: number;
    items: CosmeticItem[];
} | null {
    const threshold = ENGAGEMENT_COSMETIC_MILESTONES.find(value => value > engagementXp);
    return threshold === undefined ? null : {
        threshold,
        items: engagementMilestones.filter(item => item.engagementXp === threshold)
    };
}

const BY_ID = new Map(COSMETICS.map(item => [item.id, item]));

export function getCosmetic(id: string | null | undefined): CosmeticItem | null {
    return id ? BY_ID.get(id) || null : null;
}

export function getCosmeticPrice(item: CosmeticItem, multiplier: number): number {
    return Math.max(0, Math.round(item.price * multiplier));
}

export type CosmeticState = {
    schemaVersion: 2;
    owned: string[];
    themeId: string;
    titleId: string | null;
    badgeIds: string[];
    emojiIds: string[];
    favorites: string[];
    loadout: Partial<Record<CosmeticKind, string>>;
};

export type ProfilePreferences = {
    doubleXpDm: boolean;
    showCheckpointRating: boolean;
    hub?: HubPreferences;
};

export function defaultCosmeticState(): CosmeticState {
    const starterIds = COSMETICS.filter(item => item.unlock === "starter").map(item => item.id);
    return {
        schemaVersion: 2,
        owned: [...new Set([DEFAULT_THEME_ID, DEFAULT_CARD_ID, ...starterIds])],
        themeId: DEFAULT_THEME_ID,
        titleId: null,
        badgeIds: [],
        emojiIds: [],
        favorites: [],
        loadout: {
            theme: DEFAULT_THEME_ID,
            card: DEFAULT_CARD_ID,
            background: "background_fnt_radio",
            border: "border_fnt_basic",
            effect: "effect_fnt_none",
            nameplate: "nameplate_fnt_standard"
        }
    };
}

export function defaultProfilePreferences(): ProfilePreferences {
    return { doubleXpDm: true, showCheckpointRating: true };
}

export function normalizeCosmeticState(raw: unknown): CosmeticState {
    const source = raw && typeof raw === "object" ? raw as Partial<CosmeticState> : {};
    const starterIds = COSMETICS.filter(item => item.unlock === "starter").map(item => item.id);
    const owned = new Set([
        DEFAULT_THEME_ID,
        DEFAULT_CARD_ID,
        ...starterIds,
        ...(Array.isArray(source.owned) ? source.owned.filter(id => BY_ID.has(id)) : [])
    ]);
    const theme = getCosmetic(source.themeId);
    const title = getCosmetic(source.titleId);
    const sourceLoadout = source.loadout && typeof source.loadout === "object" ? source.loadout : {};
    const loadout: Partial<Record<CosmeticKind, string>> = {};
    for (const item of COSMETICS) {
        const candidate = sourceLoadout[item.kind];
        if (candidate === item.id && owned.has(item.id)) loadout[item.kind] = item.id;
    }
    const themeId = theme?.kind === "theme" && owned.has(theme.id) ? theme.id : DEFAULT_THEME_ID;
    loadout.theme = themeId;
    if (title?.kind === "title" && owned.has(title.id)) loadout.title = title.id;
    loadout.card ??= DEFAULT_CARD_ID;
    return {
        schemaVersion: 2,
        owned: [...owned],
        themeId,
        titleId: title?.kind === "title" && owned.has(title.id) ? title.id : null,
        badgeIds: [...new Set(Array.isArray(source.badgeIds) ? source.badgeIds : [])]
            .filter(id => getCosmetic(id)?.kind === "badge" && owned.has(id))
            .slice(0, MAX_SHOWCASE_BADGES),
        emojiIds: [...new Set(Array.isArray(source.emojiIds) ? source.emojiIds : [])]
            .filter(id => getCosmetic(id)?.kind === "emoji" && owned.has(id))
            .slice(0, MAX_LOADOUT_EMOJIS),
        favorites: [...new Set(Array.isArray(source.favorites) ? source.favorites : [])]
            .filter(id => BY_ID.has(id) && owned.has(id))
            .slice(0, 25),
        loadout
    };
}

export function normalizeProfilePreferences(raw: unknown): ProfilePreferences {
    const source = raw && typeof raw === "object" ? raw as Partial<ProfilePreferences> : {};
    const defaults = defaultProfilePreferences();
    return {
        doubleXpDm: typeof source.doubleXpDm === "boolean" ? source.doubleXpDm : defaults.doubleXpDm,
        showCheckpointRating: typeof source.showCheckpointRating === "boolean" ? source.showCheckpointRating : defaults.showCheckpointRating,
        ...(source.hub ? { hub: normalizeHubPreferences(source.hub) } : {})
    };
}

export type PurchaseResult =
    | { ok: true; item: CosmeticItem; price: number }
    | { ok: false; reason: "unknown" | "owned" | "funds" | "locked"; price?: number };

/** Validates and applies a purchase against the provided wallet; caller persists. */
export function purchaseCosmetic(state: CosmeticState, wallet: { fnTokens: number }, itemId: string, multiplier: number): PurchaseResult {
    const item = getCosmetic(itemId);
    if (!item) return { ok: false, reason: "unknown" };
    if (state.owned.includes(item.id)) return { ok: false, reason: "owned" };
    if ((item.unlock || "shop") !== "shop") return { ok: false, reason: "locked" };
    const price = getCosmeticPrice(item, multiplier);
    if (wallet.fnTokens < price) return { ok: false, reason: "funds", price };
    wallet.fnTokens -= price;
    state.owned.push(item.id);
    return { ok: true, item, price };
}

/** Equips an owned cosmetic. Badges toggle in/out of the showcase (max 3). */
export function equipCosmetic(state: CosmeticState, itemId: string): { ok: boolean; message: string } {
    const item = getCosmetic(itemId);
    if (!item || !state.owned.includes(item.id)) return { ok: false, message: "You do not own that cosmetic." };
    if (item.kind === "theme") {
        state.themeId = item.id;
        state.loadout.theme = item.id;
        return { ok: true, message: `Theme set to **${item.name}**.` };
    }
    if (item.kind === "title") {
        state.titleId = state.titleId === item.id ? null : item.id;
        if (state.titleId) state.loadout.title = item.id;
        else delete state.loadout.title;
        return { ok: true, message: state.titleId ? `Title set to **${item.name}**.` : "Title removed." };
    }
    if (item.kind === "badge") {
        if (state.badgeIds.includes(item.id)) {
            state.badgeIds = state.badgeIds.filter(id => id !== item.id);
            return { ok: true, message: `${item.emoji} **${item.name}** removed from your showcase.` };
        }
        if (state.badgeIds.length >= MAX_SHOWCASE_BADGES) {
            return { ok: false, message: `Your showcase holds ${MAX_SHOWCASE_BADGES} badges. Remove one first.` };
        }
        state.badgeIds.push(item.id);
        return { ok: true, message: `${item.emoji} **${item.name}** added to your showcase.` };
    }
    if (item.kind === "emoji") {
        if (state.emojiIds.includes(item.id)) {
            state.emojiIds = state.emojiIds.filter(id => id !== item.id);
            return { ok: true, message: `${item.emoji} **${item.name}** removed from your emoji loadout.` };
        }
        if (state.emojiIds.length >= MAX_LOADOUT_EMOJIS) {
            return { ok: false, message: `Your emoji loadout holds ${MAX_LOADOUT_EMOJIS} emojis. Remove one first.` };
        }
        state.emojiIds.push(item.id);
        return { ok: true, message: `${item.emoji} **${item.name}** added to your emoji loadout.` };
    }
    state.loadout[item.kind] = item.id;
    return { ok: true, message: `${item.name} equipped.` };
}

export function grantCosmetic(state: CosmeticState, itemId: string): CosmeticItem | null {
    const item = getCosmetic(itemId);
    if (!item || state.owned.includes(item.id)) return item;
    state.owned.push(item.id);
    return item;
}

export function getEquippedCosmetic(state: CosmeticState, kind: CosmeticKind): CosmeticItem | null {
    const id = kind === "theme" ? state.themeId
        : kind === "title" ? state.titleId
        : state.loadout[kind];
    const item = getCosmetic(id);
    return item?.kind === kind && state.owned.includes(item.id) ? item : null;
}

export function toggleFavoriteCosmetic(state: CosmeticState, itemId: string): { ok: boolean; favorite: boolean } {
    if (!state.owned.includes(itemId) || !getCosmetic(itemId)) return { ok: false, favorite: false };
    if (state.favorites.includes(itemId)) {
        state.favorites = state.favorites.filter(id => id !== itemId);
        return { ok: true, favorite: false };
    }
    if (state.favorites.length >= 25) return { ok: false, favorite: false };
    state.favorites.push(itemId);
    return { ok: true, favorite: true };
}
