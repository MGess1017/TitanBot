import assert from "node:assert/strict";
import { buildCasinoProfilePayload } from "../bot/casino/ui";
import { getEquippedAchievementTitle } from "../features/achievementTitles";
import { ensureUser, points, recordGameResult, syncProgressAchievements } from "../utils";

const id = "123456789012345679";
const previous = points[id];
const previousNoSave = process.env.RUNTIME_TEST_NO_POINTS_SAVE;
process.env.RUNTIME_TEST_NO_POINTS_SAVE = "1";
delete points[id];
try {
    const user = ensureUser(id);
    assert.match(JSON.stringify(buildCasinoProfilePayload(id)), /older round details cannot be reconstructed/);
    recordGameResult(id, "dice", "win", 10, 25);
    recordGameResult(id, "roulette", "loss", 20, 0);
    assert.deepEqual(user.casinoHistory?.map(item => item.game), ["dice", "roulette"]);
    assert.deepEqual(user.casinoRecords, { biggestWin: 15, biggestPayout: 25, biggestBet: 20 });
    assert.ok(user.achievementIds.includes("casino_play_1"));
    assert.equal(getEquippedAchievementTitle("casino_play_1", user.achievementIds)?.title, "First Table");
    const pointsAfter = user.progression.achievementPoints;
    syncProgressAchievements(id);
    assert.equal(user.progression.achievementPoints, pointsAfter);
    const profile = JSON.stringify(buildCasinoProfilePayload(id));
    assert.match(profile, /roulette/);
    assert.match(profile, /First Table/);
} finally {
    if (previous) points[id] = previous;
    else delete points[id];
    if (previousNoSave === undefined) delete process.env.RUNTIME_TEST_NO_POINTS_SAVE;
    else process.env.RUNTIME_TEST_NO_POINTS_SAVE = previousNoSave;
}
console.log("casino profile tests passed");
