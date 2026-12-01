import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { SupportReviews } from "./supportReviews";
import { isOfficialTicketHandler } from "../bot/tickets/support";

const directory = fs.mkdtempSync(path.join(os.tmpdir(), "titan-support-"));
const file = path.join(directory, "support-reviews.json");
const guildId = "1500000000000000001";
const ownerId = "1500000000000000002";
const handlerId = "1506184638207361145";
assert.equal(isOfficialTicketHandler({ roles: [handlerId] } as never), true);
assert.equal(isOfficialTicketHandler({ roles: [] } as never), false);
const openedAt = Date.parse("2026-11-01T00:00:00Z");
const store = new SupportReviews(file);

assert.equal(store.stats(guildId, handlerId).ticketsResolved, 0);
const performance = store.recordPerformance({
    guildId,
    ticketId: 1,
    handlerId,
    category: "raid",
    openedAt,
    firstResponseAt: openedAt + 3 * 60_000,
    resolvedAt: openedAt + 30 * 60_000
});
assert.throws(() => store.recordPerformance(performance), /already recorded/);
const review = store.submit({
    guildId, ticketId: 1, ownerId, handlerId, category: "raid", rating: 5,
    comment: "Resolved my raid issue quickly."
});
assert.equal(review.rating, 5);
assert.throws(() => store.submit({
    guildId, ticketId: 1, ownerId, handlerId, category: "raid", rating: 5, comment: "Duplicate"
}), /already has a review/);
assert.throws(() => store.submit({
    guildId, ticketId: 2, ownerId, handlerId, category: "raid", rating: 6, comment: "Invalid"
}), /rating from 1 to 5/);

const stats = store.stats(guildId, handlerId, openedAt);
assert.equal(stats.ticketsResolved, 1);
assert.equal(stats.averageRating, 5);
assert.equal(stats.approval, 100);
assert.equal(stats.ratingBreakdown[0], 1);
assert.equal(stats.fiveStarStreak, 1);
assert.equal(stats.responseTimeMs, 3 * 60_000);
assert.ok(stats.reputation.lifetime >= 75);
assert.equal(stats.recentReviews[0].comment, "Resolved my raid issue quickly.");
assert.equal(store.leaderboard(guildId, "rating")[0].handlerId, handlerId);

const restarted = new SupportReviews(file);
assert.equal(restarted.stats(guildId, handlerId, openedAt).ticketsResolved, 1);
const returned = restarted.stats(guildId, handlerId, openedAt).recentReviews;
returned[0].comment = "mutated";
assert.equal(restarted.stats(guildId, handlerId, openedAt).recentReviews[0].comment, "Resolved my raid issue quickly.");

fs.rmSync(directory, { recursive: true, force: true });
console.log("Support review persistence, duplicate protection, stats and leaderboard tests passed");
