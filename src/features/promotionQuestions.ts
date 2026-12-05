export type PromotionQuestion = {
    id: string;
    prompt: string;
    options: string[];
    answerIndex: number;
};
export type PromotionVersion = { id: number; label: string; questions: PromotionQuestion[] };
type ManualQuestion = [prompt: string, correct: string, close: string, wrongOne: string, wrongTwo: string];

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

function manualVersion(id: number, label: string, questions: readonly ManualQuestion[]): PromotionVersion {
    if (questions.length !== 30) throw new Error(`${label} must contain exactly 30 questions.`);
    return {
        id,
        label: `Version ${id} • ${label}`,
        questions: questions.map(([prompt, correct, close, wrongOne, wrongTwo], index) => {
            const options = [correct, close, wrongOne, wrongTwo];
            const answerIndex = index % 4;
            options.splice(answerIndex, 0, options.shift()!);
            return { id: `v${id}-q${index + 1}`, prompt, options, answerIndex };
        })
    };
}

const MATH_QUESTIONS: readonly ManualQuestion[] = [
    ["What is 15% of 200?", "30", "20", "15", "300"],
    ["What is the area of a rectangle 8 units long and 5 units wide?", "40 square units", "26 square units", "13 square units", "80 square units"],
    ["Solve 3x + 7 = 28.", "x = 7", "x = 5", "x = 21", "x = 35"],
    ["What is 7 squared?", "49", "42", "14", "343"],
    ["What is the sum of the interior angles of a triangle in Euclidean geometry?", "180 degrees", "360 degrees", "90 degrees", "270 degrees"],
    ["Which fraction is equivalent to 0.75?", "3/4", "2/3", "3/5", "7/10"],
    ["What is 144 divided by 12?", "12", "11", "144", "24"],
    ["A right triangle has legs of 3 and 4 units. What is its hypotenuse?", "5 units", "6 units", "7 units", "12 units"],
    ["What is the least common multiple of 6 and 8?", "24", "12", "48", "2"],
    ["What is the greatest common factor of 28 and 42?", "14", "7", "21", "2"],
    ["What is 2 cubed?", "8", "6", "4", "16"],
    ["What is the mean of 4, 6, 8, and 10?", "7", "6", "8", "28"],
    ["What is the median of 2, 5, 8, 11, and 14?", "8", "5", "11", "7"],
    ["A fair six-sided die is rolled. What is the probability of rolling an even number?", "1/2", "1/3", "1/6", "2/3"],
    ["Convert 0.2 to a fraction in simplest form.", "1/5", "2/5", "1/2", "20/1"],
    ["What is the circumference of a circle with radius 4 using C = 2πr?", "8π", "4π", "16π", "2π"],
    ["How many degrees are in a full turn?", "360 degrees", "180 degrees", "90 degrees", "720 degrees"],
    ["Solve 5x - 10 = 15.", "x = 5", "x = 3", "x = 25", "x = 1"],
    ["What is the square root of 81?", "9", "8", "27", "18"],
    ["What is 3/8 written as a decimal?", "0.375", "0.38", "0.125", "0.875"],
    ["How many centimeters are in 2.5 meters?", "250 cm", "25 cm", "200 cm", "2,500 cm"],
    ["What is 18 minus negative 7?", "25", "11", "-25", "9"],
    ["What is the slope of the line y = 4x - 3?", "4", "-3", "3", "1/4"],
    ["What is 60 divided by 0.5?", "120", "30", "12", "300"],
    ["If an item costs $80 and is discounted by 25%, what is the sale price?", "$60", "$55", "$20", "$65"],
    ["A triangle has a base of 10 and a height of 6. What is its area?", "30 square units", "60 square units", "16 square units", "32 square units"],
    ["Which number is prime?", "29", "27", "39", "49"],
    ["What is the value of 2^5?", "32", "10", "25", "64"],
    ["What is the probability of drawing a red card from a standard 52-card deck?", "1/2", "13/52", "1/4", "1/13"],
    ["If a car travels 150 miles in 3 hours, what is its average speed?", "50 mph", "45 mph", "60 mph", "450 mph"]
];

const HISTORY_QUESTIONS: readonly ManualQuestion[] = [
    ["In what year was the Magna Carta sealed by King John of England?", "1215", "1217", "1066", "1492"],
    ["Which civilization built Machu Picchu?", "The Inca", "The Maya", "The Roman", "The Phoenician"],
    ["Who was the first U.S. president?", "George Washington", "Thomas Jefferson", "Abraham Lincoln", "John Adams"],
    ["The Renaissance began in which present-day country?", "Italy", "France", "England", "Spain"],
    ["In what year did the Berlin Wall fall?", "1989", "1991", "1975", "1985"],
    ["Which empire was ruled from Constantinople after 330 CE?", "The Byzantine Empire", "The Ottoman Empire", "The Mongol Empire", "The Aztec Empire"],
    ["Who wrote the Declaration of Independence's principal draft?", "Thomas Jefferson", "James Madison", "Benjamin Franklin", "George Mason"],
    ["Which battle ended Napoleon's rule as emperor in 1815?", "Waterloo", "Trafalgar", "Austerlitz", "Leipzig"],
    ["The Rosetta Stone helped scholars decipher which writing systems?", "Egyptian hieroglyphs and demotic", "Mayan glyphs and Aztec script", "Linear B and cuneiform", "Sanskrit and Aramaic"],
    ["Which event began in 1775 and led to U.S. independence?", "The American Revolutionary War", "The War of 1812", "The Mexican-American War", "The American Civil War"],
    ["Who was the first emperor of a unified China?", "Qin Shi Huang", "Kublai Khan", "Emperor Wu of Han", "Sun Yat-sen"],
    ["The Industrial Revolution began first in which country?", "Great Britain", "Germany", "United States", "Japan"],
    ["In what year did World War I begin?", "1914", "1917", "1939", "1905"],
    ["Who led the Haitian Revolution and helped establish independent Haiti?", "Toussaint Louverture", "Simón Bolívar", "Jean-Jacques Dessalines alone", "Napoleon Bonaparte"],
    ["Which ancient city was destroyed by Mount Vesuvius in 79 CE?", "Pompeii", "Carthage", "Troy", "Sparta"],
    ["The Treaty of Versailles formally ended which conflict?", "World War I", "World War II", "The Crimean War", "The Franco-Prussian War"],
    ["Who became South Africa's first Black president in 1994?", "Nelson Mandela", "Desmond Tutu", "Thabo Mbeki", "F. W. de Klerk"],
    ["Which civilization developed along the Indus River?", "The Indus Valley Civilization", "The Akkadian Empire", "The Olmec Civilization", "The Minoan Civilization"],
    ["In what year did the Soviet Union launch Sputnik 1?", "1957", "1961", "1949", "1969"],
    ["Which document limited the English monarch and influenced constitutional government in 1215?", "Magna Carta", "Bill of Rights 1689", "Petition of Right", "Domesday Book"],
    ["Who commanded the Allied invasion of Normandy on D-Day?", "Dwight D. Eisenhower", "Douglas MacArthur", "George Patton", "Omar Bradley alone"],
    ["Which empire conquered Constantinople in 1453?", "The Ottoman Empire", "The Mongol Empire", "The Byzantine Empire", "The Holy Roman Empire"],
    ["The Meiji Restoration began in which year?", "1868", "1853", "1912", "1945"],
    ["Who was the first woman to win a Nobel Prize?", "Marie Curie", "Rosalind Franklin", "Ada Lovelace", "Florence Nightingale"],
    ["The Silk Road primarily connected China with which wider region?", "The Mediterranean world", "Australia", "Sub-Saharan Africa only", "Northern Scandinavia only"],
    ["Which war ended with the Treaty of Paris in 1783?", "The American Revolutionary War", "The Seven Years' War", "The War of 1812", "The Napoleonic Wars"],
    ["Who issued the Emancipation Proclamation in 1863?", "Abraham Lincoln", "Andrew Johnson", "Ulysses S. Grant", "Frederick Douglass"],
    ["Which ancient Greek city-state is associated with direct democracy in the fifth century BCE?", "Athens", "Sparta", "Corinth", "Thebes"],
    ["What event caused the United States to enter World War II?", "Japan's attack on Pearl Harbor", "The invasion of Poland", "The fall of France", "The Battle of Britain"],
    ["In what year did humans first land on the Moon?", "1969", "1967", "1972", "1959"]
];

const GAME_VERSIONS: readonly PromotionVersion[] = FIELDS.map((field, versionIndex) => ({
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

export const PROMOTION_VERSIONS: readonly PromotionVersion[] = [
    ...GAME_VERSIONS,
    manualVersion(6, "Math Fundamentals", MATH_QUESTIONS),
    manualVersion(7, "World History", HISTORY_QUESTIONS)
];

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
