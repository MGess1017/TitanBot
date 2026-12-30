"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.upsertManagedPanel = upsertManagedPanel;
exports.privateReplyPayload = privateReplyPayload;
const discord_js_1 = require("discord.js");
const componentsV2_1 = require("./componentsV2");
async function upsertManagedPanel(channel, title, storedMessageId, payload) {
    if (storedMessageId) {
        const stored = await channel.messages.fetch(storedMessageId).catch(error => {
            if (error instanceof discord_js_1.DiscordAPIError && error.code === 10008)
                return null;
            throw error;
        });
        if (stored?.author.id === channel.guild.client.user.id && (0, componentsV2_1.messageHasTitle)(stored, title)) {
            return stored.edit(payload);
        }
    }
    const recent = await channel.messages.fetch({ limit: 100 });
    const existing = recent.find(message => message.author.id === channel.guild.client.user.id && (0, componentsV2_1.messageHasTitle)(message, title));
    return existing ? existing.edit(payload) : channel.send(payload);
}
function privateReplyPayload(payload) {
    return {
        ...payload,
        allowedMentions: { parse: [] }
    };
}
