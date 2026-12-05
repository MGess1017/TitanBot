import { randomUUID } from "node:crypto";

export const PET_SCHEMA_VERSION = 1;
export const PET_STAGE_MS = 24 * 60 * 60 * 1000;
export const PET_BREED_AGE_MS = 3 * PET_STAGE_MS;
export const PET_ELDER_AGE_MS = 7 * PET_STAGE_MS;
export const PET_EGG_DROP_CHANCE = 0.00025;
export const PET_EGG_HATCH_SURVIVAL = 0.92;

export const PET_RARITIES = ["common", "uncommon", "rare", "epic", "legendary", "mythic"] as const;
export type PetRarity = typeof PET_RARITIES[number];
export type PetStage = "egg" | "baby" | "juvenile" | "adult" | "elder";
export type PetElement = "Ember" | "Nature" | "Frost" | "Storm" | "Arcane" | "Void" | "Light" | "Water";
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
    stats: { attack: number; defense: number; vitality: number };
};
export type PetSnapshot = {
    schemaVersion: typeof PET_SCHEMA_VERSION;
    selectedPetIds: Record<string, string>;
    eggs: PetEgg[];
    pets: OwnedPet[];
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

export function getPetBattleStats(pet: OwnedPet, now = Date.now()): { attack: number; defense: number; vitality: number; power: number } {
    const species = PET_SPECIES_BY_ID.get(pet.speciesId);
    if (!species) throw new Error(`Unknown pet species ${pet.speciesId}.`);
    const level = getPetLevel(pet);
    const stageScale = { baby: 0.45, juvenile: 0.72, adult: 1, elder: 1.18, egg: 0 }[getPetStage(pet, now)];
    const generationBonus = Math.min(0.35, pet.generation * 0.025);
    const scale = stageScale * (1 + Math.min(0.8, (level - 1) * 0.025) + generationBonus);
    const attack = Math.round(pet.stats.attack * scale);
    const defense = Math.round(pet.stats.defense * scale);
    const vitality = Math.round(pet.stats.vitality * scale);
    return { attack, defense, vitality, power: attack + defense + Math.round(vitality * 1.25) };
}

export function getPetValuation(pet: OwnedPet, now = Date.now()): number {
    const species = PET_SPECIES_BY_ID.get(pet.speciesId);
    if (!species) return 0;
    const stageFactor = { baby: 1, juvenile: 1.8, adult: 4.5, elder: 9, egg: 0 }[getPetStage(pet, now)];
    const power = getPetBattleStats(pet, now).power;
    const days = Math.max(0, getPetAgeMs(pet, now) / PET_STAGE_MS);
    const agePremium = 1 + Math.min(8, Math.sqrt(days) / 2);
    const levelPremium = 1 + Math.min(5, (getPetLevel(pet) - 1) * 0.04);
    return Math.round((1_000 * RARITY_VALUE[species.rarity]) * stageFactor * agePremium * levelPremium * (1 + power / 1000) * (1 + pet.generation * 0.08));
}

export function canBreedPet(pet: OwnedPet, now = Date.now()): boolean {
    return getPetAgeMs(pet, now) >= PET_BREED_AGE_MS && now - pet.bredAt >= PET_STAGE_MS * 2;
}

export function defaultPetSnapshot(): PetSnapshot {
    return { schemaVersion: PET_SCHEMA_VERSION, selectedPetIds: {}, eggs: [], pets: [] };
}

export function normalizePetSnapshot(raw: unknown): PetSnapshot {
    const value = raw && typeof raw === "object" && !Array.isArray(raw)
        ? raw as Partial<PetSnapshot> : {};
    const selectedPetIds = value.selectedPetIds && typeof value.selectedPetIds === "object"
        ? Object.fromEntries(Object.entries(value.selectedPetIds)
            .filter(([userId, petId]) => /^\d{17,21}$/.test(userId) && typeof petId === "string"))
        : {};
    const eggs = Array.isArray(value.eggs) ? value.eggs.filter(isEgg).slice(-10_000) : [];
    const pets = Array.isArray(value.pets) ? value.pets.filter(isOwnedPet).slice(-50_000) : [];
    return { schemaVersion: PET_SCHEMA_VERSION, selectedPetIds, eggs, pets };
}

function isEgg(value: unknown): value is PetEgg {
    if (!value || typeof value !== "object") return false;
    const egg = value as PetEgg;
    return typeof egg.id === "string" && /^\d{17,21}$/.test(egg.userId)
        && PET_SPECIES_BY_ID.has(egg.speciesId) && Number.isSafeInteger(egg.discoveredAt)
        && Number.isFinite(egg.generation ?? 0);
}

function isOwnedPet(value: unknown): value is OwnedPet {
    if (!value || typeof value !== "object") return false;
    const pet = value as OwnedPet;
    return typeof pet.id === "string" && /^\d{17,21}$/.test(pet.userId)
        && PET_SPECIES_BY_ID.has(pet.speciesId) && typeof pet.name === "string"
        && Number.isSafeInteger(pet.hatchedAt) && Number.isFinite(pet.xp) && pet.xp >= 0
        && Number.isFinite(pet.generation) && Boolean(pet.stats)
        && ["attack", "defense", "vitality"].every(key => Number.isFinite(pet.stats[key as keyof OwnedPet["stats"]]));
}

export function createOwnedPet(userId: string, species: PetSpecies, now = Date.now(), generation = 0): OwnedPet {
    return {
        id: randomUUID(), userId, speciesId: species.id, name: species.name,
        hatchedAt: now, xp: 0, bredAt: 0, generation,
        stats: { attack: species.baseAttack, defense: species.baseDefense, vitality: species.baseVitality }
    };
}
