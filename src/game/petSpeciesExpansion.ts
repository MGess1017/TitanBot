import type { PetElement, PetRarity, PetSpecies, PetTheme } from "./pets";

export const EXPANDED_PET_FAMILIES = [
    "fox", "owl", "turtle", "dragon", "rabbit", "bear",
    "deer", "cat", "serpent", "beetle", "bat", "wolf", "phoenix",
    "shark", "seahorse", "jellyfish", "octopus", "beast"
] as const;
export type ExpandedPetFamily = typeof EXPANDED_PET_FAMILIES[number];

const ELEMENTS: ReadonlyArray<{ element: PetElement; prefix: string; rarity: PetRarity }> = [
    { element: "Ember", prefix: "Cinder", rarity: "uncommon" },
    { element: "Nature", prefix: "Bramble", rarity: "common" },
    { element: "Frost", prefix: "Rime", rarity: "uncommon" },
    { element: "Storm", prefix: "Thunder", rarity: "rare" },
    { element: "Arcane", prefix: "Rune", rarity: "epic" },
    { element: "Void", prefix: "Eclipse", rarity: "legendary" },
    { element: "Light", prefix: "Dawn", rarity: "rare" },
    { element: "Water", prefix: "Tide", rarity: "uncommon" }
];

const FAMILIES: ReadonlyArray<{ family: ExpandedPetFamily; name: string; attack: number; defense: number; vitality: number }> = [
    { family: "fox", name: "Foxling", attack: 58, defense: 40, vitality: 48 },
    { family: "owl", name: "Owlet", attack: 49, defense: 48, vitality: 45 },
    { family: "turtle", name: "Shellback", attack: 38, defense: 78, vitality: 70 },
    { family: "dragon", name: "Drake", attack: 75, defense: 58, vitality: 68 },
    { family: "rabbit", name: "Hare", attack: 48, defense: 42, vitality: 51 },
    { family: "bear", name: "Cub", attack: 65, defense: 63, vitality: 76 },
    { family: "deer", name: "Staglet", attack: 53, defense: 54, vitality: 65 },
    { family: "cat", name: "Prowler", attack: 68, defense: 42, vitality: 48 },
    { family: "serpent", name: "Serpent", attack: 70, defense: 48, vitality: 56 },
    { family: "beetle", name: "Beetle", attack: 45, defense: 82, vitality: 62 },
    { family: "bat", name: "Flutterbat", attack: 57, defense: 38, vitality: 46 },
    { family: "wolf", name: "Wolf", attack: 71, defense: 53, vitality: 60 }
];

const THEMED_FAMILIES: ReadonlyArray<{ family: ExpandedPetFamily; name: string; attack: number; defense: number; vitality: number }> = [
    ...FAMILIES.slice(0, 8),
    { family: "shark", name: "Shark", attack: 72, defense: 50, vitality: 60 },
    { family: "seahorse", name: "Seahorse", attack: 47, defense: 60, vitality: 52 },
    { family: "jellyfish", name: "Jelly", attack: 50, defense: 48, vitality: 64 },
    { family: "octopus", name: "Octopus", attack: 62, defense: 55, vitality: 65 }
];

const THEMES: ReadonlyArray<{
    theme: PetTheme; prefixes: readonly string[]; elements: readonly PetElement[]; description: string
}> = [
    { theme: "infernal", prefixes: ["Hellfire", "Ashwing", "Brimstone", "Infernal", "Emberhorn", "Cindermaw", "Dreadflame", "Sootfang", "Lavajaw", "Pyrecoil", "Soulfire", "Blazetentacle"],
        elements: ["Ember", "Void"], description: "an infernal beast from the burning depths" },
    { theme: "abyssal", prefixes: ["Reef", "Pearl", "Coral", "Leviathan", "Seafoam", "Tidal", "Kelp", "Lagoon", "Abyss", "Seaglass", "Moonwater", "Deepsea"],
        elements: ["Water", "Frost", "Arcane"], description: "an underwater creature from the luminous deep" },
    { theme: "ethereal", prefixes: ["Spirit", "Moonveil", "Dreamshell", "Starlight", "Wisp", "Astral", "Celestial", "Ghostlight", "Nebula", "Halo", "Spectral", "Ether"],
        elements: ["Light", "Arcane", "Void"], description: "an ethereal beast drifting between worlds" },
    { theme: "digital", prefixes: ["Byte", "Bitwing", "Firewall", "Datastream", "Pixel", "Mech", "Neon", "Glitch", "Cyber", "Circuit", "Holo", "Quantum"],
        elements: ["Storm", "Arcane", "Void"], description: "a computerized beast born in the neon network" },
    { theme: "fantasy", prefixes: ["Fey", "Enchanted", "Runeshell", "Elderwyrm", "Moonbloom", "Mythic", "Grove", "Spellbound", "Starfang", "Opal", "Dreamweaver", "Arcanetide"],
        elements: ["Nature", "Arcane", "Light", "Water"], description: "a magical beast from an enchanted realm" }
];
const THEMED_RARITIES: readonly PetRarity[] = [
    "common", "uncommon", "rare", "mythic", "common", "rare",
    "legendary", "epic", "epic", "uncommon", "rare", "uncommon"
];

export const ULTRA_RARE_ELEMENTAL_BEASTS: readonly PetSpecies[] = [
    {
        id: "pet_embermaw_beast", name: "Embermaw Beast", rarity: "ultra-rare",
        element: "Ember", bossPet: false, illustration: "beast",
        baseAttack: 164, baseDefense: 118, baseVitality: 152,
        description: "An ultra-rare Elemental Beast with a furnace heart and obsidian fangs."
    },
    {
        id: "pet_rootclaw_beast", name: "Rootclaw Beast", rarity: "ultra-rare",
        element: "Nature", bossPet: false, illustration: "beast",
        baseAttack: 148, baseDefense: 142, baseVitality: 174,
        description: "An ultra-rare Elemental Beast whose living armor regrows around every strike."
    },
    {
        id: "pet_rimefang_beast", name: "Rimefang Beast", rarity: "ultra-rare",
        element: "Frost", bossPet: false, illustration: "beast",
        baseAttack: 158, baseDefense: 128, baseVitality: 158,
        description: "An ultra-rare Elemental Beast sheathed in glacial armor and frozen light."
    },
    {
        id: "pet_tempesthorn_beast", name: "Tempesthorn Beast", rarity: "ultra-rare",
        element: "Storm", bossPet: false, illustration: "beast",
        baseAttack: 166, baseDefense: 116, baseVitality: 150,
        description: "An ultra-rare Elemental Beast that runs on thunder and leaves charged trails."
    },
    {
        id: "pet_runeheart_beast", name: "Runeheart Beast", rarity: "ultra-rare",
        element: "Arcane", bossPet: false, illustration: "beast",
        baseAttack: 170, baseDefense: 124, baseVitality: 164,
        description: "An ultra-rare Elemental Beast carrying a living rune engine beneath its hide."
    },
    {
        id: "pet_voidmaw_beast", name: "Voidmaw Beast", rarity: "ultra-rare",
        element: "Void", bossPet: false, illustration: "beast",
        baseAttack: 176, baseDefense: 126, baseVitality: 160,
        description: "An ultra-rare Elemental Beast born where matter and shadow collapse together."
    },
    {
        id: "pet_dawnmane_beast", name: "Dawnmane Beast", rarity: "ultra-rare",
        element: "Light", bossPet: false, illustration: "beast",
        baseAttack: 152, baseDefense: 136, baseVitality: 170,
        description: "An ultra-rare Elemental Beast crowned by a mane of radiant solar fire."
    },
    {
        id: "pet_tidebreaker_beast", name: "Tidebreaker Beast", rarity: "ultra-rare",
        element: "Water", bossPet: false, illustration: "beast",
        baseAttack: 156, baseDefense: 138, baseVitality: 178,
        description: "An ultra-rare Elemental Beast that commands the crushing force of the deep."
    }
];

export const EXPANDED_PET_SPECIES: readonly PetSpecies[] = [
    ...FAMILIES.flatMap(({ family, name, attack, defense, vitality }) =>
        ELEMENTS.map(({ element, prefix, rarity }, index): PetSpecies => ({
            id: `pet_${prefix.toLowerCase()}_${name.toLowerCase()}`,
            name: `${prefix} ${name}`,
            rarity, element, bossPet: false, illustration: family,
            baseAttack: attack + index * 2,
            baseDefense: defense + index,
            baseVitality: vitality + index,
            description: `A ${element.toLowerCase()}-aligned ${name.toLowerCase()} from the ${family} family.`
        }))),
    {
        id: "pet_astral_phoenix", name: "Astral Phoenix", rarity: "mythic",
        element: "Arcane", bossPet: false, illustration: "phoenix",
        baseAttack: 105, baseDefense: 70, baseVitality: 82,
        description: "A rare astral phoenix whose feathers shimmer with arcane light."
    },
    ...ULTRA_RARE_ELEMENTAL_BEASTS,
    ...THEMES.flatMap(({ theme, prefixes, elements, description }) =>
        THEMED_FAMILIES.map(({ family, name, attack, defense, vitality }, index): PetSpecies => ({
            id: `pet_${theme}_${family}`,
            name: `${prefixes[index]} ${name}`,
            rarity: THEMED_RARITIES[index],
            element: elements[index % elements.length],
            bossPet: false, illustration: family, theme,
            baseAttack: attack + index * 2,
            baseDefense: defense + index,
            baseVitality: vitality + index,
            description: `A ${elements[index % elements.length].toLowerCase()}-aligned companion, ${description}.`
        })))
];
