export type PromotionQuestion = {
    id: string;
    prompt: string;
    options: string[];
    answerIndex: number;
};
export type PromotionVersion = { id: number; label: string; questions: PromotionQuestion[] };

type GameFact = {
    title: string;
    developer: string;
    year: string;
    protagonist: string;
    setting: string;
    genre: string;
};

const GAMES: readonly GameFact[] = [
    { title: "Minecraft", developer: "Mojang Studios", year: "2011", protagonist: "Steve or Alex", setting: "the Overworld", genre: "sandbox survival" },
    { title: "Grand Theft Auto V", developer: "Rockstar North", year: "2013", protagonist: "Michael, Franklin, or Trevor", setting: "Los Santos", genre: "open-world action-adventure" },
    { title: "Red Dead Redemption 2", developer: "Rockstar Games", year: "2018", protagonist: "Arthur Morgan", setting: "the American frontier", genre: "open-world action-adventure" },
    { title: "The Witcher 3: Wild Hunt", developer: "CD Projekt Red", year: "2015", protagonist: "Geralt of Rivia", setting: "the Continent", genre: "role-playing game" },
    { title: "The Legend of Zelda: Breath of the Wild", developer: "Nintendo EPD", year: "2017", protagonist: "Link", setting: "Hyrule", genre: "action-adventure" },
    { title: "Halo: Combat Evolved", developer: "Bungie", year: "2001", protagonist: "Master Chief", setting: "Installation 04", genre: "first-person shooter" },
    { title: "Half-Life 2", developer: "Valve", year: "2004", protagonist: "Gordon Freeman", setting: "City 17", genre: "first-person shooter" },
    { title: "Portal 2", developer: "Valve", year: "2011", protagonist: "Chell", setting: "Aperture Science", genre: "puzzle-platformer" },
    { title: "The Elder Scrolls V: Skyrim", developer: "Bethesda Game Studios", year: "2011", protagonist: "the Dragonborn", setting: "Skyrim", genre: "open-world role-playing game" },
    { title: "DOOM (2016)", developer: "id Software", year: "2016", protagonist: "the Doom Slayer", setting: "Mars and Hell", genre: "first-person shooter" },
    { title: "Cyberpunk 2077", developer: "CD Projekt Red", year: "2020", protagonist: "V", setting: "Night City", genre: "role-playing game" },
    { title: "Baldur's Gate 3", developer: "Larian Studios", year: "2023", protagonist: "a custom or origin character", setting: "the Forgotten Realms", genre: "role-playing game" },
    { title: "Mass Effect 2", developer: "BioWare", year: "2010", protagonist: "Commander Shepard", setting: "the Milky Way galaxy", genre: "action role-playing game" },
    { title: "Resident Evil 4 (2005)", developer: "Capcom", year: "2005", protagonist: "Leon S. Kennedy", setting: "a rural European region", genre: "survival horror" },
    { title: "Hollow Knight", developer: "Team Cherry", year: "2017", protagonist: "the Knight", setting: "Hallownest", genre: "metroidvania" },
    { title: "Stardew Valley", developer: "ConcernedApe", year: "2016", protagonist: "the player-created farmer", setting: "Pelican Town", genre: "farming simulation" },
    { title: "Super Mario Bros.", developer: "Nintendo", year: "1985", protagonist: "Mario", setting: "the Mushroom Kingdom", genre: "platformer" },
    { title: "Sonic the Hedgehog (1991)", developer: "Sonic Team", year: "1991", protagonist: "Sonic", setting: "South Island", genre: "platformer" },
    { title: "Final Fantasy VII", developer: "Square", year: "1997", protagonist: "Cloud Strife", setting: "Gaia", genre: "role-playing game" },
    { title: "Persona 5", developer: "Atlus P-Studio", year: "2016", protagonist: "Joker", setting: "Tokyo", genre: "Japanese role-playing game" },
    { title: "Dark Souls", developer: "FromSoftware", year: "2011", protagonist: "the Chosen Undead", setting: "Lordran", genre: "action role-playing game" },
    { title: "Bloodborne", developer: "FromSoftware", year: "2015", protagonist: "the Hunter", setting: "Yharnam", genre: "action role-playing game" },
    { title: "Sekiro: Shadows Die Twice", developer: "FromSoftware", year: "2019", protagonist: "Wolf", setting: "Ashina", genre: "action-adventure" },
    { title: "Fallout: New Vegas", developer: "Obsidian Entertainment", year: "2010", protagonist: "the Courier", setting: "the Mojave Wasteland", genre: "role-playing game" },
    { title: "God of War (2018)", developer: "Santa Monica Studio", year: "2018", protagonist: "Kratos", setting: "the Norse realms", genre: "action-adventure" },
    { title: "Hades", developer: "Supergiant Games", year: "2020", protagonist: "Zagreus", setting: "the Underworld", genre: "action roguelike" },
    { title: "Celeste", developer: "Maddy Makes Games", year: "2018", protagonist: "Madeline", setting: "Celeste Mountain", genre: "platformer" },
    { title: "Control", developer: "Remedy Entertainment", year: "2019", protagonist: "Jesse Faden", setting: "the Oldest House", genre: "action-adventure" },
    { title: "Marvel's Spider-Man", developer: "Insomniac Games", year: "2018", protagonist: "Peter Parker", setting: "New York City", genre: "action-adventure" },
    { title: "Metroid Prime", developer: "Retro Studios", year: "2002", protagonist: "Samus Aran", setting: "Tallon IV", genre: "first-person action-adventure" }
];

type FactField = "developer" | "year" | "protagonist" | "setting" | "genre";
const FIELDS: readonly FactField[] = ["developer", "year", "protagonist", "setting", "genre"];
const VERSION_LABELS = ["Studios", "Release Years", "Protagonists", "Worlds", "Genres"] as const;

function prompt(game: GameFact, field: FactField): string {
    switch (field) {
        case "developer": return `Which studio developed ${game.title}?`;
        case "year": return `In which year was ${game.title} officially or fully released?`;
        case "protagonist": return `Who is the playable main protagonist or primary player identity in ${game.title}?`;
        case "setting": return `Which location or world is a primary setting of ${game.title}?`;
        case "genre": return `Which genre best describes ${game.title}?`;
    }
}

function optionsFor(field: FactField, gameIndex: number): { options: string[]; answerIndex: number } {
    const correct = GAMES[gameIndex][field];
    const pool = [...new Set(GAMES.map(game => game[field]).filter(value => value !== correct))];
    const unique: string[] = [];
    let offset = 0;
    while (unique.length < 3) {
        const candidate = pool[(gameIndex * 7 + 3 + offset * 5) % pool.length];
        if (!unique.includes(candidate)) unique.push(candidate);
        offset++;
    }
    const values = unique.slice(0, 3);
    const answerIndex = (gameIndex + FIELDS.indexOf(field)) % 4;
    values.splice(answerIndex, 0, correct);
    return { options: values, answerIndex };
}

export const PROMOTION_VERSIONS: readonly PromotionVersion[] = FIELDS.map((field, versionIndex) => ({
    id: versionIndex + 1,
    label: `Version ${versionIndex + 1} • ${VERSION_LABELS[versionIndex]}`,
    questions: GAMES.map((game, gameIndex) => {
        const { options, answerIndex } = optionsFor(field, gameIndex);
        return {
            id: `v${versionIndex + 1}-q${gameIndex + 1}`,
            prompt: prompt(game, field),
            options,
            answerIndex
        };
    })
}));

export function getPromotionVersion(versionId: number): PromotionVersion {
    const version = PROMOTION_VERSIONS.find(item => item.id === versionId);
    if (!version) throw new Error("That promotion test version is unavailable.");
    return version;
}

export function scorePromotionAnswers(versionId: number, answers: readonly (number | null)[]): {
    score: number;
    total: number;
    qualified: boolean;
} {
    const version = getPromotionVersion(versionId);
    if (answers.length !== version.questions.length) throw new Error("The promotion test answer set is incomplete.");
    const score = version.questions.reduce((total, question, index) =>
        total + (answers[index] === question.answerIndex ? 1 : 0), 0);
    return { score, total: version.questions.length, qualified: score >= 25 };
}
