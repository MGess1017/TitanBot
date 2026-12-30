import { createHash, randomUUID } from "node:crypto";
import { EXPANDED_PET_SPECIES, type ExpandedPetFamily } from "./petSpeciesExpansion";

export const PET_SCHEMA_VERSION = 2;
export const PET_STAGE_MS = 24 * 60 * 60 * 1000;
export const PET_BREED_AGE_MS = 3 * PET_STAGE_MS;
export const PET_ELDER_AGE_MS = 7 * PET_STAGE_MS;
export const PET_EGG_DROP_CHANCE = 0.00025;
export const PET_EGG_VOICE_DROP_CHANCE = 0.001;
export const PET_EGG_VOICE_XP_BOOST_THRESHOLD = 11_000_000;
export const PET_EGG_VOICE_XP_BOOST_CHANCE = 0.07;
export const PET_EGG_VOICE_XP_MAX_THRESHOLD = 500_000_000;
export const PET_EGG_VOICE_XP_MAX_CHANCE = 0.3;
export const PET_EGG_VOICE_GUARANTEE_MINUTES = 8 * 60;
export const PET_EGG_INVENTORY_CAP = 20;
export const PET_EGG_HATCH_SURVIVAL = 0.92;
export const PET_AUGMENTED_INCUBATOR_COST = 5_000_000;
export const PET_INCUBATOR_AUTO_INTERVAL_MS = 60_000;
export const PET_INCUBATOR_RETRY_INTERVAL_MS = 5 * 60_000;
export const PET_HATCHERY_SLOT_COUNT = 20;
export const PET_IMPRINT_INTERVAL_MS = 6 * 60 * 60 * 1000;

export function getPetEggDropChance(source: "message" | "voice", engagementXp = 0): number {
    if (source === "message") return PET_EGG_DROP_CHANCE;
    const xp = Number.isFinite(engagementXp) ? Math.max(0, engagementXp) : 0;
    if (xp <= 0) return PET_EGG_VOICE_DROP_CHANCE;
    if (xp < PET_EGG_VOICE_XP_BOOST_THRESHOLD) {
        const progress = xp / PET_EGG_VOICE_XP_BOOST_THRESHOLD;
        return PET_EGG_VOICE_DROP_CHANCE
            + (PET_EGG_VOICE_XP_BOOST_CHANCE - PET_EGG_VOICE_DROP_CHANCE) * progress;
    }
    if (xp >= PET_EGG_VOICE_XP_MAX_THRESHOLD) return PET_EGG_VOICE_XP_MAX_CHANCE;
    const progress = (xp - PET_EGG_VOICE_XP_BOOST_THRESHOLD)
        / (PET_EGG_VOICE_XP_MAX_THRESHOLD - PET_EGG_VOICE_XP_BOOST_THRESHOLD);
    return PET_EGG_VOICE_XP_BOOST_CHANCE
        + (PET_EGG_VOICE_XP_MAX_CHANCE - PET_EGG_VOICE_XP_BOOST_CHANCE) * progress;
}

export const PET_RARITIES = ["common", "uncommon", "rare", "epic", "legendary", "mythic", "ultra-rare"] as const;
export type PetRarity = typeof PET_RARITIES[number];
export type PetStage = "egg" | "baby" | "juvenile" | "adult" | "elder";
export type PetElement = "Ember" | "Nature" | "Frost" | "Storm" | "Arcane" | "Void" | "Light" | "Water";
export type PetTheme = "infernal" | "abyssal" | "ethereal" | "digital" | "fantasy";
export type PetSex = "female" | "male";
export type PetMutationLineage = { maternal: string; paternal: string };
export type PetImprint = { progress: number; nextAt: number; lastOwnerId: string };
export type PetCombatStats = {
    attack: number;
    stamina: number;
    speed: number;
    health: number;
    armor: number;
};
export type PetBattleStats = PetCombatStats & {
    power: number;
    physicalBonus: PetCombatStats;
    bloodlineMultiplier: number;
};
export type PetPhysicalCategory = "armor" | "phantom" | "mobility" | "offense" | "endurance" | "utility" | "elemental";
export const PET_PHYSICAL_ATTRIBUTES = [
    { id: "armored_plating", name: "Armored Plating", category: "armor", description: "Layered natural plates reinforce the body.", bonuses: { armor: 0.18 } },
    { id: "reinforced_carapace", name: "Reinforced Carapace", category: "armor", description: "A heavy shell trades a little speed for protection.", bonuses: { armor: 0.24, health: 0.06, speed: -0.04 } },
    { id: "crystal_scales", name: "Crystal Scales", category: "armor", description: "Hard, faceted scales scatter incoming force.", bonuses: { armor: 0.14, speed: 0.03 } },
    { id: "chitinous_armor", name: "Chitinous Armor", category: "armor", description: "Segmented chitin overlaps across vital areas.", bonuses: { armor: 0.16 } },
    { id: "spiked_shell", name: "Spiked Shell", category: "armor", description: "A defensive shell with retaliatory bone spines.", bonuses: { armor: 0.15, attack: 0.06 } },
    { id: "reactive_scales", name: "Reactive Scales", category: "armor", description: "Scales tense just before impact.", bonuses: { armor: 0.12, attack: 0.04 } },
    { id: "phantom_body", name: "Phantom Body", category: "phantom", description: "Parts of the body phase through nearby matter.", bonuses: { speed: 0.12, armor: 0.1 } },
    { id: "spectral_hide", name: "Spectral Hide", category: "phantom", description: "A translucent hide bends light and motion.", bonuses: { speed: 0.1, armor: 0.08 } },
    { id: "phase_membranes", name: "Phase Membranes", category: "phantom", description: "Thin membranes briefly become incorporeal.", bonuses: { speed: 0.14, armor: 0.04 } },
    { id: "shadowfold_flesh", name: "Shadowfold Flesh", category: "phantom", description: "Dark tissue folds around an incoming strike.", bonuses: { armor: 0.08, speed: 0.06, attack: 0.04 } },
    { id: "titan_musculature", name: "Titan Musculature", category: "offense", description: "Dense muscle fibers amplify every blow.", bonuses: { attack: 0.12, health: 0.06 } },
    { id: "serrated_claws", name: "Serrated Claws", category: "offense", description: "Saw-like claws bite into armor.", bonuses: { attack: 0.1 } },
    { id: "horned_crown", name: "Horned Crown", category: "offense", description: "A natural crown turns charges into weapons.", bonuses: { attack: 0.08, armor: 0.04 } },
    { id: "bone_spurs", name: "Bone Spurs", category: "offense", description: "Defensive bone growth can also spear targets.", bonuses: { attack: 0.07, armor: 0.04 } },
    { id: "titan_antlers", name: "Titan Antlers", category: "offense", description: "Branching antlers improve reach and resilience.", bonuses: { attack: 0.07, health: 0.04 } },
    { id: "feathered_mantle", name: "Feathered Mantle", category: "mobility", description: "A broad feather layer aids balance and lift.", bonuses: { speed: 0.08, stamina: 0.04 } },
    { id: "hollow_bones", name: "Hollow Bones", category: "mobility", description: "Light bones increase agility at some cost to durability.", bonuses: { speed: 0.14, health: -0.06 } },
    { id: "spring_tendons", name: "Spring Tendons", category: "mobility", description: "Elastic tendons store explosive movement.", bonuses: { speed: 0.1, stamina: 0.04 } },
    { id: "wing_membranes", name: "Wing Membranes", category: "mobility", description: "Flexible wings provide swift changes of direction.", bonuses: { speed: 0.1 } },
    { id: "webbed_limbs", name: "Webbed Limbs", category: "mobility", description: "Webbing improves swimming and rapid footwork.", bonuses: { speed: 0.06, stamina: 0.06 } },
    { id: "aquatic_gills", name: "Aquatic Gills", category: "utility", description: "Efficient gills sustain activity for longer.", bonuses: { stamina: 0.08, health: 0.05 } },
    { id: "regenerative_tissue", name: "Regenerative Tissue", category: "endurance", description: "Fast-closing tissue preserves health.", bonuses: { health: 0.12 } },
    { id: "insulated_fur", name: "Insulated Fur", category: "endurance", description: "Dense fur cushions impacts and extreme temperatures.", bonuses: { health: 0.08, armor: 0.04 } },
    { id: "thorn_hide", name: "Thorn Hide", category: "armor", description: "Tough skin is covered in short natural thorns.", bonuses: { armor: 0.07, attack: 0.06 } },
    { id: "venom_glands", name: "Venom Glands", category: "offense", description: "Specialized glands intensify every hit.", bonuses: { attack: 0.1 } },
    { id: "bioluminescent_lure", name: "Bioluminescent Lure", category: "utility", description: "Living light creates openings in combat.", bonuses: { speed: 0.07, stamina: 0.04 } },
    { id: "echolocation", name: "Echolocation", category: "utility", description: "Spatial echoes reveal movement early.", bonuses: { attack: 0.05, speed: 0.07 } },
    { id: "keen_senses", name: "Keen Senses", category: "utility", description: "Sharp senses improve reactions and accuracy.", bonuses: { attack: 0.06, speed: 0.05 } },
    { id: "prehensile_tail", name: "Prehensile Tail", category: "utility", description: "A strong tail supports combat and endurance.", bonuses: { attack: 0.05, stamina: 0.07 } },
    { id: "flexible_spine", name: "Flexible Spine", category: "mobility", description: "A fluid spine enables evasive movement.", bonuses: { speed: 0.11, armor: 0.03 } },
    { id: "ember_veins", name: "Ember Veins", category: "elemental", description: "Heat surges through the creature's muscles.", bonuses: { attack: 0.09, stamina: 0.05 } },
    { id: "digital_exoskeleton", name: "Digital Exoskeleton", category: "armor", description: "Self-aligning hardlight segments form an outer frame.", bonuses: { armor: 0.16, attack: 0.05, stamina: 0.04 } },
    { id: "rune_blood", name: "Rune Blood", category: "elemental", description: "Arcane circulation feeds body and stamina.", bonuses: { attack: 0.06, stamina: 0.08, health: 0.04 } },
    { id: "storm_sinew", name: "Storm Sinew", category: "elemental", description: "Charged tendons fire in rapid bursts.", bonuses: { speed: 0.08, stamina: 0.08 } },
    { id: "frostcrystal_hide", name: "Frostcrystal Hide", category: "elemental", description: "A crystal frost layer hardens the body.", bonuses: { armor: 0.1, health: 0.08 } },
    { id: "photosynthetic_fronds", name: "Photosynthetic Fronds", category: "endurance", description: "Leaflike fronds continuously restore energy.", bonuses: { health: 0.08, stamina: 0.06 } },
    { id: "camouflage_skin", name: "Camouflage Skin", category: "utility", description: "Adaptive coloration hides the creature's intent.", bonuses: { speed: 0.08, armor: 0.05 } },
    { id: "gelatinous_body", name: "Gelatinous Body", category: "endurance", description: "A soft body redirects force away from vital organs.", bonuses: { health: 0.14, armor: 0.08, attack: -0.04 } },
    { id: "leviathan_blubber", name: "Leviathan Blubber", category: "endurance", description: "Dense natural insulation protects a massive core.", bonuses: { health: 0.16, armor: 0.06 } },
    { id: "armored_tail", name: "Armored Tail", category: "armor", description: "A plated tail blocks attacks while adding weight to strikes.", bonuses: { armor: 0.08, attack: 0.04 } },
    { id: "optic_array", name: "Optic Array", category: "utility", description: "Extra sensory nodes track openings around the creature.", bonuses: { attack: 0.07, speed: 0.06 } }
] as const satisfies readonly {
    id: string; name: string; category: PetPhysicalCategory; description: string;
    bonuses: Partial<Record<keyof PetCombatStats, number>>;
}[];
export type PetPhysicalAttributeId = typeof PET_PHYSICAL_ATTRIBUTES[number]["id"];
export type PetPhysicalAttribute = typeof PET_PHYSICAL_ATTRIBUTES[number];
const PET_PHYSICAL_ATTRIBUTE_MAP = new Map<string, PetPhysicalAttribute>(
    PET_PHYSICAL_ATTRIBUTES.map(attribute => [attribute.id, attribute])
);
export type PetTraining = {
    chatXp: number;
    voiceXp: number;
    battles: number;
    wins: number;
    streak?: number;
    lastTrainingDay?: string | null;
};
export type PetPhenotype = {
    bodyTint: string;
    auraTint: string;
    markings: string;
    crest: string;
    physicalAttributes?: PetPhysicalAttributeId[];
};
export type PetAncestor = {
    id: string;
    name: string;
    speciesId: string;
    parentIds: string[];
};
export type PetGenetics = {
    parentSpeciesIds: string[];
    element: PetElement;
    stats: PetCombatStats;
    abilityId: string;
    traits: string[];
    phenotype: PetPhenotype;
    mutationCount: number;
    mutationLabel: string | null;
    mutationLineage?: PetMutationLineage;
    mutationRecords?: PetMutationRecord[];
    ancestors?: PetAncestor[];
};

export type PetComparison = {
    first: { id: string; name: string; speciesId: string; level: number; power: number; value: number; generation: number; mutations: number; record: PetBattleRecord; stats: PetBattleStats };
    second: { id: string; name: string; speciesId: string; level: number; power: number; value: number; generation: number; mutations: number; record: PetBattleRecord; stats: PetBattleStats };
    advantage: "first" | "second" | "even";
};

export function comparePets(first: OwnedPet, second: OwnedPet, now = Date.now()): PetComparison {
    const summarize = (pet: OwnedPet) => ({
        id: pet.id,
        name: pet.name,
        speciesId: pet.speciesId,
        level: getPetLevel(pet),
        power: getPetBattleStats(pet, now).power,
        value: getPetValuation(pet, now),
        generation: pet.generation,
        mutations: pet.mutationCount,
        record: getPetBattleRecord(pet),
        stats: getPetBattleStats(pet, now)
    });
    const left = summarize(first);
    const right = summarize(second);
    return {
        first: left,
        second: right,
        advantage: left.power === right.power ? "even" : left.power > right.power ? "first" : "second"
    };
}

export type PetMutationTier = "standard" | "overclock" | "quantum";
export type PetMutationSide = "maternal" | "paternal";
export type PetMutationRecord = {
    id: string;
    generation: number;
    stat: keyof PetCombatStats;
    tier: PetMutationTier;
    multiplier: number;
    side: PetMutationSide;
    twin: boolean;
    color: string;
    markings: string;
    crest: string;
    previousValue?: number;
    nextValue?: number;
};
export const PET_CARD_STYLES = [
    { id: "field-standard", name: "Field Standard", description: "Clean standard-issue sanctuary card.", background: ["#07101d", "#111827"], accent: "#94a3b8" },
    { id: "elemental-sigil", name: "Elemental Sigil", description: "Element-driven rings and live sigils.", background: ["#07111d", "#16233a"], accent: "#60a5fa" },
    { id: "digital-grid", name: "Digital Grid", description: "Neon circuitry and falling data lines.", background: ["#03151d", "#0b2e38"], accent: "#4dfff0" },
    { id: "biolume", name: "Biolume", description: "Organic spores, glowing roots and soft life-light.", background: ["#061b18", "#123f32"], accent: "#6ee7b7" },
    { id: "holographic", name: "Holographic", description: "High-rarity prismatic foil.", background: ["#17102a", "#24153a"], accent: "#e879f9" },
    { id: "mutation-splice", name: "Mutation Splice", description: "DNA helixes and stacked mutation telemetry.", background: ["#27112c", "#3b1839"], accent: "#ff79d2" },
    { id: "bloodline-foil", name: "Bloodline Foil", description: "Generational lattice in royal metallic foil.", background: ["#231b0a", "#4b3211"], accent: "#f6d365" },
    { id: "quantum-fracture", name: "Quantum Fracture", description: "Reality-split geometry for apex mutations.", background: ["#0c1233", "#35125a"], accent: "#a78bfa" },
    { id: "titan-vault", name: "Titan Vault", description: "Ultra-rare layered vault frame and crown geometry.", background: ["#170b2b", "#4b1438"], accent: "#f8fafc" }
] as const;
export type PetCardStyleId = typeof PET_CARD_STYLES[number]["id"];
export type PetCardStyle = typeof PET_CARD_STYLES[number];
export const PET_CARD_BASE_STYLE_IDS: readonly PetCardStyleId[] = [
    "field-standard",
    "elemental-sigil",
    "digital-grid",
    "biolume"
];
export const PET_CARD_EFFECTS = [
    { id: "adaptive", name: "Adaptive", description: "Uses the card style's built-in animation." },
    { id: "scanlines", name: "Scanlines", description: "Moving tactical scan bands." },
    { id: "starfield", name: "Starfield", description: "Layered drifting particles." },
    { id: "prism-wave", name: "Prism Wave", description: "Soft full-spectrum sweeps." },
    { id: "dna-pulse", name: "DNA Pulse", description: "Genetic helixes pulse beneath the card." },
    { id: "foil-sparks", name: "Foil Sparks", description: "Bright premium foil sparks." }
] as const;
export type PetCardEffectId = typeof PET_CARD_EFFECTS[number]["id"];
export const PET_COLLECTION_SETS = [
    {
        id: "elemental-convergence",
        name: "Elemental Convergence",
        description: "Own a pet from every elemental affinity.",
        target: 8,
        rewardStyle: "elemental-sigil"
    },
    {
        id: "beast-octet",
        name: "Elemental Beast Octet",
        description: "Collect all eight ultra-rare Elemental Beasts.",
        target: 8,
        rewardStyle: "titan-vault"
    },
    {
        id: "mutation-vanguard",
        name: "Mutation Vanguard",
        description: "Own five pets with recorded mutation stacks.",
        target: 5,
        rewardStyle: "mutation-splice"
    },
    {
        id: "bloodline-dynasty",
        name: "Bloodline Dynasty",
        description: "Own three pets at generation 3 or higher.",
        target: 3,
        rewardStyle: "bloodline-foil"
    },
    {
        id: "gene-archive",
        name: "Gene Archive",
        description: "Preserve 20 distinct physical genes across your pets.",
        target: 20,
        rewardStyle: "biolume"
    },
    {
        id: "living-vault",
        name: "Living Vault",
        description: "Raise a sanctuary of at least 20 unique pets.",
        target: 20,
        rewardStyle: "holographic"
    }
] as const satisfies readonly {
    id: string;
    name: string;
    description: string;
    target: number;
    rewardStyle: PetCardStyleId;
}[];
export type PetCollectionSet = typeof PET_COLLECTION_SETS[number];
export type PetCollectionProgress = {
    id: PetCollectionSet["id"];
    name: string;
    description: string;
    current: number;
    target: number;
    complete: boolean;
    pct: number;
    rewardStyle: PetCardStyleId;
};
export type PetAbility = {
    id: string;
    name: string;
    element: PetElement;
    description: string;
    trigger: "burst" | "heal" | "guard" | "haste" | "drain";
    power: number;
};
export type PetSpecies = {
    id: string;
    name: string;
    rarity: PetRarity;
    element: PetElement;
    bossPet: boolean;
    illustration?: ExpandedPetFamily;
    theme?: PetTheme;
    sheet?: 1 | 2;
    cell?: number;
    bossPortrait?: string;
    baseAttack: number;
    baseDefense: number;
    baseVitality: number;
    description: string;
};
export type PetEgg = {
    id: string;
    userId: string;
    speciesId: string;
    discoveredAt: number;
    generation: number;
    genetics?: PetGenetics;
    parentIds?: string[];
    failedHatchCount?: number;
    lastHatchFailureAt?: number;
    autoHatchAfter?: number;
};
export type PetIncubatorState = {
    tier: "standard" | "augmented";
    purchasedAt: number | null;
    autoHatchEnabled: boolean;
};
export const PET_HATCHERY_PALETTE = [
    { name: "Titan Violet", hex: "#8b5cf6" },
    { name: "Arcane Purple", hex: "#c084fc" },
    { name: "Plasma Pink", hex: "#ec4899" },
    { name: "Crimson Signal", hex: "#ef4444" },
    { name: "Ember Orange", hex: "#f97316" },
    { name: "Solar Gold", hex: "#facc15" },
    { name: "Verdant Green", hex: "#22c55e" },
    { name: "Bio Mint", hex: "#34d399" },
    { name: "Neon Cyan", hex: "#22d3ee" },
    { name: "Deepwater Blue", hex: "#3b82f6" },
    { name: "Royal Indigo", hex: "#6366f1" },
    { name: "Frost White", hex: "#e0f2fe" },
    { name: "Moon Silver", hex: "#cbd5e1" },
    { name: "Void Black", hex: "#0b1020" },
    { name: "Midnight Navy", hex: "#111827" },
    { name: "Abyss Blue", hex: "#071b33" }
] as const;
export const PET_HATCHERY_DESIGNS = [
    { id: "quantum-nest", name: "Quantum Nest" },
    { id: "biolume-garden", name: "Biolume Garden" },
    { id: "void-orbit", name: "Void Orbit" },
    { id: "reactor-cradle", name: "Reactor Cradle" },
    { id: "celestial-sanctum", name: "Celestial Sanctum" },
    { id: "neon-cathedral", name: "Neon Cathedral" }
] as const;
export type PetHatcheryDesign = typeof PET_HATCHERY_DESIGNS[number]["id"];
export type PetHatcheryShowcaseMode = "automatic" | "custom";
export type PetHatcherySettings = {
    schemaVersion: 1;
    primaryColor: string;
    secondaryColor: string;
    accentColor: string;
    design: PetHatcheryDesign;
    showcaseMode: PetHatcheryShowcaseMode;
    updatedAt: number;
};
export type PetHatcherySettingsHistory = {
    id: string;
    settings: PetHatcherySettings;
    changedAt: number;
};
export type PetEggSaleQuote = {
    eggIds: string[];
    eggs: PetEgg[];
    value: number;
};
export type PetHatchResult = {
    eggId: string;
    pet: OwnedPet | null;
    speciesId: string;
    survived: boolean;
    retained: boolean;
};
export type PetAssetArchiveEntry = {
    id: string;
    userId: string;
    assetType: "egg" | "pet";
    assetId: string;
    petId: string | null;
    action: "auto_hatch_survived" | "auto_hatch_retained" | "manual_hatch_survived"
        | "manual_hatch_failed" | "manual_hatch_retained" | "egg_sold" | "pet_sold"
        | "pet_restored" | "egg_restored";
    data: PetEgg | OwnedPet;
    createdAt: number;
};
export type OwnedPet = {
    id: string;
    userId: string;
    speciesId: string;
    name: string;
    hatchedAt: number;
    xp: number;
    bredAt: number;
    generation: number;
    stats: PetCombatStats;
    element: PetElement;
    abilityId: string;
    traits: string[];
    phenotype: PetPhenotype;
    lineage: { parentOneId: string | null; parentTwoId: string | null; speciesIds: string[]; ancestors?: PetAncestor[] };
    training: PetTraining;
    battleCooldownUntil: number;
    mutationCount: number;
    mutationLabel: string | null;
    mutationRecords?: PetMutationRecord[];
    cardStyleId?: PetCardStyleId | "automatic";
    cardEffectId?: PetCardEffectId;
    sex?: PetSex;
    mutationLineage?: PetMutationLineage;
    imprint?: PetImprint;
};
export type PetSnapshot = {
    schemaVersion: typeof PET_SCHEMA_VERSION;
    selectedPetIds: Record<string, string>;
    eggs: PetEgg[];
    pets: OwnedPet[];
    battles: PetBattle[];
    trades: PetTradeOffer[];
};

const RARITY_VALUE: Record<PetRarity, number> = {
    common: 1, uncommon: 1.8, rare: 3.8, epic: 9, legendary: 24, mythic: 75, "ultra-rare": 225
};
const RARITY_WEIGHT: Record<PetRarity, number> = {
    common: 45, uncommon: 28, rare: 16, epic: 7, legendary: 3.2, mythic: 0.6, "ultra-rare": 0.2
};
const RARITY_ACCENT: Record<PetRarity, string> = {
    common: "#94a3b8", uncommon: "#34d399", rare: "#38bdf8",
    epic: "#a855f7", legendary: "#f59e0b", mythic: "#f43f5e", "ultra-rare": "#e0f2fe"
};
export const PET_EGG_SALE_VALUES: Readonly<Record<PetRarity, number>> = {
    common: 500,
    uncommon: 1_000,
    rare: 2_500,
    epic: 7_500,
    legendary: 25_000,
    mythic: 100_000,
    "ultra-rare": 500_000
};
export const PET_ABILITIES: readonly PetAbility[] = [
    { id: "solar_flare", name: "Solar Flare", element: "Ember", description: "A blazing burst that ignores part of armor.", trigger: "burst", power: 1.55 },
    { id: "briar_shell", name: "Briar Shell", element: "Nature", description: "Raises armor and returns a thorn pulse.", trigger: "guard", power: 1.4 },
    { id: "glacier_lock", name: "Glacier Lock", element: "Frost", description: "Slows the opponent and hardens armor.", trigger: "guard", power: 1.35 },
    { id: "chain_lightning", name: "Chain Lightning", element: "Storm", description: "A fast strike with exceptional critical potential.", trigger: "haste", power: 1.48 },
    { id: "rune_surge", name: "Rune Surge", element: "Arcane", description: "Converts stamina into a powerful arcane hit.", trigger: "burst", power: 1.6 },
    { id: "void_siphon", name: "Void Siphon", element: "Void", description: "Deals damage and steals health from the target.", trigger: "drain", power: 1.3 },
    { id: "radiant_mend", name: "Radiant Mend", element: "Light", description: "Restores health and grants a radiant shield.", trigger: "heal", power: 1.42 },
    { id: "tidal_barrier", name: "Tidal Barrier", element: "Water", description: "Restores stamina and greatly boosts armor.", trigger: "guard", power: 1.38 },
    ...EXPANDED_PET_SPECIES.map((species): PetAbility => {
        const effects: Record<PetElement, PetAbility["trigger"]> = {
            Ember: "burst", Nature: "guard", Frost: "guard", Storm: "haste",
            Arcane: "burst", Void: "drain", Light: "heal", Water: "guard"
        };
        const trigger = effects[species.element];
        const descriptions: Record<PetAbility["trigger"], string> = {
            burst: "Unleashes a powerful elemental strike.",
            heal: "Restores health and grants a shield.",
            guard: "Reinforces armor and restores stamina.",
            haste: "Increases speed and strikes harder.",
            drain: "Strikes and drains health from the target."
        };
        return {
            id: `ability_${species.id}`,
            name: `${species.name} ${trigger === "heal" ? "Mending" : trigger === "guard" ? "Guard" : trigger === "haste" ? "Rush" : trigger === "drain" ? "Siphon" : "Surge"}`,
            element: species.element, description: descriptions[trigger], trigger,
            power: 1.25 + (species.baseAttack % 20) / 100
        };
    })
];
export const PET_TRAITS = [
    "Quickstrike", "Ironhide", "Endless Spark", "Nightstalker", "Heartwood",
    "Frostblood", "Stormborn", "Runebound", "Lucky Star", "Voidmarked",
    "Sunkeeper", "Waveheart", "Alpha Bond", "Duelist", "Guardian"
] as const;
export const PET_MARKINGS = ["Stripes", "Runes", "Speckles", "Halo Rings", "Flame Veins", "Crystal Scales", "Star Freckles"] as const;
export const PET_CRESTS = ["Crown", "Horns", "Feather Crest", "Spines", "Halo", "Fins", "Crystal Horn"] as const;
export const PET_MUTATION_MARKINGS = ["Circuit Mesh", "Neon Hex", "Glitch Stripes", "Pulse Nodes", "Data Runes", "Ion Grid", "Quantum Rings", "Binary Sparks"] as const;
export const PET_MUTATION_CRESTS = ["Neon Antenna", "Cyber Crown", "Signal Horns", "Photon Halo", "Circuit Fins", "Plasma Spikes"] as const;

export type PetBattleStatus = "pending" | "completed" | "declined" | "expired";
export type PetBattle = {
    id: string;
    guildId: string;
    challengerId: string;
    defenderId: string;
    challengerPetId: string;
    defenderPetId: string | null;
    status: PetBattleStatus;
    createdAt: number;
    expiresAt: number;
    completedAt: number | null;
    winnerUserId: string | null;
    winnerPetId: string | null;
    log: string[];
    rewardXp: { winner: number; loser: number };
};
export type PetTradeStatus = "pending" | "completed" | "declined" | "cancelled" | "expired";
export type PetTradeOffer = {
    id: string;
    guildId: string;
    sellerId: string;
    buyerId: string;
    petId: string;
    price: number;
    status: PetTradeStatus;
    createdAt: number;
    expiresAt: number;
    completedAt: number | null;
    notes: string;
};

export function settlePetTradePayment<T>(input: {
    debitBuyer: () => void;
    creditSeller: () => void;
    completeTrade: () => T;
    refundBuyer: () => void;
    revokeSellerCredit: () => void;
}): T {
    let buyerDebited = false;
    let sellerCredited = false;
    try {
        input.debitBuyer();
        buyerDebited = true;
        input.creditSeller();
        sellerCredited = true;
        return input.completeTrade();
    } catch (error) {
        const rollbackErrors: unknown[] = [];
        if (sellerCredited) {
            try { input.revokeSellerCredit(); } catch (rollbackError) { rollbackErrors.push(rollbackError); }
        }
        if (buyerDebited) {
            try { input.refundBuyer(); } catch (rollbackError) { rollbackErrors.push(rollbackError); }
        }
        if (rollbackErrors.length) {
            const compensationError = new Error("Pet trade failed and compensation was incomplete.");
            (compensationError as Error & { cause?: unknown }).cause = { tradeError: error, rollbackErrors };
            throw compensationError;
        }
        throw error;
    }
}
export const PET_TRADE_EXPIRY_MS = 30 * 60 * 1000;
export const PET_VALUE_MAX = 1_000_000_000_000;

export function abilityForElement(element: PetElement): PetAbility {
    const matching = PET_ABILITIES.filter(ability => ability.element === element);
    return matching[0] || PET_ABILITIES[0];
}

export function getPetAbility(id: string): PetAbility {
    return PET_ABILITIES.find(ability => ability.id === id) || PET_ABILITIES[0];
}
const FANTASY: Array<[string, 1 | 2, number, PetRarity, PetElement, number, number, number]> = [
    ["Emberfox Kit", 1, 0, "uncommon", "Ember", 54, 38, 48],
    ["Lunamoth", 1, 1, "rare", "Light", 48, 52, 45],
    ["Mossback Turtle", 1, 2, "uncommon", "Nature", 36, 78, 62],
    ["Prism Dragonling", 1, 3, "legendary", "Arcane", 88, 62, 74],
    ["Tempest Griffin", 1, 4, "rare", "Storm", 72, 48, 58],
    ["Void Wisp", 1, 5, "epic", "Void", 82, 35, 42],
    ["Frostscale", 1, 6, "uncommon", "Frost", 52, 64, 56],
    ["Crownroot Bunny", 1, 7, "rare", "Nature", 58, 50, 54],
    ["Mushroom Guardian", 1, 8, "uncommon", "Nature", 45, 76, 68],
    ["Rivulet Sprite", 1, 9, "common", "Water", 38, 44, 48],
    ["Sunpetal Wyrm", 1, 10, "rare", "Light", 67, 48, 54],
    ["Cloudram", 1, 11, "uncommon", "Storm", 42, 61, 72],
    ["Obsidian Rooklet", 1, 12, "epic", "Void", 76, 48, 49],
    ["Astral Jelly", 1, 13, "legendary", "Arcane", 68, 63, 78],
    ["Runeborer Beetle", 1, 14, "rare", "Arcane", 50, 82, 62],
    ["Nightveil Cat", 1, 15, "epic", "Void", 86, 44, 52],
    ["Phoenix Puff", 2, 0, "legendary", "Ember", 92, 52, 64],
    ["Aegis Pangolin", 2, 1, "rare", "Nature", 46, 92, 74],
    ["Coralwing Seahorse", 2, 2, "uncommon", "Water", 56, 58, 52],
    ["Clockwork Hummingbird", 2, 3, "epic", "Storm", 78, 45, 44],
    ["Spirit Deer Fawn", 2, 4, "legendary", "Light", 62, 78, 84],
    ["Magma Gecko", 2, 5, "uncommon", "Ember", 63, 51, 58],
    ["Prismtail Peacock", 2, 6, "epic", "Arcane", 74, 61, 60],
    ["Harvest Boar", 2, 7, "rare", "Nature", 69, 67, 72],
    ["Thunderhorn Ram", 2, 8, "epic", "Storm", 83, 64, 70],
    ["Moonfang Pup", 2, 9, "rare", "Frost", 72, 52, 58],
    ["Slime Squire", 2, 10, "common", "Water", 41, 66, 63],
    ["Mirrorfox", 2, 11, "mythic", "Arcane", 98, 74, 66],
    ["Bamboo Cloudcub", 2, 12, "common", "Nature", 39, 51, 66],
    ["Nebula Owl", 2, 13, "legendary", "Void", 86, 68, 59],
    ["Candywing Bat", 2, 14, "rare", "Light", 64, 42, 50],
    ["Bonehorn Hatchling", 2, 15, "mythic", "Void", 108, 73, 79]
];

const BOSS_PETS: Array<[string, string, PetRarity, PetElement, number, number, number]> = [
    ["tiny_grave_warden", "The Grave Warden", "rare", "Void", 72, 68, 74],
    ["tiny_sister_vell", "Sister Vell", "rare", "Arcane", 66, 72, 69],
    ["tiny_morrow_fang", "Morrow Fang", "rare", "Void", 78, 61, 67],
    ["tiny_dogmeat", "DogMeat", "epic", "Ember", 88, 58, 72],
    ["tiny_butcher_prime", "Butcher Prime", "epic", "Ember", 91, 70, 75],
    ["tiny_shardjaw", "Shardjaw", "epic", "Nature", 84, 86, 69],
    ["tiny_hexline_rook", "Hexline Rook", "epic", "Arcane", 83, 79, 72],
    ["tiny_acid_wraith", "Acid Wraith", "legendary", "Nature", 96, 62, 72],
    ["tiny_queen_of_doom", "Queen Of Doom", "legendary", "Void", 98, 70, 86],
    ["tiny_booger_king", "Booger King Omega", "legendary", "Nature", 94, 84, 92],
    ["tiny_queen_sumphex", "Queen Sumphex", "legendary", "Nature", 92, 88, 90],
    ["tiny_warlord_nullhide", "Warlord Nullhide", "legendary", "Void", 101, 77, 86],
    ["tiny_wizard_chaos", "Wizard Of Chaos", "mythic", "Arcane", 118, 74, 84],
    ["tiny_dreadwake", "Dreadwake Morvane", "mythic", "Water", 112, 82, 90],
    ["tiny_kraghoss", "Kraghoss the Ashen Standard", "mythic", "Ember", 114, 88, 91],
    ["tiny_thalrex", "Thalrex Mourntide", "mythic", "Water", 116, 84, 98],
    ["tiny_veyra", "Veyra the Blackglass Matriarch", "mythic", "Void", 122, 89, 92],
    ["tiny_nullforge", "Nullforge Archon", "mythic", "Arcane", 126, 91, 96],
    ["tiny_cardinal_voss", "Cardinal Voss Bloodwake", "mythic", "Ember", 124, 78, 92],
    ["tiny_praetor_nyx", "Eclipse Praetor Nyx", "mythic", "Void", 128, 85, 94],
    ["tiny_asterion", "Asterion the Titanbreaker", "mythic", "Storm", 132, 94, 102]
];

const BOSS_PORTRAITS: Record<string, string> = {
    "The Grave Warden": "grave-warden.jpg", "Sister Vell": "sister-vell.jpg", "Morrow Fang": "morrow-fang.jpg",
    DogMeat: "dogmeat.jpg", "Butcher Prime": "butcher-prime.jpg", Shardjaw: "shardjaw.jpg",
    "Hexline Rook": "hexline-rook.jpg", "Acid Wraith": "acid-wraith.jpg", "Queen Of Doom": "queen-of-doom.jpg",
    "Booger King Omega": "booger-king-omega.jpg", "Queen Sumphex": "queen-sumphex.jpg",
    "Warlord Nullhide": "warlord-nullhide.jpg", "Wizard Of Chaos": "wizard-of-chaos.jpg",
    "Dreadwake Morvane": "dreadwake-morvane.jpg", "Kraghoss the Ashen Standard": "kraghoss.jpg",
    "Thalrex Mourntide": "thalrex-mourntide.jpg", "Veyra the Blackglass Matriarch": "veyra.jpg",
    "Nullforge Archon": "nullforge-archon.jpg", "Cardinal Voss Bloodwake": "cardinal-voss.jpg",
    "Eclipse Praetor Nyx": "eclipse-praetor-nyx.jpg", "Asterion the Titanbreaker": "asterion.jpg"
};

export const PET_SPECIES: readonly PetSpecies[] = [
    ...FANTASY.map(([name, sheet, cell, rarity, element, attack, defense, vitality]): PetSpecies => ({
        id: `pet_${name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "")}`,
        name, rarity, element, bossPet: false, sheet, cell, baseAttack: attack,
        baseDefense: defense, baseVitality: vitality,
        description: `A pocket-sized ${element.toLowerCase()} companion raised from a wild fantasy egg.`
    })),
    ...BOSS_PETS.map(([id, bossName, rarity, element, attack, defense, vitality]): PetSpecies => ({
        id: `pet_${id}`, name: `Tiny ${bossName}`, rarity, element, bossPet: true,
        bossPortrait: BOSS_PORTRAITS[bossName], baseAttack: attack, baseDefense: defense, baseVitality: vitality,
        description: `A miniature raid-born echo of ${bossName}, loyal only after its first hatching.`
    })),
    ...EXPANDED_PET_SPECIES
];
export const PET_SPECIES_BY_ID = new Map(PET_SPECIES.map(species => [species.id, species]));

export function getPetRarityAccent(rarity: PetRarity): string {
    return RARITY_ACCENT[rarity];
}

export function isPetHatcheryColor(value: unknown): value is string {
    return typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);
}

export function normalizePetHatcheryColor(value: unknown, fallback: string): string {
    return isPetHatcheryColor(value) ? value.toLowerCase() : fallback;
}

export function defaultPetHatcherySettings(now = 0): PetHatcherySettings {
    return {
        schemaVersion: 1,
        primaryColor: "#8b5cf6",
        secondaryColor: "#22d3ee",
        accentColor: "#facc15",
        design: "quantum-nest",
        showcaseMode: "automatic",
        updatedAt: Math.max(0, Math.floor(now))
    };
}

export function normalizePetHatcherySettings(raw: unknown, now = 0): PetHatcherySettings {
    const defaults = defaultPetHatcherySettings(now);
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return defaults;
    const source = raw as Partial<PetHatcherySettings>;
    return {
        schemaVersion: 1,
        primaryColor: normalizePetHatcheryColor(source.primaryColor, defaults.primaryColor),
        secondaryColor: normalizePetHatcheryColor(source.secondaryColor, defaults.secondaryColor),
        accentColor: normalizePetHatcheryColor(source.accentColor, defaults.accentColor),
        design: PET_HATCHERY_DESIGNS.some(item => item.id === source.design)
            ? source.design as PetHatcheryDesign
            : defaults.design,
        showcaseMode: source.showcaseMode === "custom" ? "custom" : "automatic",
        updatedAt: Number.isSafeInteger(source.updatedAt) ? Math.max(0, Number(source.updatedAt)) : defaults.updatedAt
    };
}

export function getPetEggSaleValue(egg: PetEgg): number {
    const species = PET_SPECIES_BY_ID.get(egg.speciesId);
    if (!species) return 0;
    const generationPremium = 1 + Math.min(20, Math.max(0, Math.floor(egg.generation || 0))) * 0.15;
    const mutationPremium = 1 + Math.min(20, Math.max(0, Math.floor(egg.genetics?.mutationCount || 0))) * 0.2;
    return Math.max(1, Math.round(PET_EGG_SALE_VALUES[species.rarity] * generationPremium * mutationPremium));
}

export function rollPetSpecies(random: () => number = Math.random): PetSpecies {
    const rarityRoll = random() * 100;
    let cumulative = 0;
    let rarity: PetRarity = "common";
    for (const candidate of PET_RARITIES) {
        cumulative += RARITY_WEIGHT[candidate];
        if (rarityRoll < cumulative) {
            rarity = candidate;
            break;
        }
    }
    const pool = PET_SPECIES.filter(species => species.rarity === rarity);
    return pool[Math.floor(random() * pool.length)] || PET_SPECIES[0];
}

export function getPetAgeMs(pet: OwnedPet, now = Date.now()): number {
    return Math.max(0, now - pet.hatchedAt);
}

export function getPetStage(pet: OwnedPet, now = Date.now()): PetStage {
    const age = getPetAgeMs(pet, now);
    if (age < PET_STAGE_MS) return "baby";
    if (age < 3 * PET_STAGE_MS) return "juvenile";
    if (age < PET_ELDER_AGE_MS) return "adult";
    return "elder";
}

export function getPetLevel(pet: OwnedPet): number {
    return 1 + Math.floor(Math.sqrt(pet.xp / 250));
}

const FAMILY_PHYSICAL_ATTRIBUTES: Record<ExpandedPetFamily, readonly PetPhysicalAttributeId[]> = {
    fox: ["keen_senses", "spring_tendons"],
    owl: ["hollow_bones", "feathered_mantle", "echolocation"],
    turtle: ["armored_plating", "reinforced_carapace"],
    dragon: ["crystal_scales", "bone_spurs"],
    rabbit: ["spring_tendons", "keen_senses"],
    bear: ["titan_musculature", "insulated_fur"],
    deer: ["spring_tendons", "titan_antlers"],
    cat: ["serrated_claws", "keen_senses"],
    serpent: ["flexible_spine", "venom_glands"],
    beetle: ["chitinous_armor", "spiked_shell"],
    bat: ["wing_membranes", "echolocation"],
    wolf: ["keen_senses", "serrated_claws"],
    phoenix: ["feathered_mantle", "ember_veins"],
    shark: ["armored_tail", "serrated_claws", "keen_senses"],
    seahorse: ["prehensile_tail", "aquatic_gills", "camouflage_skin"],
    jellyfish: ["gelatinous_body", "bioluminescent_lure"],
    octopus: ["camouflage_skin", "prehensile_tail", "flexible_spine"],
    beast: ["titan_musculature", "serrated_claws"]
};

function isPhysicalAttributeId(value: unknown): value is PetPhysicalAttributeId {
    return typeof value === "string" && PET_PHYSICAL_ATTRIBUTE_MAP.has(value);
}

function uniquePhysicalAttributes(values: readonly unknown[]): PetPhysicalAttributeId[] {
    return [...new Set(values.filter(isPhysicalAttributeId))].slice(0, 5);
}

export function getSpeciesNaturalPhysicalAttributes(species: PetSpecies): PetPhysicalAttributeId[] {
    const attributes: PetPhysicalAttributeId[] = [];
    if (species.illustration) attributes.push(...FAMILY_PHYSICAL_ATTRIBUTES[species.illustration]);
    const signature = `${species.name} ${species.description}`.toLowerCase();
    if (/turtle|pangolin|beetle|shell|carapace|aegis/.test(signature)) attributes.push("armored_plating", "reinforced_carapace");
    if (/phantom|ghost|spectral|wisp|void|night|moon|mirror|astral|nebula/.test(signature)) attributes.push("phantom_body", "spectral_hide");
    if (/dragon|wyrm|gecko|scale/.test(signature)) attributes.push("reactive_scales", "bone_spurs");
    if (/phoenix|owl|moth|bird|peacock/.test(signature)) attributes.push("feathered_mantle", "hollow_bones");
    if (/jelly|slime|ooze/.test(signature)) attributes.push("gelatinous_body", "bioluminescent_lure");
    if (/shark|leviathan|dreadwake|whale/.test(signature)) attributes.push("leviathan_blubber", "armored_tail");
    if (/boss|warden|warlord|archon|praetor|titan|raider|matriarch/.test(signature)) attributes.push("titan_musculature", "armored_plating");
    if (species.theme === "infernal") attributes.push("ember_veins", "thorn_hide");
    if (species.theme === "abyssal") attributes.push("aquatic_gills", "camouflage_skin");
    if (species.theme === "ethereal") attributes.push("phantom_body", "spectral_hide");
    if (species.theme === "digital") attributes.push("digital_exoskeleton", "optic_array");
    if (species.theme === "fantasy") attributes.push("rune_blood", "feathered_mantle");
    const elemental: Record<PetElement, PetPhysicalAttributeId> = {
        Ember: "ember_veins", Nature: "photosynthetic_fronds", Frost: "frostcrystal_hide",
        Storm: "storm_sinew", Arcane: "rune_blood", Void: "phantom_body",
        Light: "spectral_hide", Water: "aquatic_gills"
    };
    attributes.push(elemental[species.element]);
    return uniquePhysicalAttributes(attributes).slice(0, 3);
}

export function getPetPhysicalAttributes(pet: Pick<OwnedPet, "speciesId" | "phenotype">): PetPhysicalAttributeId[] {
    const stored = uniquePhysicalAttributes(pet.phenotype?.physicalAttributes || []);
    if (stored.length) return stored;
    const species = PET_SPECIES_BY_ID.get(pet.speciesId);
    return species ? getSpeciesNaturalPhysicalAttributes(species) : [];
}

export function getPetPhysicalAttributeDefinitions(pet: Pick<OwnedPet, "speciesId" | "phenotype">): PetPhysicalAttribute[] {
    return getPetPhysicalAttributes(pet).map(id => PET_PHYSICAL_ATTRIBUTE_MAP.get(id)!).filter(Boolean);
}

export function getPetPhysicalStatMultipliers(pet: Pick<OwnedPet, "speciesId" | "phenotype">): PetCombatStats {
    const multipliers: PetCombatStats = { attack: 1, stamina: 1, speed: 1, health: 1, armor: 1 };
    for (const attribute of getPetPhysicalAttributeDefinitions(pet)) {
        const bonuses = attribute.bonuses as Partial<Record<keyof PetCombatStats, number>>;
        for (const key of Object.keys(multipliers) as Array<keyof PetCombatStats>) {
            multipliers[key] += bonuses[key] || 0;
        }
    }
    for (const key of Object.keys(multipliers) as Array<keyof PetCombatStats>) {
        multipliers[key] = Math.max(0.5, multipliers[key]);
    }
    return multipliers;
}

function inheritPhysicalAttributes(first: OwnedPet, second: OwnedPet, random: () => number): PetPhysicalAttributeId[] {
    const firstAttributes = getPetPhysicalAttributes(first);
    const secondAttributes = getPetPhysicalAttributes(second);
    const secondSet = new Set(secondAttributes);
    const firstSet = new Set(firstAttributes);
    const shared = firstAttributes.filter(attribute => secondSet.has(attribute));
    const distinct = [...firstAttributes, ...secondAttributes].filter(attribute =>
        !firstSet.has(attribute) || !secondSet.has(attribute)
    ).filter(() => random() < 0.65);
    const inherited = uniquePhysicalAttributes([...shared, ...distinct]);
    if (inherited.length) return inherited;
    const available = uniquePhysicalAttributes([...firstAttributes, ...secondAttributes]);
    return available.length ? [available[Math.floor(random() * available.length)]] : [];
}

export type PetBattleRecord = { battles: number; wins: number; losses: number; winRate: number };
export function getPetBattleRecord(pet: Pick<OwnedPet, "training">): PetBattleRecord {
    const wins = Math.max(0, Math.floor(pet.training?.wins || 0));
    const battles = Math.max(wins, Math.floor(pet.training?.battles || 0));
    return { battles, wins, losses: battles - wins, winRate: battles ? wins / battles : 0 };
}

export function getPetTrainingSummary(pet: Pick<OwnedPet, "training" | "xp">): {
    totalXp: number;
    chatSharePct: number;
    voiceSharePct: number;
    battleWinRate: number;
    streak: number;
} {
    const trainingXp = Math.max(0, pet.training.chatXp + pet.training.voiceXp);
    return {
        totalXp: Math.max(0, Math.floor(trainingXp)),
        chatSharePct: trainingXp ? Math.round(pet.training.chatXp / trainingXp * 100) : 0,
        voiceSharePct: trainingXp ? Math.round(pet.training.voiceXp / trainingXp * 100) : 0,
        battleWinRate: pet.training.battles ? Math.round(pet.training.wins / pet.training.battles * 100) : 0,
        streak: Math.max(0, Math.floor(pet.training.streak || 0))
    };
}

export function getPetSex(pet: Pick<OwnedPet, "id" | "sex">): PetSex {
    if (pet.sex === "female" || pet.sex === "male") return pet.sex;
    return (createHash("sha256").update(pet.id).digest()[0] & 1) === 0 ? "female" : "male";
}

export function getPetImprintProgress(pet: OwnedPet): number {
    return Math.max(0, Math.min(100, Number(pet.imprint?.progress) || 0));
}

function mutationTotal(pet: OwnedPet): bigint {
    if (pet.mutationLineage && /^\d+$/.test(pet.mutationLineage.maternal) && /^\d+$/.test(pet.mutationLineage.paternal)) {
        return BigInt(pet.mutationLineage.maternal) + BigInt(pet.mutationLineage.paternal);
    }
    return BigInt(Math.max(0, Math.floor(pet.mutationCount || 0)));
}

function normalizeMutationRecords(value: unknown): PetMutationRecord[] {
    if (!Array.isArray(value)) return [];
    const stats = new Set<keyof PetCombatStats>(["attack", "stamina", "speed", "health", "armor"]);
    const tiers = new Set<PetMutationTier>(["standard", "overclock", "quantum"]);
    const records: PetMutationRecord[] = [];
    const ids = new Set<string>();
    for (const candidate of value) {
        if (!candidate || typeof candidate !== "object") continue;
        const raw = candidate as Partial<PetMutationRecord>;
        if (typeof raw.id !== "string" || ids.has(raw.id)
            || !raw.stat || !stats.has(raw.stat)
            || !raw.tier || !tiers.has(raw.tier)
            || (raw.side !== "maternal" && raw.side !== "paternal")
            || !isHexColor(raw.color)) continue;
        ids.add(raw.id);
        records.push({
            id: raw.id,
            generation: Number.isFinite(raw.generation) ? Math.max(0, Math.floor(Number(raw.generation))) : 0,
            stat: raw.stat,
            tier: raw.tier,
            multiplier: Number.isFinite(raw.multiplier) ? Math.max(1, Number(raw.multiplier)) : 1,
            side: raw.side,
            twin: raw.twin === true,
            color: raw.color.toLowerCase(),
            markings: typeof raw.markings === "string" ? raw.markings.slice(0, 80) : "",
            crest: typeof raw.crest === "string" ? raw.crest.slice(0, 80) : "",
            ...(Number.isFinite(raw.previousValue) ? { previousValue: Math.max(0, Number(raw.previousValue)) } : {}),
            ...(Number.isFinite(raw.nextValue) ? { nextValue: Math.max(0, Number(raw.nextValue)) } : {})
        });
    }
    return records;
}

function isHexColor(value: unknown): value is string {
    return typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);
}

export type PetMutationProfile = {
    maternal: string;
    paternal: string;
    total: string;
    records: PetMutationRecord[];
    byStat: Record<keyof PetCombatStats, number>;
    byTier: Record<PetMutationTier, number>;
    highestTier: PetMutationTier | null;
};

export function getPetMutationProfile(pet: OwnedPet): PetMutationProfile {
    const maternal = pet.mutationLineage && /^\d+$/.test(pet.mutationLineage.maternal)
        ? pet.mutationLineage.maternal : mutationTotal({ ...pet, mutationLineage: undefined }).toString();
    const paternal = pet.mutationLineage && /^\d+$/.test(pet.mutationLineage.paternal)
        ? pet.mutationLineage.paternal : "0";
    const records = normalizeMutationRecords(pet.mutationRecords);
    const byStat: Record<keyof PetCombatStats, number> = {
        attack: 0, stamina: 0, speed: 0, health: 0, armor: 0
    };
    const byTier: Record<PetMutationTier, number> = {
        standard: 0, overclock: 0, quantum: 0
    };
    for (const record of records) {
        byStat[record.stat]++;
        byTier[record.tier]++;
    }
    const highestTier = byTier.quantum ? "quantum"
        : byTier.overclock ? "overclock"
            : byTier.standard ? "standard" : null;
    return {
        maternal,
        paternal,
        total: (BigInt(maternal) + BigInt(paternal)).toString(),
        records,
        byStat,
        byTier,
        highestTier
    };
}

export function getPetCardStyle(pet: OwnedPet): PetCardStyle {
    const species = PET_SPECIES_BY_ID.get(pet.speciesId);
    const style = (id: PetCardStyleId) => PET_CARD_STYLES.find(candidate => candidate.id === id)!;
    if (pet.cardStyleId && pet.cardStyleId !== "automatic") {
        const custom = PET_CARD_STYLES.find(candidate => candidate.id === pet.cardStyleId);
        if (custom) return custom;
    }
    const mutation = getPetMutationProfile(pet);
    if (species?.rarity === "ultra-rare") return style("titan-vault");
    if (mutation.highestTier === "quantum" || pet.mutationCount >= 15) return style("quantum-fracture");
    if (pet.mutationCount >= 1) return style("mutation-splice");
    if (pet.generation >= 8) return style("bloodline-foil");
    if (species?.rarity === "mythic" || species?.rarity === "legendary") return style("holographic");
    if (species?.theme === "digital") return style("digital-grid");
    if (species?.theme === "fantasy" || species?.theme === "ethereal") return style("biolume");
    if (species?.element === "Arcane" || species?.element === "Void" || species?.element === "Storm") return style("elemental-sigil");
    return style("field-standard");
}

export function getPetCardEffect(pet: OwnedPet): typeof PET_CARD_EFFECTS[number] {
    return PET_CARD_EFFECTS.find(effect => effect.id === pet.cardEffectId)
        || PET_CARD_EFFECTS[0];
}

export function getPetCollectionProgress(pets: readonly OwnedPet[]): PetCollectionProgress[] {
    const elements = new Set(pets.map(pet => pet.element));
    const beasts = new Set(pets
        .filter(pet => PET_SPECIES_BY_ID.get(pet.speciesId)?.rarity === "ultra-rare")
        .map(pet => pet.speciesId));
    const mutated = new Set(pets
        .filter(pet => pet.mutationCount > 0 || (pet.mutationRecords?.length || 0) > 0)
        .map(pet => pet.id));
    const deepBloodlines = new Set(pets.filter(pet => pet.generation >= 3).map(pet => pet.id));
    const genes = new Set(pets.flatMap(pet => getPetPhysicalAttributes(pet)));
    const uniqueSpecies = new Set(pets.map(pet => pet.speciesId));
    const values: Record<PetCollectionSet["id"], number> = {
        "elemental-convergence": elements.size,
        "beast-octet": beasts.size,
        "mutation-vanguard": mutated.size,
        "bloodline-dynasty": deepBloodlines.size,
        "gene-archive": genes.size,
        "living-vault": uniqueSpecies.size
    };
    return PET_COLLECTION_SETS.map(set => {
        const current = Math.min(set.target, values[set.id]);
        return {
            id: set.id,
            name: set.name,
            description: set.description,
            current,
            target: set.target,
            complete: current >= set.target,
            pct: Math.min(1, current / set.target),
            rewardStyle: set.rewardStyle
        };
    });
}

export function getPetBloodlineMultiplier(pet: OwnedPet): number {
    const generation = Math.max(0, Math.floor(Number(pet.generation) || 0));
    const mutations = Math.max(0, Number.isFinite(pet.mutationCount) ? Math.floor(pet.mutationCount) : 0);
    return Math.pow(1.04, generation) * (1 + Math.log1p(mutations) * 0.015);
}

export function getPetBattleStats(pet: OwnedPet, now = Date.now()): PetBattleStats {
    const species = PET_SPECIES_BY_ID.get(pet.speciesId);
    if (!species) throw new Error(`Unknown pet species ${pet.speciesId}.`);
    const level = getPetLevel(pet);
    const stageScale = { baby: 0.45, juvenile: 0.72, adult: 1, elder: 1.18, egg: 0 }[getPetStage(pet, now)];
    const traitScale = getTraitBonus(pet.traits || []);
    const bloodlineMultiplier = getPetBloodlineMultiplier(pet);
    const scale = stageScale * (1 + (level - 1) * 0.025)
        * bloodlineMultiplier * (1 + getPetImprintProgress(pet) / 500);
    const physical = getPetPhysicalStatMultipliers(pet);
    const calculate = (raw: number, key: keyof PetCombatStats) => {
        const base = Math.max(1, Math.round(raw));
        const total = Math.max(1, Math.round(base * physical[key]));
        return { base, total };
    };
    const attackResult = calculate(pet.stats.attack * scale * traitScale.attack, "attack");
    const staminaResult = calculate((pet.stats.stamina + 15) * scale * traitScale.stamina, "stamina");
    const speedResult = calculate((pet.stats.speed + 15) * scale * traitScale.speed, "speed");
    const healthResult = calculate((pet.stats.health + 40) * scale * traitScale.health, "health");
    const armorResult = calculate(pet.stats.armor * scale * traitScale.armor, "armor");
    const attack = attackResult.total;
    const stamina = staminaResult.total;
    const speed = speedResult.total;
    const health = healthResult.total;
    const armor = armorResult.total;
    return {
        attack, stamina, speed, health, armor,
        power: attack + speed + Math.round(health * 0.8 + armor * 0.65 + stamina * 0.35),
        bloodlineMultiplier,
        physicalBonus: {
            attack: attackResult.total - attackResult.base,
            stamina: staminaResult.total - staminaResult.base,
            speed: speedResult.total - speedResult.base,
            health: healthResult.total - healthResult.base,
            armor: armorResult.total - armorResult.base
        }
    };
}

function getTraitBonus(traits: string[]): PetCombatStats {
    const bonus: PetCombatStats = { attack: 1, stamina: 1, speed: 1, health: 1, armor: 1 };
    if (traits.includes("Quickstrike")) bonus.speed += 0.08;
    if (traits.includes("Ironhide")) bonus.armor += 0.12;
    if (traits.includes("Endless Spark")) bonus.stamina += 0.14;
    if (traits.includes("Heartwood")) bonus.health += 0.1;
    if (traits.includes("Duelist")) bonus.attack += 0.08;
    if (traits.includes("Guardian")) bonus.armor += 0.08;
    if (traits.includes("Waveheart")) bonus.health += 0.06;
    return bonus;
}

export function getPetValuation(pet: OwnedPet, now = Date.now()): number {
    const species = PET_SPECIES_BY_ID.get(pet.speciesId);
    if (!species) return 0;
    const stageFactor = { baby: 1, juvenile: 1.8, adult: 4.5, elder: 9, egg: 0 }[getPetStage(pet, now)];
    const power = getPetBattleStats(pet, now).power;
    const days = Math.max(0, getPetAgeMs(pet, now) / PET_STAGE_MS);
    const agePremium = 1 + Math.min(12, Math.sqrt(days) * 0.75);
    const levelPremium = 1 + Math.min(12, (getPetLevel(pet) - 1) * 0.06);
    const generationPremium = 1 + Math.min(20, Math.pow(Math.max(0, pet.generation), 1.18) * 0.055);
    const mutationPremium = 1 + Math.min(35, Math.pow(Math.max(0, pet.mutationCount || 0), 1.35) * 0.18);
    const traitPremium = 1 + Math.min(2.5, Math.max(0, (pet.traits?.length || 0) - 2) * 0.22);
    const baseStats = legacyCombatStats(species);
    const inheritedScore = (Object.keys(baseStats) as Array<keyof PetCombatStats>).reduce((sum, key) =>
        sum + Math.max(0, pet.stats[key] / Math.max(1, baseStats[key]) - 1), 0);
    const bloodlinePremium = 1 + Math.min(40, Math.pow(inheritedScore, 1.15) * 0.7);
    const base = Math.max(5_000, 4_000 * RARITY_VALUE[species.rarity]) * stageFactor;
    return Math.min(PET_VALUE_MAX, Math.round(
        base * agePremium * levelPremium * generationPremium * mutationPremium * traitPremium
        * bloodlinePremium * (1 + power / 500)
    ));
}

export function canBreedPet(pet: OwnedPet, now = Date.now()): boolean {
    return getPetAgeMs(pet, now) >= PET_BREED_AGE_MS && now - pet.bredAt >= PET_STAGE_MS * 2;
}

export function defaultPetSnapshot(): PetSnapshot {
    return { schemaVersion: PET_SCHEMA_VERSION, selectedPetIds: {}, eggs: [], pets: [], battles: [], trades: [] };
}

export function normalizePetSnapshot(raw: unknown): PetSnapshot {
    const value = raw && typeof raw === "object" && !Array.isArray(raw)
        ? raw as Partial<PetSnapshot> : {};
    const selectedPetIds = value.selectedPetIds && typeof value.selectedPetIds === "object"
        ? Object.fromEntries(Object.entries(value.selectedPetIds)
            .filter(([userId, petId]) => /^\d{17,21}$/.test(userId) && typeof petId === "string"))
        : {};
    const eggs = Array.isArray(value.eggs) ? value.eggs.map(normalizeEgg).filter((egg): egg is PetEgg => Boolean(egg)) : [];
    const pets = Array.isArray(value.pets) ? value.pets.map(normalizeOwnedPet).filter((pet): pet is OwnedPet => Boolean(pet)) : [];
    const battles = Array.isArray(value.battles) ? value.battles.filter(isBattle) : [];
    const trades = Array.isArray(value.trades) ? value.trades.filter(isPetTrade) : [];
    return { schemaVersion: PET_SCHEMA_VERSION, selectedPetIds, eggs, pets, battles, trades };
}

function normalizeEgg(value: unknown): PetEgg | null {
    if (!value || typeof value !== "object") return null;
    const egg = value as PetEgg;
    if (!(typeof egg.id === "string" && /^\d{17,21}$/.test(egg.userId)
        && PET_SPECIES_BY_ID.has(egg.speciesId) && Number.isSafeInteger(egg.discoveredAt))) return null;
    return {
        ...egg,
        generation: Number.isFinite(egg.generation) ? Math.floor(egg.generation) : 0,
        failedHatchCount: Number.isFinite(egg.failedHatchCount) ? Math.max(0, Math.floor(Number(egg.failedHatchCount))) : 0,
        ...(Number.isSafeInteger(egg.lastHatchFailureAt) ? { lastHatchFailureAt: Number(egg.lastHatchFailureAt) } : {}),
        ...(Number.isSafeInteger(egg.autoHatchAfter) ? { autoHatchAfter: Number(egg.autoHatchAfter) } : {}),
        ...(egg.genetics ? { genetics: normalizeGenetics(egg.genetics) } : {}),
        ...(Array.isArray(egg.parentIds) ? { parentIds: egg.parentIds.filter(id => typeof id === "string").slice(0, 2) } : {})
    };
}

function normalizeOwnedPet(value: unknown): OwnedPet | null {
    if (!value || typeof value !== "object") return null;
    const raw = value as Partial<OwnedPet> & { stats?: Partial<PetCombatStats> & { defense?: number; vitality?: number } };
    const species = typeof raw.speciesId === "string" ? PET_SPECIES_BY_ID.get(raw.speciesId) : undefined;
    if (!species || typeof raw.id !== "string" || !/^\d{17,21}$/.test(String(raw.userId))
        || !Number.isSafeInteger(raw.hatchedAt) || typeof raw.name !== "string") return null;
    const defaults = createOwnedPet(String(raw.userId), species, raw.hatchedAt, Number(raw.generation) || 0);
    const oldStats = (raw.stats || {}) as Partial<PetCombatStats> & { defense?: number; vitality?: number };
    return {
        ...defaults,
        id: raw.id,
        sex: getPetSex({ id: raw.id, sex: raw.sex }),
        name: raw.name,
        xp: Number.isFinite(raw.xp) ? Math.max(0, Number(raw.xp)) : 0,
        bredAt: Number.isSafeInteger(raw.bredAt) ? Number(raw.bredAt) : 0,
        stats: {
            attack: Number.isFinite(oldStats.attack) ? Number(oldStats.attack) : defaults.stats.attack,
            stamina: Number.isFinite(oldStats.stamina) ? Number(oldStats.stamina) : defaults.stats.stamina,
            speed: Number.isFinite(oldStats.speed) ? Number(oldStats.speed) : defaults.stats.speed,
            health: Number.isFinite(oldStats.health) ? Number(oldStats.health)
                : Number.isFinite(oldStats.vitality) ? Math.round(Number(oldStats.vitality) * 2.4 + 80) : defaults.stats.health,
            armor: Number.isFinite(oldStats.armor) ? Number(oldStats.armor)
                : Number.isFinite(oldStats.defense) ? Number(oldStats.defense) : defaults.stats.armor
        },
        element: raw.element || species.element,
        abilityId: typeof raw.abilityId === "string" && PET_ABILITIES.some(ability => ability.id === raw.abilityId)
            ? raw.abilityId : defaults.abilityId,
        traits: Array.isArray(raw.traits) ? raw.traits.filter((trait): trait is string => typeof trait === "string").slice(0, 6) : defaults.traits,
        phenotype: raw.phenotype ? {
            ...defaults.phenotype,
            ...raw.phenotype
        } : defaults.phenotype,
        lineage: raw.lineage ? {
            parentOneId: raw.lineage.parentOneId || null,
            parentTwoId: raw.lineage.parentTwoId || null,
            speciesIds: Array.isArray(raw.lineage.speciesIds) ? raw.lineage.speciesIds.filter(id => PET_SPECIES_BY_ID.has(id)).slice(0, 4) : [species.id],
            ...(Array.isArray(raw.lineage.ancestors) ? { ancestors: normalizeAncestors(raw.lineage.ancestors) } : {})
        } : defaults.lineage,
        training: raw.training ? {
            chatXp: Math.max(0, Number(raw.training.chatXp) || 0),
            voiceXp: Math.max(0, Number(raw.training.voiceXp) || 0),
            battles: Math.max(0, Math.floor(Number(raw.training.battles) || 0)),
            wins: Math.max(0, Math.floor(Number(raw.training.wins) || 0)),
            streak: Math.max(0, Math.floor(Number(raw.training.streak) || 0)),
            lastTrainingDay: typeof raw.training.lastTrainingDay === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw.training.lastTrainingDay)
                ? raw.training.lastTrainingDay : null
        } : defaults.training,
        battleCooldownUntil: Number.isFinite(raw.battleCooldownUntil) ? Math.max(0, Number(raw.battleCooldownUntil)) : 0,
        mutationCount: Math.max(0, Math.floor(Number(raw.mutationCount) || 0)),
        mutationLabel: typeof raw.mutationLabel === "string" ? raw.mutationLabel : null,
        mutationRecords: normalizeMutationRecords(raw.mutationRecords),
        cardStyleId: raw.cardStyleId === "automatic"
            || PET_CARD_STYLES.some(style => style.id === raw.cardStyleId)
            ? raw.cardStyleId : "automatic",
        cardEffectId: PET_CARD_EFFECTS.some(effect => effect.id === raw.cardEffectId)
            ? raw.cardEffectId : "adaptive",
        ...(raw.mutationLineage ? { mutationLineage: raw.mutationLineage } : {}),
        ...(raw.imprint ? { imprint: raw.imprint } : {})
    };
}

function normalizeAncestors(value: PetAncestor[]): PetAncestor[] {
    return value.filter(ancestor => ancestor && typeof ancestor.id === "string" && typeof ancestor.name === "string"
        && PET_SPECIES_BY_ID.has(ancestor.speciesId) && Array.isArray(ancestor.parentIds))
        .map(ancestor => ({
            id: ancestor.id, name: ancestor.name, speciesId: ancestor.speciesId,
            parentIds: ancestor.parentIds.filter(id => typeof id === "string").slice(0, 2)
        }));
}

function normalizeGenetics(value: PetGenetics): PetGenetics {
    const element = value.element || "Arcane";
    const firstSpecies = value.parentSpeciesIds?.map(id => PET_SPECIES_BY_ID.get(id)).find(Boolean);
    const phenotype = value.phenotype || createPhenotype(element);
    const physicalAttributes = uniquePhysicalAttributes(phenotype.physicalAttributes || []);
    return {
        parentSpeciesIds: Array.isArray(value.parentSpeciesIds) ? value.parentSpeciesIds.filter(id => PET_SPECIES_BY_ID.has(id)).slice(0, 2) : [],
        element,
        stats: {
            attack: Math.max(1, Number(value.stats?.attack) || 1),
            stamina: Math.max(1, Number(value.stats?.stamina) || 1),
            speed: Math.max(1, Number(value.stats?.speed) || 1),
            health: Math.max(1, Number(value.stats?.health) || 1),
            armor: Math.max(1, Number(value.stats?.armor) || 1)
        },
        abilityId: PET_ABILITIES.some(ability => ability.id === value.abilityId) ? value.abilityId : abilityForElement(element).id,
        traits: Array.isArray(value.traits) ? value.traits.filter((trait): trait is string => typeof trait === "string").slice(0, 6) : [],
        phenotype: {
            ...phenotype,
            physicalAttributes: physicalAttributes.length
                ? physicalAttributes
                : firstSpecies ? getSpeciesNaturalPhysicalAttributes(firstSpecies) : []
        },
        mutationCount: Math.max(0, Math.floor(Number(value.mutationCount) || 0)),
        mutationLabel: typeof value.mutationLabel === "string" ? value.mutationLabel : null,
        mutationRecords: normalizeMutationRecords(value.mutationRecords),
        ...(value.mutationLineage ? { mutationLineage: value.mutationLineage } : {}),
        ...(Array.isArray(value.ancestors) ? { ancestors: normalizeAncestors(value.ancestors) } : {})
    };
}

export function createOwnedPet(userId: string, species: PetSpecies, now = Date.now(), generation = 0): OwnedPet {
    const raw = legacyCombatStats(species);
    const phenotype = createPhenotype(species.element);
    phenotype.physicalAttributes = getSpeciesNaturalPhysicalAttributes(species);
    if (species.theme === "infernal" && species.element === "Void") {
        phenotype.bodyTint = "#991b1b";
        phenotype.auraTint = "#ff9b45";
    }
    const id = randomUUID();
    return {
        id, sex: getPetSex({ id }), userId, speciesId: species.id, name: species.name,
        hatchedAt: now, xp: 0, bredAt: 0, generation,
        stats: raw,
        element: species.element,
        abilityId: species.illustration ? `ability_${species.id}` : abilityForElement(species.element).id,
        traits: [...new Set([
            PET_TRAITS[species.baseAttack % PET_TRAITS.length],
            PET_TRAITS[species.baseDefense % PET_TRAITS.length]
        ])],
        phenotype,
        lineage: { parentOneId: null, parentTwoId: null, speciesIds: [species.id] },
        training: { chatXp: 0, voiceXp: 0, battles: 0, wins: 0, streak: 0, lastTrainingDay: null },
        battleCooldownUntil: 0,
        mutationCount: 0,
        mutationLabel: null,
        mutationRecords: []
    };
}

export function applyWildEggGenetics(pet: OwnedPet, random: () => number = Math.random): void {
    const roll = random();
    const tier = roll < 0.0001 ? { multiplier: 50, level: 100 }
        : roll < 0.001 ? { multiplier: 10, level: 30 }
        : roll < 0.01 ? { multiplier: 3, level: 10 }
        : null;
    if (!tier) return;
    for (const key of Object.keys(pet.stats) as Array<keyof PetCombatStats>) {
        pet.stats[key] = Math.round(pet.stats[key] * tier.multiplier);
    }
    pet.xp = 250 * (tier.level - 1) ** 2;
}

export function legacyCombatStats(species: PetSpecies): PetCombatStats {
    return {
        attack: species.baseAttack,
        stamina: Math.round(45 + species.baseAttack * 0.35),
        speed: Math.round(40 + (species.baseAttack + species.baseVitality) * 0.25),
        health: Math.round(species.baseVitality * 2.4 + 80),
        armor: Math.round(species.baseDefense * 0.9)
    };
}

export function createPhenotype(element: PetElement): PetPhenotype {
    const colors: Record<PetElement, string[]> = {
        Ember: ["#f97316", "#ef4444"], Nature: ["#65a30d", "#22c55e"],
        Frost: ["#7dd3fc", "#e0f2fe"], Storm: ["#60a5fa", "#facc15"],
        Arcane: ["#a855f7", "#22d3ee"], Void: ["#7c3aed", "#111827"],
        Light: ["#fde68a", "#fef3c7"], Water: ["#38bdf8", "#14b8a6"]
    };
    const palette = colors[element];
    return {
        bodyTint: palette[0], auraTint: palette[1],
        markings: PET_MARKINGS[Math.floor(Math.random() * PET_MARKINGS.length)],
        crest: PET_CRESTS[Math.floor(Math.random() * PET_CRESTS.length)]
    };
}

export function breedPetGenetics(
    first: OwnedPet,
    second: OwnedPet,
    random: () => number = Math.random
): PetGenetics {
    const firstSpecies = PET_SPECIES_BY_ID.get(first.speciesId);
    const secondSpecies = PET_SPECIES_BY_ID.get(second.speciesId);
    if (!firstSpecies || !secondSpecies) throw new Error("Breeding parents use an unknown species.");
    if (getPetSex(first) === getPetSex(second)) throw new Error("Breeding requires one female and one male pet.");
    const mother = getPetSex(first) === "female" ? first : second;
    const father = mother === first ? second : first;
    let maternal = mutationTotal(mother);
    let paternal = mutationTotal(father);
    const inheritedElement = random() < 0.5 ? first.element : second.element;
    const firstAbility = getPetAbility(first.abilityId);
    const secondAbility = getPetAbility(second.abilityId);
    const inheritedAbility = random() < 0.5 ? firstAbility : secondAbility;
    const keys: Array<keyof PetCombatStats> = ["attack", "stamina", "speed", "health", "armor"];
    const stats = {} as PetCombatStats;
    for (const key of keys) {
        const inherited = random() < 0.55
            ? Math.max(first.stats[key], second.stats[key])
            : Math.min(first.stats[key], second.stats[key]);
        stats[key] = Math.max(1, inherited);
    }
    const traits = [...new Set([...first.traits, ...second.traits])].filter(() => random() < 0.5);
    if (!traits.length) {
        const available = [...first.traits, ...second.traits];
        if (available.length) traits.push(available[Math.floor(random() * available.length)]);
    }
    if (random() < 0.2) {
        traits.push(PET_TRAITS[Math.floor(random() * PET_TRAITS.length)]);
    }
    const ability = random() < 0.08
        ? abilityForElement(inheritedElement)
        : inheritedAbility;
    let mutationCount = Math.max(0, first.mutationCount || 0, second.mutationCount || 0);
    let mutationLabel: string | null = null;
    const inheritedMutationRecords = new Map<string, PetMutationRecord>();
    for (const record of [...first.mutationRecords || [], ...second.mutationRecords || []]) {
        inheritedMutationRecords.set(record.id, structuredClone(record));
    }
    const childGeneration = Math.max(first.generation, second.generation) + 1;
    const newMutationRecords: PetMutationRecord[] = [];
    const mutationRoll = random();
    if (mutationRoll < 0.16) {
        const mutationKey = keys[Math.floor(random() * keys.length)];
        const tier: { name: PetMutationTier; base: number; range: number } = mutationRoll < 0.001 ? { name: "quantum", base: 2, range: 1 }
            : mutationRoll < 0.01 ? { name: "overclock", base: 1.35, range: 0.25 }
            : { name: "standard", base: 1.1, range: 0.12 };
        const previousValue = stats[mutationKey];
        const multiplier = tier.base + random() * tier.range;
        stats[mutationKey] = Math.round(previousValue * multiplier);
        mutationCount++;
        const side: PetMutationSide = random() < 0.5 ? "maternal" : "paternal";
        if (side === "maternal") maternal++; else paternal++;
        newMutationRecords.push({
            id: randomUUID(),
            generation: childGeneration,
            stat: mutationKey,
            tier: tier.name,
            multiplier,
            side,
            twin: false,
            color: "#ff79d2",
            markings: "",
            crest: "",
            previousValue,
            nextValue: stats[mutationKey]
        });
        mutationLabel = `${tier.name} ${mutationKey} mutation +${mutationCount}`;
        if (random() < 0.06) {
            const secondMutation = keys[Math.floor(random() * keys.length)];
            const secondPreviousValue = stats[secondMutation];
            stats[secondMutation] = Math.round(secondPreviousValue * 1.08);
            mutationCount++;
            const twinSide: PetMutationSide = random() < 0.5 ? "maternal" : "paternal";
            if (twinSide === "maternal") maternal++; else paternal++;
            newMutationRecords.push({
                id: randomUUID(),
                generation: childGeneration,
                stat: secondMutation,
                tier: tier.name,
                multiplier: 1.08,
                side: twinSide,
                twin: true,
                color: "#54c9ff",
                markings: "",
                crest: "",
                previousValue: secondPreviousValue,
                nextValue: stats[secondMutation]
            });
            mutationLabel = `${tier.name} ${mutationKey} twin mutation +${mutationCount}`;
        }
    }
    const phenotype: PetPhenotype = {
        bodyTint: random() < 0.5 ? first.phenotype.bodyTint : second.phenotype.bodyTint,
        auraTint: random() < 0.5 ? first.phenotype.auraTint : second.phenotype.auraTint,
        markings: random() < 0.5 ? first.phenotype.markings : second.phenotype.markings,
        crest: random() < 0.5 ? first.phenotype.crest : second.phenotype.crest
    };
    if (mutationRoll < 0.16) {
        phenotype.markings = PET_MUTATION_MARKINGS[Math.floor(random() * PET_MUTATION_MARKINGS.length)];
        phenotype.crest = PET_MUTATION_CRESTS[Math.floor(random() * PET_MUTATION_CRESTS.length)];
        const colors = ["#ff3355", "#ff8c35", "#ffd54a", "#7dff75", "#2df5ce", "#54c9ff",
            "#8b8dff", "#d56bff", "#ff79d2", "#f7e9d1", "#64748b", "#37a981"];
        const color = colors[Math.floor(random() * colors.length)];
        if (random() < 0.5) phenotype.bodyTint = color;
        else phenotype.auraTint = color;
        for (const [index, record] of newMutationRecords.entries()) {
            record.color = index === 0 ? color : newMutationRecords[0]?.color || color;
            record.markings = phenotype.markings;
            record.crest = phenotype.crest;
        }
    }
    phenotype.physicalAttributes = inheritPhysicalAttributes(first, second, random);
    if (mutationRoll < 0.16) {
        const unused = PET_PHYSICAL_ATTRIBUTES.filter(attribute => !phenotype.physicalAttributes!.includes(attribute.id));
        if (unused.length) {
            const mutation = unused[Math.floor(random() * unused.length)].id;
            phenotype.physicalAttributes = uniquePhysicalAttributes([...phenotype.physicalAttributes!.slice(0, 4), mutation]);
        }
    }
    const ancestors = new Map<string, PetAncestor>();
    for (const parent of [first, second]) {
        for (const ancestor of parent.lineage.ancestors || []) {
            if (ancestor.id === parent.lineage.parentOneId || ancestor.id === parent.lineage.parentTwoId) ancestors.set(ancestor.id, ancestor);
        }
        ancestors.set(parent.id, {
            id: parent.id, name: parent.name, speciesId: parent.speciesId,
            parentIds: [parent.lineage.parentOneId, parent.lineage.parentTwoId].filter((id): id is string => Boolean(id))
        });
    }
    return {
        parentSpeciesIds: [...new Set([first.speciesId, second.speciesId])],
        element: inheritedElement,
        stats,
        abilityId: ability.id,
        traits: [...new Set(traits)].slice(0, 5),
        phenotype,
        mutationCount,
        mutationLabel,
        mutationRecords: [...inheritedMutationRecords.values(), ...newMutationRecords],
        mutationLineage: { maternal: maternal.toString(), paternal: paternal.toString() },
        ancestors: [...ancestors.values()]
    };
}

export function createBredPet(
    userId: string,
    baseSpecies: PetSpecies,
    genetics: PetGenetics,
    firstParentId: string,
    secondParentId: string,
    generation: number,
    now = Date.now()
): OwnedPet {
    const pet = createOwnedPet(userId, baseSpecies, now, generation);
    const prefix = genetics.phenotype.markings.split(" ")[0];
    pet.name = `${prefix} ${baseSpecies.name}`.slice(0, 24);
    pet.element = genetics.element;
    pet.stats = structuredClone(genetics.stats);
    pet.abilityId = genetics.abilityId;
    pet.traits = [...genetics.traits];
    pet.phenotype = structuredClone(genetics.phenotype);
    pet.lineage = {
        parentOneId: firstParentId,
        parentTwoId: secondParentId,
        speciesIds: [...new Set(genetics.parentSpeciesIds)],
        ...(genetics.ancestors ? { ancestors: structuredClone(genetics.ancestors) } : {})
    };
    pet.mutationCount = genetics.mutationCount;
    pet.mutationLabel = genetics.mutationLabel;
    pet.mutationRecords = genetics.mutationRecords?.map(record => ({ ...record })) || [];
    if (genetics.mutationLineage) pet.mutationLineage = { ...genetics.mutationLineage };
    return pet;
}

export type PetBattleResult = {
    winner: OwnedPet;
    loser: OwnedPet;
    winnerIsFirst: boolean;
    rounds: number;
    log: string[];
};

export type PetBreedingStatForecast = {
    stat: keyof PetCombatStats;
    low: number;
    expected: number;
    high: number;
    mutationCeiling: number;
};
export type PetBreedingForecast = {
    generation: number;
    species: Array<{ id: string; name: string; rarity: PetRarity; chance: number }>;
    elements: Array<{ element: PetElement; chance: number }>;
    abilities: Array<{ id: string; name: string; chance: number }>;
    stats: PetBreedingStatForecast[];
    physicalGenes: Array<{ id: PetPhysicalAttributeId; name: string; chance: number }>;
    mutation: {
        anyChance: number;
        standardChance: number;
        overclockChance: number;
        quantumChance: number;
        twinChance: number;
    };
    valuation: { low: number; expected: number; high: number };
};

export function forecastPetBreeding(first: OwnedPet, second: OwnedPet, now = Date.now()): PetBreedingForecast {
    const firstSpecies = PET_SPECIES_BY_ID.get(first.speciesId);
    const secondSpecies = PET_SPECIES_BY_ID.get(second.speciesId);
    if (!firstSpecies || !secondSpecies) throw new Error("Breeding parents use an unknown species.");
    if (first.id === second.id) throw new Error("Choose two different pets.");
    if (getPetSex(first) === getPetSex(second)) throw new Error("Breeding requires one female and one male pet.");
    if (!canBreedPet(first, now) || !canBreedPet(second, now)) {
        throw new Error("Both parents must be mature and rested before a breeding forecast is available.");
    }
    const speciesOptions = new Map<string, { id: string; name: string; rarity: PetRarity; chance: number }>();
    for (const species of [firstSpecies, secondSpecies]) {
        const existing = speciesOptions.get(species.id);
        speciesOptions.set(species.id, {
            id: species.id,
            name: species.name,
            rarity: species.rarity,
            chance: (existing?.chance || 0) + 0.5
        });
    }
    const elementCounts = new Map<PetElement, number>();
    for (const element of [first.element, second.element]) {
        elementCounts.set(element, (elementCounts.get(element) || 0) + 0.5);
    }
    const abilityCounts = new Map<string, { id: string; name: string; chance: number }>();
    const addAbility = (id: string, chance: number) => {
        if (chance <= 0) return;
        const ability = getPetAbility(id);
        const existing = abilityCounts.get(ability.id);
        abilityCounts.set(ability.id, {
            id: ability.id,
            name: ability.name,
            chance: (existing?.chance || 0) + chance
        });
    };
    addAbility(first.abilityId, 0.46);
    addAbility(second.abilityId, 0.46);
    for (const [element, chance] of elementCounts) addAbility(abilityForElement(element).id, chance * 0.08);

    const keys: Array<keyof PetCombatStats> = ["attack", "stamina", "speed", "health", "armor"];
    const stats = keys.map(stat => {
        const low = Math.min(first.stats[stat], second.stats[stat]);
        const high = Math.max(first.stats[stat], second.stats[stat]);
        return {
            stat,
            low,
            expected: Math.round(high * 0.55 + low * 0.45),
            high,
            mutationCeiling: Math.round(high * 3)
        };
    });

    const firstGenes = getPetPhysicalAttributes(first);
    const secondGenes = getPetPhysicalAttributes(second);
    const allGenes = [...new Set([...firstGenes, ...secondGenes])];
    const physicalGenes = allGenes.map(id => {
        const attribute = PET_PHYSICAL_ATTRIBUTE_MAP.get(id)!;
        const firstHas = firstGenes.includes(id);
        const secondHas = secondGenes.includes(id);
        return { id, name: attribute.name, chance: firstHas && secondHas ? 1 : 0.65 };
    });

    const generation = Math.max(first.generation, second.generation) + 1;
    const mutationCount = Math.max(first.mutationCount || 0, second.mutationCount || 0);
    const syntheticValue = (
        species: PetSpecies,
        statMode: "low" | "expected" | "high"
    ) => {
        const synthetic: OwnedPet = {
            ...first,
            id: `forecast-${species.id}-${statMode}`,
            speciesId: species.id,
            hatchedAt: now,
            bredAt: 0,
            generation,
            xp: 0,
            stats: Object.fromEntries(stats.map(item => [item.stat, item[statMode]])) as PetCombatStats,
            element: first.element,
            abilityId: first.abilityId,
            traits: [...new Set([...first.traits, ...second.traits])].slice(0, 5),
            phenotype: {
                ...first.phenotype,
                physicalAttributes: [...firstGenes, ...secondGenes.filter(id => !firstGenes.includes(id))]
                    .filter(isPhysicalAttributeId)
                    .slice(0, 3)
            },
            lineage: { parentOneId: first.id, parentTwoId: second.id, speciesIds: [first.speciesId, second.speciesId] },
            training: { chatXp: 0, voiceXp: 0, battles: 0, wins: 0 },
            battleCooldownUntil: 0,
            mutationCount: statMode === "high" ? mutationCount + 2 : mutationCount,
            mutationLabel: statMode === "high" ? "Forecast mutation potential" : null,
            mutationRecords: [...first.mutationRecords || [], ...second.mutationRecords || []]
        };
        return getPetValuation(synthetic, now);
    };
    const expectedValues = [...speciesOptions.values()].map(species =>
        syntheticValue(PET_SPECIES_BY_ID.get(species.id)!, "expected") * species.chance
    );
    const lowValues = [...speciesOptions.values()].map(species =>
        syntheticValue(PET_SPECIES_BY_ID.get(species.id)!, "low") * species.chance
    );
    const highValues = [...speciesOptions.values()].map(species =>
        syntheticValue(PET_SPECIES_BY_ID.get(species.id)!, "high") * species.chance
    );
    return {
        generation,
        species: [...speciesOptions.values()],
        elements: [...elementCounts.entries()].map(([element, chance]) => ({ element, chance })),
        abilities: [...abilityCounts.values()].sort((left, right) => right.chance - left.chance),
        stats,
        physicalGenes,
        mutation: {
            anyChance: 0.16,
            standardChance: 0.15,
            overclockChance: 0.009,
            quantumChance: 0.001,
            twinChance: 0.16 * 0.06
        },
        valuation: {
            low: Math.round(lowValues.reduce((sum, value) => sum + value, 0)),
            expected: Math.round(expectedValues.reduce((sum, value) => sum + value, 0)),
            high: Math.round(highValues.reduce((sum, value) => sum + value, 0))
        }
    };
}

const PET_ELEMENT_ADVANTAGE: Partial<Record<PetElement, PetElement>> = {
    Ember: "Nature", Nature: "Water", Water: "Ember",
    Storm: "Water", Frost: "Storm", Arcane: "Void", Void: "Light", Light: "Arcane"
};

export function simulatePetBattle(
    first: OwnedPet,
    second: OwnedPet,
    random: () => number = Math.random,
    now = Date.now()
): PetBattleResult {
    const firstBase = getPetBattleStats(first, now);
    const secondBase = getPetBattleStats(second, now);
    const fighter = (pet: OwnedPet, base: PetCombatStats & { power: number }) => ({
        pet,
        hp: Math.max(100, base.health),
        stamina: Math.max(30, base.stamina),
        maxStamina: Math.max(30, base.stamina),
        armor: base.armor,
        speed: base.speed,
        attack: base.attack,
        abilityUsed: false,
        temporaryArmor: 0
    });
    const a = fighter(first, firstBase);
    const b = fighter(second, secondBase);
    const log: string[] = [];
    let attacker = a.speed + random() * 20 >= b.speed + random() * 20 ? a : b;
    let defender = attacker === a ? b : a;
    let rounds = 0;
    for (; rounds < 24 && a.hp > 0 && b.hp > 0; rounds++) {
        if (attacker.stamina < 12) attacker.stamina = Math.min(attacker.maxStamina, attacker.stamina + 18);
        const ability = getPetAbility(attacker.pet.abilityId);
        const attackingElement = attacker.pet.element;
        const defendingElement = defender.pet.element;
        const elementalMultiplier = PET_ELEMENT_ADVANTAGE[attackingElement] === defendingElement ? 1.18
            : PET_ELEMENT_ADVANTAGE[defendingElement] === attackingElement ? 0.86 : 1;
        let damageMultiplier = 0.86 + random() * 0.28;
        const criticalChance = Math.min(0.32, attacker.speed / 500);
        const critical = random() < criticalChance;
        if (critical) damageMultiplier *= 1.5;

        let usedAbilityThisTurn = false;
        if (!attacker.abilityUsed && (rounds === 4 || attacker.hp < 80)) {
            attacker.abilityUsed = true;
            usedAbilityThisTurn = true;
            if (ability.trigger === "heal") {
                const healed = Math.round(35 * ability.power);
                attacker.hp += healed;
                attacker.temporaryArmor += Math.round(20 * ability.power);
                log.push(`Turn ${rounds + 1}: ${attacker.pet.name} used ${ability.name} and restored ${healed} health.`);
                [attacker, defender] = [defender, attacker];
                continue;
            }
            if (ability.trigger === "guard") {
                attacker.temporaryArmor += Math.round(45 * ability.power);
                attacker.stamina = Math.min(attacker.maxStamina, attacker.stamina + 18);
                log.push(`Turn ${rounds + 1}: ${attacker.pet.name} used ${ability.name}, reinforcing armor.`);
            } else if (ability.trigger === "haste") {
                attacker.speed += Math.round(30 * ability.power);
                damageMultiplier *= 1.12;
                log.push(`Turn ${rounds + 1}: ${attacker.pet.name} triggered ${ability.name}.`);
            } else {
                damageMultiplier *= ability.power;
                log.push(`Turn ${rounds + 1}: ${attacker.pet.name} unleashed ${ability.name}.`);
            }
        }

        const attack = attacker.attack * damageMultiplier * elementalMultiplier;
        const mitigation = Math.min(0.72, (defender.armor + defender.temporaryArmor) / Math.max(1, defender.armor + 220));
        let damage = Math.max(8, Math.round(attack * (1 - mitigation)));
        if (ability.trigger === "drain" && usedAbilityThisTurn) {
            const drain = Math.max(6, Math.round(damage * 0.25));
            attacker.hp += drain;
            log.push(`Turn ${rounds + 1}: ${attacker.pet.name} drained ${drain} health.`);
        }
        defender.hp = Math.max(0, defender.hp - damage);
        attacker.stamina = Math.max(0, attacker.stamina - 12);
        log.push(`Turn ${rounds + 1}: ${attacker.pet.name} dealt ${damage}${critical ? " critical" : ""} damage${elementalMultiplier > 1 ? " with an elemental advantage" : ""}. ${defender.pet.name} has ${defender.hp} health left.`);
        if (defender.hp <= 0) break;
        defender.temporaryArmor = Math.max(0, defender.temporaryArmor - 8);
        [attacker, defender] = [defender, attacker];
    }
    const winnerIsFirst = a.hp > b.hp;
    const winner = winnerIsFirst ? first : second;
    const loser = winnerIsFirst ? second : first;
    if (!log.some(line => line.includes("defeated"))) log.push(`${winner.name} wins the duel.`);
    return { winner, loser, winnerIsFirst, rounds: rounds + 1, log: log.slice(-30) };
}

function isBattle(value: unknown): value is PetBattle {
    if (!value || typeof value !== "object") return false;
    const battle = value as PetBattle;
    return typeof battle.id === "string" && /^\d{17,21}$/.test(battle.challengerId)
        && /^\d{17,21}$/.test(battle.defenderId) && Array.isArray(battle.log)
        && ["pending", "completed", "declined", "expired"].includes(battle.status);
}

function isPetTrade(value: unknown): value is PetTradeOffer {
    if (!value || typeof value !== "object") return false;
    const trade = value as PetTradeOffer;
    return typeof trade.id === "string" && typeof trade.guildId === "string"
        && /^\d{17,21}$/.test(trade.sellerId) && /^\d{17,21}$/.test(trade.buyerId)
        && typeof trade.petId === "string" && Number.isSafeInteger(trade.price) && trade.price >= 0
        && ["pending", "completed", "declined", "cancelled", "expired"].includes(trade.status);
}
