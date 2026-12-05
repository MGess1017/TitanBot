import { randomUUID } from "node:crypto";

export const PET_SCHEMA_VERSION = 2;
export const PET_STAGE_MS = 24 * 60 * 60 * 1000;
export const PET_BREED_AGE_MS = 3 * PET_STAGE_MS;
export const PET_ELDER_AGE_MS = 7 * PET_STAGE_MS;
export const PET_EGG_DROP_CHANCE = 0.00025;
export const PET_EGG_HATCH_SURVIVAL = 0.92;

export const PET_RARITIES = ["common", "uncommon", "rare", "epic", "legendary", "mythic"] as const;
export type PetRarity = typeof PET_RARITIES[number];
export type PetStage = "egg" | "baby" | "juvenile" | "adult" | "elder";
export type PetElement = "Ember" | "Nature" | "Frost" | "Storm" | "Arcane" | "Void" | "Light" | "Water";
export type PetCombatStats = {
    attack: number;
    stamina: number;
    speed: number;
    health: number;
    armor: number;
};
export type PetTraining = {
    chatXp: number;
    voiceXp: number;
    battles: number;
    wins: number;
};
export type PetPhenotype = {
    bodyTint: string;
    auraTint: string;
    markings: string;
    crest: string;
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
    lineage: { parentOneId: string | null; parentTwoId: string | null; speciesIds: string[] };
    training: PetTraining;
    battleCooldownUntil: number;
    mutationCount: number;
    mutationLabel: string | null;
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
    common: 1, uncommon: 1.8, rare: 3.8, epic: 9, legendary: 24, mythic: 75
};
const RARITY_WEIGHT: Record<PetRarity, number> = {
    common: 45, uncommon: 28, rare: 16, epic: 7, legendary: 3.2, mythic: 0.8
};
const RARITY_ACCENT: Record<PetRarity, string> = {
    common: "#94a3b8", uncommon: "#34d399", rare: "#38bdf8",
    epic: "#a855f7", legendary: "#f59e0b", mythic: "#f43f5e"
};
export const PET_ABILITIES: readonly PetAbility[] = [
    { id: "solar_flare", name: "Solar Flare", element: "Ember", description: "A blazing burst that ignores part of armor.", trigger: "burst", power: 1.55 },
    { id: "briar_shell", name: "Briar Shell", element: "Nature", description: "Raises armor and returns a thorn pulse.", trigger: "guard", power: 1.4 },
    { id: "glacier_lock", name: "Glacier Lock", element: "Frost", description: "Slows the opponent and hardens armor.", trigger: "guard", power: 1.35 },
    { id: "chain_lightning", name: "Chain Lightning", element: "Storm", description: "A fast strike with exceptional critical potential.", trigger: "haste", power: 1.48 },
    { id: "rune_surge", name: "Rune Surge", element: "Arcane", description: "Converts stamina into a powerful arcane hit.", trigger: "burst", power: 1.6 },
    { id: "void_siphon", name: "Void Siphon", element: "Void", description: "Deals damage and steals health from the target.", trigger: "drain", power: 1.3 },
    { id: "radiant_mend", name: "Radiant Mend", element: "Light", description: "Restores health and grants a radiant shield.", trigger: "heal", power: 1.42 },
    { id: "tidal_barrier", name: "Tidal Barrier", element: "Water", description: "Restores stamina and greatly boosts armor.", trigger: "guard", power: 1.38 }
];
export const PET_TRAITS = [
    "Quickstrike", "Ironhide", "Endless Spark", "Nightstalker", "Heartwood",
    "Frostblood", "Stormborn", "Runebound", "Lucky Star", "Voidmarked",
    "Sunkeeper", "Waveheart", "Alpha Bond", "Duelist", "Guardian"
] as const;
export const PET_MARKINGS = ["Stripes", "Runes", "Speckles", "Halo Rings", "Flame Veins", "Crystal Scales", "Star Freckles"] as const;
export const PET_CRESTS = ["Crown", "Horns", "Feather Crest", "Spines", "Halo", "Fins", "Crystal Horn"] as const;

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
    }))
];
export const PET_SPECIES_BY_ID = new Map(PET_SPECIES.map(species => [species.id, species]));

export function getPetRarityAccent(rarity: PetRarity): string {
    return RARITY_ACCENT[rarity];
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

export function getPetBattleStats(pet: OwnedPet, now = Date.now()): PetCombatStats & { power: number } {
    const species = PET_SPECIES_BY_ID.get(pet.speciesId);
    if (!species) throw new Error(`Unknown pet species ${pet.speciesId}.`);
    const level = getPetLevel(pet);
    const stageScale = { baby: 0.45, juvenile: 0.72, adult: 1, elder: 1.18, egg: 0 }[getPetStage(pet, now)];
    const generationBonus = Math.min(0.35, pet.generation * 0.025);
    const training = pet.training || { chatXp: 0, voiceXp: 0, battles: 0, wins: 0 };
    const activityBond = Math.min(0.6, Math.log10(1 + training.chatXp + training.voiceXp * 2) / 8);
    const traitScale = getTraitBonus(pet.traits || []);
    const scale = stageScale * (1 + Math.min(0.8, (level - 1) * 0.025) + generationBonus + activityBond);
    const attack = Math.round(pet.stats.attack * scale * traitScale.attack);
    const stamina = Math.round((pet.stats.stamina + 15) * scale * traitScale.stamina);
    const speed = Math.round((pet.stats.speed + 15) * scale * traitScale.speed);
    const health = Math.round((pet.stats.health + 40) * scale * traitScale.health);
    const armor = Math.round(pet.stats.armor * scale * traitScale.armor);
    return { attack, stamina, speed, health, armor, power: attack + speed + Math.round(health * 0.8 + armor * 0.65 + stamina * 0.35) };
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
    const eggs = Array.isArray(value.eggs) ? value.eggs.map(normalizeEgg).filter((egg): egg is PetEgg => Boolean(egg)).slice(-10_000) : [];
    const pets = Array.isArray(value.pets) ? value.pets.map(normalizeOwnedPet).filter((pet): pet is OwnedPet => Boolean(pet)).slice(-50_000) : [];
    const battles = Array.isArray(value.battles) ? value.battles.filter(isBattle).slice(-2_000) : [];
    const trades = Array.isArray(value.trades) ? value.trades.filter(isPetTrade).slice(-2_000) : [];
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
            speciesIds: Array.isArray(raw.lineage.speciesIds) ? raw.lineage.speciesIds.filter(id => PET_SPECIES_BY_ID.has(id)).slice(0, 4) : [species.id]
        } : defaults.lineage,
        training: raw.training ? {
            chatXp: Math.max(0, Number(raw.training.chatXp) || 0),
            voiceXp: Math.max(0, Number(raw.training.voiceXp) || 0),
            battles: Math.max(0, Math.floor(Number(raw.training.battles) || 0)),
            wins: Math.max(0, Math.floor(Number(raw.training.wins) || 0))
        } : defaults.training,
        battleCooldownUntil: Number.isFinite(raw.battleCooldownUntil) ? Math.max(0, Number(raw.battleCooldownUntil)) : 0,
        mutationCount: Math.max(0, Math.floor(Number(raw.mutationCount) || 0)),
        mutationLabel: typeof raw.mutationLabel === "string" ? raw.mutationLabel : null
    };
}

function normalizeGenetics(value: PetGenetics): PetGenetics {
    const element = value.element || "Arcane";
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
        phenotype: value.phenotype || createPhenotype(element),
        mutationCount: Math.max(0, Math.floor(Number(value.mutationCount) || 0)),
        mutationLabel: typeof value.mutationLabel === "string" ? value.mutationLabel : null
    };
}

export function createOwnedPet(userId: string, species: PetSpecies, now = Date.now(), generation = 0): OwnedPet {
    const raw = legacyCombatStats(species);
    return {
        id: randomUUID(), userId, speciesId: species.id, name: species.name,
        hatchedAt: now, xp: 0, bredAt: 0, generation,
        stats: raw,
        element: species.element,
        abilityId: abilityForElement(species.element).id,
        traits: [...new Set([
            PET_TRAITS[species.baseAttack % PET_TRAITS.length],
            PET_TRAITS[species.baseDefense % PET_TRAITS.length]
        ])],
        phenotype: createPhenotype(species.element),
        lineage: { parentOneId: null, parentTwoId: null, speciesIds: [species.id] },
        training: { chatXp: 0, voiceXp: 0, battles: 0, wins: 0 },
        battleCooldownUntil: 0,
        mutationCount: 0,
        mutationLabel: null
    };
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
    const inheritedElement = random() < 0.5 ? first.element : second.element;
    const firstAbility = getPetAbility(first.abilityId);
    const secondAbility = getPetAbility(second.abilityId);
    const inheritedAbility = random() < 0.5 ? firstAbility : secondAbility;
    const keys: Array<keyof PetCombatStats> = ["attack", "stamina", "speed", "health", "armor"];
    const stats = {} as PetCombatStats;
    for (const key of keys) {
        const average = (first.stats[key] + second.stats[key]) / 2;
        const variance = 0.88 + random() * 0.24;
        stats[key] = Math.round(Math.max(20, average * variance));
    }
    const traits = [...new Set([
        first.traits[Math.floor(random() * first.traits.length)],
        second.traits[Math.floor(random() * second.traits.length)]
    ].filter((trait): trait is string => Boolean(trait)))];
    if (random() < 0.2) {
        traits.push(PET_TRAITS[Math.floor(random() * PET_TRAITS.length)]);
    }
    const phenotypes = random() < 0.5 ? first.phenotype : second.phenotype;
    const accentColors = [first.phenotype.auraTint, second.phenotype.auraTint];
    const ability = random() < 0.08
        ? abilityForElement(inheritedElement)
        : inheritedAbility;
    let mutationCount = Math.max(0, first.mutationCount || 0, second.mutationCount || 0);
    let mutationLabel: string | null = null;
    const mutationRoll = random();
    if (mutationRoll < 0.16) {
        const mutationKey = keys[Math.floor(random() * keys.length)];
        stats[mutationKey] = Math.round(stats[mutationKey] * (1.1 + random() * 0.12));
        mutationCount++;
        mutationLabel = `${mutationKey} mutation +${mutationCount}`;
        if (random() < 0.06) {
            const secondMutation = keys[Math.floor(random() * keys.length)];
            stats[secondMutation] = Math.round(stats[secondMutation] * 1.08);
            mutationCount++;
            mutationLabel = `twin mutation +${mutationCount}`;
        }
    }
    return {
        parentSpeciesIds: [...new Set([first.speciesId, second.speciesId])],
        element: inheritedElement,
        stats,
        abilityId: ability.id,
        traits: [...new Set(traits)].slice(0, 5),
        phenotype: {
            bodyTint: phenotypes.bodyTint,
            auraTint: accentColors[Math.floor(random() * accentColors.length)],
            markings: random() < 0.5 ? first.phenotype.markings : second.phenotype.markings,
            crest: random() < 0.5 ? first.phenotype.crest : second.phenotype.crest
        },
        mutationCount,
        mutationLabel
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
        speciesIds: [...new Set(genetics.parentSpeciesIds)]
    };
    pet.mutationCount = genetics.mutationCount;
    pet.mutationLabel = genetics.mutationLabel;
    return pet;
}

export type PetBattleResult = {
    winner: OwnedPet;
    loser: OwnedPet;
    winnerIsFirst: boolean;
    rounds: number;
    log: string[];
};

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
        stamina: Math.max(30, Math.min(150, base.stamina)),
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
        if (attacker.stamina < 12) attacker.stamina = Math.min(150, attacker.stamina + 18);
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
                attacker.stamina = Math.min(150, attacker.stamina + 18);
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
