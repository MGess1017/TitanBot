import assert from "node:assert/strict";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { renderRouletteTable } from "../features/rouletteTable";
import { buildRouletteTable, isRouletteChoice } from "../bot/casino/roulette";
import { playRoulette } from "../bot/casino/tableGames";
import { ensureUser, points } from "../utils";

async function main(): Promise<void> {
    assert.equal(isRouletteChoice("00"), true);
    assert.equal(isRouletteChoice("36"), true);
    assert.equal(isRouletteChoice("01"), false);
    assert.equal(isRouletteChoice("37"), false);
    const table = buildRouletteTable("123456789012345678", 10, "red");
    assert.match(JSON.stringify(table.components), /roulette_table:123456789012345678:10:red:spin/);
    const canvas = createCanvas(1200, 620);
    const ctx = canvas.getContext("2d");
    ctx.drawImage(await loadImage(renderRouletteTable("00", "red")), 0, 0);
    const onZero = [...ctx.getImageData(435, 220, 1, 1).data];
    const onDoubleZero = [...ctx.getImageData(435, 328, 1, 1).data];
    assert.deepEqual(onDoubleZero, [255, 253, 242, 255], "ball marker must appear in the 00 pocket");
    assert.notDeepEqual(onZero, onDoubleZero);
    assert.throws(() => renderRouletteTable("37", "red"), /Invalid roulette pocket/);

    const id = "123456789012345680";
    const previous = points[id];
    const oldNoSave = process.env.RUNTIME_TEST_NO_POINTS_SAVE;
    const random = Math.random;
    process.env.RUNTIME_TEST_NO_POINTS_SAVE = "1";
    delete points[id];
    try {
        ensureUser(id).fnTokens = 100;
        Math.random = () => 0;
        const result = JSON.parse(playRoulette(id, 10, "green"));
        assert.equal(result.roulettePocket, "0");
        assert.equal(result.rouletteChoice, "green");
        assert.equal(result.embed.fields.filter((field: { name: string }) => field.name === "Table Snapshot").length, 1);
    } finally {
        Math.random = random;
        if (previous) points[id] = previous;
        else delete points[id];
        if (oldNoSave === undefined) delete process.env.RUNTIME_TEST_NO_POINTS_SAVE;
        else process.env.RUNTIME_TEST_NO_POINTS_SAVE = oldNoSave;
    }
    console.log("roulette table tests passed");
}

void main();
