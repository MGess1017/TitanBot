"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.JOIN_ATTACHMENT_NAME = exports.MemberJoinLogStore = void 0;
exports.buildMemberJoinLogEmbed = buildMemberJoinLogEmbed;
exports.memberJoinAttachmentPath = memberJoinAttachmentPath;
const fs_extra_1 = __importDefault(require("fs-extra"));
const node_path_1 = __importDefault(require("node:path"));
const discord_js_1 = require("discord.js");
const JOIN_ATTACHMENT_NAME = "fnt-vault-entry.gif";
exports.JOIN_ATTACHMENT_NAME = JOIN_ATTACHMENT_NAME;
const MAX_RECORDS = 10000;
function normalizeRecord(value) {
    if (!value || typeof value !== "object")
        return null;
    const source = value;
    if (typeof source.id !== "string" || typeof source.guildId !== "string"
        || typeof source.userId !== "string" || !Number.isSafeInteger(source.joinedAt)
        || !Number.isSafeInteger(source.loggedAt))
        return null;
    return {
        id: source.id,
        guildId: source.guildId,
        userId: source.userId,
        username: typeof source.username === "string" ? source.username.slice(0, 100) : "",
        displayName: typeof source.displayName === "string" ? source.displayName.slice(0, 100) : "",
        isBot: source.isBot === true,
        joinedAt: Math.max(0, Number(source.joinedAt)),
        loggedAt: Math.max(0, Number(source.loggedAt)),
        messageId: typeof source.messageId === "string" ? source.messageId : null
    };
}
function normalizeSnapshot(value) {
    if (!value || typeof value !== "object")
        return null;
    const source = value;
    if (source.version !== 1 || !Array.isArray(source.records))
        return null;
    return {
        version: 1,
        records: source.records.map(normalizeRecord)
            .filter((entry) => Boolean(entry))
            .slice(-MAX_RECORDS)
    };
}
class MemberJoinLogStore {
    constructor(filePath, persist = true) {
        this.filePath = filePath;
        this.persist = persist;
        this.snapshot = { version: 1, records: [] };
        try {
            if (this.persist && fs_extra_1.default.existsSync(filePath)) {
                this.snapshot = normalizeSnapshot(fs_extra_1.default.readJsonSync(filePath)) || this.snapshot;
            }
            else if (this.persist && fs_extra_1.default.existsSync(`${filePath}.bak`)) {
                this.snapshot = normalizeSnapshot(fs_extra_1.default.readJsonSync(`${filePath}.bak`)) || this.snapshot;
            }
        }
        catch (error) {
            console.error("[member-log] Could not read the join ledger; refusing to reset it.", error);
            throw error;
        }
    }
    save(next) {
        if (!this.persist) {
            this.snapshot = next;
            return true;
        }
        const previous = this.snapshot;
        try {
            fs_extra_1.default.ensureDirSync(node_path_1.default.dirname(this.filePath));
            if (fs_extra_1.default.existsSync(this.filePath))
                fs_extra_1.default.copyFileSync(this.filePath, `${this.filePath}.bak`);
            const temporary = `${this.filePath}.${process.pid}.tmp`;
            fs_extra_1.default.writeJsonSync(temporary, next, { spaces: 2 });
            fs_extra_1.default.moveSync(temporary, this.filePath, { overwrite: true });
            this.snapshot = next;
            return true;
        }
        catch (error) {
            this.snapshot = previous;
            console.error("[member-log] Join ledger save failed; no in-memory change was retained.", error);
            return false;
        }
    }
    record(member, now = Date.now()) {
        const joinedAt = Number.isSafeInteger(member.joinedTimestamp) ? Number(member.joinedTimestamp) : now;
        const id = `${member.guild.id}:${member.id}:${joinedAt}`;
        const existing = this.snapshot.records.find(entry => entry.id === id);
        if (existing)
            return { created: false, record: structuredClone(existing) };
        const record = {
            id,
            guildId: member.guild.id,
            userId: member.id,
            username: member.user.username,
            displayName: member.displayName,
            isBot: member.user.bot,
            joinedAt,
            loggedAt: now,
            messageId: null
        };
        const next = {
            version: 1,
            records: [...this.snapshot.records, record].slice(-MAX_RECORDS)
        };
        if (!this.save(next))
            throw new Error("The member join ledger could not be saved.");
        return { created: true, record: structuredClone(record) };
    }
    markPosted(id, messageId) {
        const index = this.snapshot.records.findIndex(entry => entry.id === id);
        if (index < 0)
            return false;
        if (this.snapshot.records[index].messageId === messageId)
            return true;
        const records = this.snapshot.records.map((entry, entryIndex) => entryIndex === index ? { ...entry, messageId } : entry);
        return this.save({ version: 1, records });
    }
    find(id) {
        const entry = this.snapshot.records.find(record => record.id === id);
        return entry ? structuredClone(entry) : null;
    }
    forUser(guildId, userId) {
        return this.snapshot.records
            .filter(entry => entry.guildId === guildId && entry.userId === userId)
            .sort((left, right) => right.joinedAt - left.joinedAt)
            .map(entry => structuredClone(entry));
    }
}
exports.MemberJoinLogStore = MemberJoinLogStore;
function buildMemberJoinLogEmbed(record, now = Date.now()) {
    return new discord_js_1.EmbedBuilder()
        .setColor(0xdc2626)
        .setTitle("FNT • VAULT ENTRY LOG")
        .setDescription(`A new member entered the server: <@${record.userId}>`)
        .addFields({ name: "Member", value: `**${record.displayName || record.username}**\n@${record.username}`, inline: true }, { name: "User ID", value: `\`${record.userId}\``, inline: true }, { name: "Account Type", value: record.isBot ? "BOT" : "MEMBER", inline: true }, {
        name: "Joined Server",
        value: `<t:${Math.floor(record.joinedAt / 1000)}:F>\n<t:${Math.floor(record.joinedAt / 1000)}:R>`,
        inline: false
    })
        .setImage(`attachment://${JOIN_ATTACHMENT_NAME}`)
        .setFooter({ text: `FNT VAULT SECURITY • Current: ${new Date(now).toLocaleString("en-US", {
            year: "numeric",
            month: "short",
            day: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
            timeZoneName: "short"
        })}` })
        .setTimestamp(new Date(now));
}
function memberJoinAttachmentPath() {
    return node_path_1.default.resolve(__dirname, "..", "..", "assets", JOIN_ATTACHMENT_NAME);
}
