import { Guild, GuildMember, type APIInteractionGuildMember, type User } from "discord.js";
import { SUPPORT_REVIEW_FILE, TICKET_HANDLER_ROLE_ID } from "../core/config";
import { SupportReviews, type SupportHandlerStats } from "../../runtime/supportReviews";

let supportStore: SupportReviews | undefined;

export function getSupportReviews(): SupportReviews {
    return supportStore ??= new SupportReviews(SUPPORT_REVIEW_FILE);
}

export function isOfficialTicketHandler(member: GuildMember | APIInteractionGuildMember | null | undefined): boolean {
    if (!member) return false;
    return Array.isArray(member.roles)
        ? member.roles.includes(TICKET_HANDLER_ROLE_ID)
        : member.roles.cache.has(TICKET_HANDLER_ROLE_ID);
}

export async function getOfficialHandler(guild: Guild, userId: string): Promise<GuildMember | null> {
    const member = await guild.members.fetch(userId).catch(() => null);
    return isOfficialTicketHandler(member) ? member : null;
}

export function supportRankLabel(stats: SupportHandlerStats): string {
    return stats.rank;
}

export function visualStars(rating: number): string {
    return "⭐".repeat(Math.max(0, Math.min(5, Math.round(rating))));
}

export function formatResponseTime(ms: number | null): string {
    if (ms === null) return "No data";
    const totalMinutes = Math.round(ms / 60_000);
    if (totalMinutes < 60) return `${totalMinutes}m`;
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    return `${hours}h ${minutes}m`;
}

export function isTicketOwner(user: User, ownerId: string): boolean {
    return user.id === ownerId;
}
