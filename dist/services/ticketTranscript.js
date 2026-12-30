"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildTicketTranscriptStub = buildTicketTranscriptStub;
exports.exportTicketTranscript = exportTicketTranscript;
exports.removeTicketTranscript = removeTicketTranscript;
const discord_js_1 = require("discord.js");
const fs_extra_1 = __importDefault(require("fs-extra"));
const path_1 = __importDefault(require("path"));
const ticketText_1 = require("./ticketText");
const node_crypto_1 = require("node:crypto");
const TRANSCRIPT_FETCH_PAGE_LIMIT = 101;
const TRANSCRIPT_FETCH_BATCH_SIZE = 100;
async function buildTicketTranscriptStub(guild, channelId) {
    const channel = guild.channels.cache.get(channelId);
    if (!channel || channel.type !== discord_js_1.ChannelType.GuildText)
        return null;
    const fetched = await channel.messages.fetch({ limit: 100 }).catch(() => null);
    const messages = fetched ? Array.from(fetched.values()) : [];
    const sorted = messages.sort((a, b) => a.createdTimestamp - b.createdTimestamp);
    const firstMessageAt = sorted.length ? sorted[0].createdTimestamp : null;
    const lastMessageAt = sorted.length ? sorted[sorted.length - 1].createdTimestamp : null;
    return {
        exportedAt: Date.now(),
        messageCountApprox: messages.length,
        firstMessageAt,
        lastMessageAt,
        channelName: channel.name
    };
}
async function exportTicketTranscript(input) {
    const { guild, channelId, ticketId, ownerId, resolverId, resolvedReason, transcriptDir, projectRootDir } = input;
    const channel = guild.channels.cache.get(channelId) || await guild.channels.fetch(channelId);
    if (!channel || channel.type !== discord_js_1.ChannelType.GuildText) {
        throw new Error("Transcript channel is missing or not a text channel.");
    }
    const allMessages = [];
    let complete = false;
    let beforeId;
    for (let i = 0; i < TRANSCRIPT_FETCH_PAGE_LIMIT; i++) {
        const batch = await channel.messages.fetch({
            limit: TRANSCRIPT_FETCH_BATCH_SIZE,
            ...(beforeId ? { before: beforeId } : {})
        });
        if (!batch.size) {
            complete = true;
            break;
        }
        allMessages.push(...Array.from(batch.values()));
        if (allMessages.length > 10000)
            throw new Error("Ticket exceeds the 10,000-message export limit. Preserve the channel for a manual export.");
        if (batch.size < TRANSCRIPT_FETCH_BATCH_SIZE) {
            complete = true;
            break;
        }
        const last = batch.last();
        if (!last || last.id === beforeId)
            throw new Error("Transcript pagination did not advance.");
        beforeId = last?.id;
    }
    if (!complete)
        throw new Error("Ticket exceeds the 10,000-message export limit. Preserve the channel for a manual export.");
    const sorted = allMessages.sort((a, b) => a.createdTimestamp - b.createdTimestamp);
    const lines = [
        `Ticket #${ticketId} Transcript`,
        `Guild: ${guild.name} (${guild.id})`,
        `Channel: ${channel.name} (${channel.id})`,
        `Owner: ${ownerId}`,
        `Resolved By: ${resolverId}`,
        `Resolved Reason: ${(0, ticketText_1.sanitizeTranscriptLine)(resolvedReason)}`,
        `Exported At: ${new Date().toISOString()}`,
        `Messages: ${sorted.length}`,
        "Truncated: no",
        "Fetch Errors: 0",
        "",
        "--- Messages ---"
    ];
    for (const msg of sorted) {
        const stamp = new Date(msg.createdTimestamp).toISOString();
        const author = `${msg.author?.tag || msg.author?.username || "unknown"} (${msg.author?.id || "unknown"})`;
        const content = (0, ticketText_1.sanitizeTranscriptLine)(msg.content || "");
        const attachments = msg.attachments?.size
            ? ` | attachments: ${Array.from(msg.attachments.values()).map(attachment => attachment.url).join(", ")}`
            : "";
        const line = `[${stamp}] ${author}: ${content || "(no text content)"}${attachments}`;
        lines.push(line);
        for (const embed of msg.embeds)
            lines.push(`  Embed: ${(0, ticketText_1.sanitizeTranscriptLine)(JSON.stringify(embed.toJSON()))}`);
    }
    fs_extra_1.default.ensureDirSync(transcriptDir);
    const safeChannel = String(channel.name || "ticket").replace(/[^a-z0-9-]/gi, "-").slice(0, 32);
    const fileName = `ticket-${ticketId}-${safeChannel}-${Date.now()}.txt`;
    const fullPath = path_1.default.join(transcriptDir, fileName);
    const body = lines.join("\n");
    const temporaryPath = `${fullPath}.${process.pid}.tmp`;
    try {
        const descriptor = fs_extra_1.default.openSync(temporaryPath, "wx");
        try {
            fs_extra_1.default.writeFileSync(descriptor, body, "utf8");
            fs_extra_1.default.fsyncSync(descriptor);
        }
        finally {
            fs_extra_1.default.closeSync(descriptor);
        }
        fs_extra_1.default.renameSync(temporaryPath, fullPath);
        const expected = (0, node_crypto_1.createHash)("sha256").update(body).digest("hex");
        const actual = (0, node_crypto_1.createHash)("sha256").update(fs_extra_1.default.readFileSync(fullPath)).digest("hex");
        if (actual !== expected)
            throw new Error("Transcript verification failed.");
    }
    finally {
        if (fs_extra_1.default.existsSync(temporaryPath))
            fs_extra_1.default.unlinkSync(temporaryPath);
    }
    const relativePath = path_1.default.relative(projectRootDir, fullPath).replace(/\\/g, "/");
    return {
        transcriptPath: relativePath, messageCount: sorted.length, truncated: false, fetchErrors: 0,
        stub: {
            exportedAt: Date.now(), messageCountApprox: sorted.length,
            firstMessageAt: sorted[0]?.createdTimestamp || null,
            lastMessageAt: sorted[sorted.length - 1]?.createdTimestamp || null,
            channelName: channel.name, transcriptPath: relativePath, transcriptFormat: "txt",
            truncated: false, fetchErrors: 0
        }
    };
}
function removeTicketTranscript(transcriptPath, projectRootDir, transcriptDir) {
    if (!transcriptPath)
        return false;
    const root = path_1.default.resolve(projectRootDir);
    const transcripts = path_1.default.resolve(transcriptDir);
    const target = path_1.default.resolve(root, transcriptPath);
    const relativeToRoot = path_1.default.relative(root, target);
    const relativeToTranscripts = path_1.default.relative(transcripts, target);
    if (!relativeToRoot || relativeToRoot.startsWith("..") || path_1.default.isAbsolute(relativeToRoot)
        || !relativeToTranscripts || relativeToTranscripts.startsWith("..") || path_1.default.isAbsolute(relativeToTranscripts)) {
        return false;
    }
    if (!fs_extra_1.default.existsSync(target))
        return false;
    fs_extra_1.default.unlinkSync(target);
    return true;
}
