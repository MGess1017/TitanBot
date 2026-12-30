"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getSupportReviews = getSupportReviews;
exports.isOfficialTicketHandler = isOfficialTicketHandler;
exports.getOfficialHandler = getOfficialHandler;
exports.supportRankLabel = supportRankLabel;
exports.visualStars = visualStars;
exports.formatResponseTime = formatResponseTime;
exports.isTicketOwner = isTicketOwner;
const config_1 = require("../core/config");
const supportReviews_1 = require("../../runtime/supportReviews");
let supportStore;
function getSupportReviews() {
    return supportStore ?? (supportStore = new supportReviews_1.SupportReviews(config_1.SUPPORT_REVIEW_FILE));
}
function isOfficialTicketHandler(member) {
    if (!member)
        return false;
    return Array.isArray(member.roles)
        ? member.roles.includes(config_1.TICKET_HANDLER_ROLE_ID)
        : member.roles.cache.has(config_1.TICKET_HANDLER_ROLE_ID);
}
async function getOfficialHandler(guild, userId) {
    const member = await guild.members.fetch(userId).catch(() => null);
    return isOfficialTicketHandler(member) ? member : null;
}
function supportRankLabel(stats) {
    return stats.rank;
}
function visualStars(rating) {
    return "⭐".repeat(Math.max(0, Math.min(5, Math.round(rating))));
}
function formatResponseTime(ms) {
    if (ms === null)
        return "No data";
    const totalMinutes = Math.round(ms / 60000);
    if (totalMinutes < 60)
        return `${totalMinutes}m`;
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    return `${hours}h ${minutes}m`;
}
function isTicketOwner(user, ownerId) {
    return user.id === ownerId;
}
