/* eslint-disable no-console */
const fs = require("node:fs");
const path = require("node:path");
const { randomUUID } = require("node:crypto");
const { DatabaseSync } = require("node:sqlite");

const positional = process.argv.slice(2).filter(argument => !argument.startsWith("--"));
const activePath = path.resolve(positional[0] || "src/data/pets.sqlite");
const sourcePath = path.resolve(positional[1] || "src/data/pets.remote-recovery.sqlite");
const apply = process.argv.includes("--apply");

function countRows(database, table) {
    return Number(database.prepare(`SELECT COUNT(*) AS count FROM ${table}`).get().count);
}

function counts(database) {
    const tables = [
        "pets", "eggs", "selected", "ancestors", "trades", "battles", "pet_asset_archive",
        "hatchery_settings", "hatchery_showcase", "pet_favorites", "pet_recent",
        "pet_collection_claims", "pet_card_style_unlocks", "pet_loadouts"
    ];
    return Object.fromEntries(tables.map(table => [table, countRows(database, table)]));
}

function validate(database, label) {
    const integrity = database.prepare("PRAGMA integrity_check").all();
    if (!integrity.some(row => row.integrity_check === "ok")) throw new Error(`${label} failed SQLite integrity check.`);
    const metadata = database.prepare("SELECT value FROM metadata WHERE key = 'schema_version'").get();
    if (metadata?.value !== "1") throw new Error(`${label} has an unsupported pet schema.`);
}

function main() {
    if (!fs.existsSync(sourcePath)) throw new Error(`Recovery source is missing: ${sourcePath}`);
    if (!fs.existsSync(activePath)) throw new Error(`Active pet database is missing: ${activePath}`);
    const source = new DatabaseSync(sourcePath, { readOnly: true });
    const active = new DatabaseSync(activePath, { readOnly: true });
    try {
        validate(source, "Recovery source");
        validate(active, "Current active database");
        console.log(JSON.stringify({
            apply,
            source: { path: sourcePath, counts: counts(source) },
            active: { path: activePath, counts: counts(active) }
        }, null, 2));
    } finally {
        source.close();
        active.close();
    }
    if (!apply) return;

    const directory = path.dirname(activePath);
    const token = Date.now();
    const replacement = path.join(directory, `pets.recovery-${token}-${randomUUID()}.sqlite`);
    const archived = path.join(directory, `pets.sqlite.pre-full-recovery-${token}`);
    fs.copyFileSync(sourcePath, replacement);
    fs.copyFileSync(activePath, archived);
    for (const suffix of ["-wal", "-shm"]) {
        if (fs.existsSync(`${activePath}${suffix}`)) fs.copyFileSync(`${activePath}${suffix}`, `${archived}${suffix}`);
    }
    const recovered = new DatabaseSync(replacement);
    const current = new DatabaseSync(activePath, { readOnly: true });
    try {
        validate(recovered, "Replacement database");
        validate(current, "Current post-reset database");
        recovered.exec("BEGIN IMMEDIATE");
        try {
            for (const egg of current.prepare("SELECT * FROM eggs").all()) {
                recovered.prepare(`
                    INSERT INTO eggs(id, user_id, data)
                    VALUES (?, ?, ?)
                    ON CONFLICT(id) DO NOTHING
                `).run(egg.id, egg.user_id, egg.data);
            }
            for (const progress of current.prepare("SELECT * FROM egg_drop_progress").all()) {
                recovered.prepare(`
                    INSERT INTO egg_drop_progress(user_id, voice_minutes_since_drop)
                    VALUES (?, ?)
                    ON CONFLICT(user_id) DO UPDATE SET
                        voice_minutes_since_drop = MAX(
                            egg_drop_progress.voice_minutes_since_drop,
                            excluded.voice_minutes_since_drop
                        )
                `).run(progress.user_id, progress.voice_minutes_since_drop);
            }
            recovered.exec("COMMIT");
        } catch (error) {
            recovered.exec("ROLLBACK");
            throw error;
        }
        validate(recovered, "Merged recovery database");
    } finally {
        current.close();
        recovered.close();
    }
    for (const suffix of ["", "-wal", "-shm"]) {
        if (fs.existsSync(`${activePath}${suffix}`)) fs.rmSync(`${activePath}${suffix}`, { force: true });
    }
    fs.renameSync(replacement, activePath);
    console.log(JSON.stringify({ restored: activePath, archived, finalCounts: (() => {
        const final = new DatabaseSync(activePath, { readOnly: true });
        try { return counts(final); } finally { final.close(); }
    })() }, null, 2));
}

main();
