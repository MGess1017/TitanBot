import { DiscordAPIError, type Message, type TextChannel } from "discord.js";
import { messageHasTitle } from "./componentsV2";

export async function upsertManagedPanel(
    channel: TextChannel,
    title: string,
    storedMessageId: string | null,
    payload: unknown
): Promise<Message> {
    if (storedMessageId) {
        const stored = await channel.messages.fetch(storedMessageId).catch(error => {
            if (error instanceof DiscordAPIError && error.code === 10008) return null;
            throw error;
        });
        if (stored?.author.id === channel.guild.client.user.id && messageHasTitle(stored, title)) {
            return stored.edit(payload as never);
        }
    }
    const recent = await channel.messages.fetch({ limit: 100 });
    const existing = recent.find(message =>
        message.author.id === channel.guild.client.user.id && messageHasTitle(message, title));
    return existing ? existing.edit(payload as never) : channel.send(payload as never);
}

export function privateReplyPayload<T extends object>(payload: T): T & {
    allowedMentions: { parse: [] };
} {
    return {
        ...payload,
        allowedMentions: { parse: [] as const }
    };
}
