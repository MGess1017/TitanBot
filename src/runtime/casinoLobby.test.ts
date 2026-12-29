import assert from "node:assert/strict";
import { validateLobbyOptions } from "../bot/casino/lobby";
import { buildCasinoLobbyPayload } from "../bot/casino/ui";
import { points } from "../utils";

assert.deepEqual(validateLobbyOptions("blackjack", "50", "interactive"), { bet: 50, arg: "interactive" });
assert.deepEqual(validateLobbyOptions("keno", "10", "3 8,11"), { bet: 10, arg: "3,8,11" });
assert.throws(() => validateLobbyOptions("keno", "10", "3,3"), /different/);
assert.throws(() => validateLobbyOptions("crash", "10", "1.5garbage"), /target/);
assert.throws(() => validateLobbyOptions("blackjack", "10", "unknown"), /interactive/);
assert.throws(() => validateLobbyOptions("dice", "1.5", "low"), /whole-number/);
const id = "123456789012345678";
const previous = points[id];
const previousNoSave = process.env.RUNTIME_TEST_NO_POINTS_SAVE;
process.env.RUNTIME_TEST_NO_POINTS_SAVE = "1";
try {
    const lobby = JSON.parse(buildCasinoLobbyPayload(id, 10));
    assert.match(JSON.stringify(lobby.components), /casino_config:123456789012345678:blackjack:10/);
    assert.doesNotMatch(JSON.stringify(lobby.components), /casino_ui:launch/);
} finally {
    if (previous) points[id] = previous;
    else delete points[id];
    if (previousNoSave === undefined) delete process.env.RUNTIME_TEST_NO_POINTS_SAVE;
    else process.env.RUNTIME_TEST_NO_POINTS_SAVE = previousNoSave;
}
console.log("casino lobby tests passed");
