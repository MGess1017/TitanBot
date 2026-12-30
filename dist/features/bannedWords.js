"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.BannedWordStore = void 0;
exports.normalizeBannedWord = normalizeBannedWord;
exports.containsBannedWord = containsBannedWord;
const node_fs_1 = __importDefault(require("node:fs"));
const jsonPersistence_1 = require("../runtime/jsonPersistence");
const MAX_WORDS = 50;
const MAX_WORD_LENGTH = 64;
function normalizeBannedWord(value) {
    const word = value.normalize("NFKC").toLowerCase().trim().replace(/\s+/gu, " ");
    if (!word || word.length > MAX_WORD_LENGTH || !/[\p{L}\p{N}]/u.test(word) || /[\u0000-\u001f\u007f]/u.test(word)) {
        throw new Error(`Enter a word or phrase of 1-${MAX_WORD_LENGTH} characters.`);
    }
    return word;
}
function containsBannedWord(content, words) {
    const text = content.normalize("NFKC").toLowerCase().replace(/\s+/gu, " ");
    return words.some(word => {
        const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, "\\s+");
        return new RegExp(`(?<![\\p{L}\\p{N}\\p{M}_])${escaped}(?![\\p{L}\\p{N}\\p{M}_])`, "u").test(text);
    });
}
class BannedWordStore {
    constructor(file) {
        this.file = file;
        this.entries = {};
        if (!node_fs_1.default.existsSync(file))
            return;
        const data = JSON.parse(node_fs_1.default.readFileSync(file, "utf8"));
        if (!data || typeof data !== "object" || Array.isArray(data))
            throw new Error("Invalid banned-word store.");
        for (const [guildId, words] of Object.entries(data)) {
            if (!/^\d+$/.test(guildId) || !Array.isArray(words) || words.length > MAX_WORDS || words.some(word => typeof word !== "string")) {
                throw new Error("Invalid banned-word store entry.");
            }
            const normalized = words.map(normalizeBannedWord);
            if (new Set(normalized).size !== normalized.length)
                throw new Error("Duplicate banned-word store entries.");
            this.entries[guildId] = normalized;
        }
    }
    list(guildId) {
        return [...(this.entries[guildId] || [])];
    }
    add(guildId, input) {
        const word = normalizeBannedWord(input);
        const words = this.list(guildId);
        if (words.includes(word))
            throw new Error("That word or phrase is already in the list.");
        if (words.length >= MAX_WORDS)
            throw new Error(`The list is limited to ${MAX_WORDS} entries.`);
        this.save(guildId, [...words, word]);
    }
    remove(guildId, input) {
        const word = normalizeBannedWord(input);
        const words = this.list(guildId);
        if (!words.includes(word))
            throw new Error("That word or phrase is not in the list.");
        this.save(guildId, words.filter(item => item !== word));
    }
    save(guildId, words) {
        if (!/^\d+$/.test(guildId))
            throw new Error("Invalid server ID.");
        const next = { ...this.entries, [guildId]: words };
        (0, jsonPersistence_1.writeJsonSnapshotSync)(this.file, next);
        this.entries = next;
    }
}
exports.BannedWordStore = BannedWordStore;
