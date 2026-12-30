import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { getPetPhysicalAttributes, getPetSex, PET_PHYSICAL_ATTRIBUTES, PET_SPECIES, PET_STAGE_MS } from "../game/pets";
import { formatPetFamilyTree } from "../features/petPanel";
import { PetStore } from "./petStore";

const directory = fs.mkdtempSync(path.join(os.tmpdir(), "titan-pet-migration-"));
let store: PetStore | undefined;
try {
    const userId = "402639384756879360";
    const file = path.join(directory, "pets.json");
    const pets = Array.from({ length: 50_001 }, (_, index) => ({
        id: `pet-${index}`, userId, speciesId: PET_SPECIES[0].id,
        name: `Pet ${index}`, hatchedAt: 0,
        ...(index < 4 ? { sex: index % 2 ? "male" : "female" } : {})
    }));
    const legacy = {
        schemaVersion: 2, selectedPetIds: { [userId]: "pet-0" }, pets,
        eggs: [{ id: "legacy-egg", userId, speciesId: PET_SPECIES[0].id, discoveredAt: 1, generation: 0 }],
        battles: [], trades: []
    };
    fs.writeFileSync(file, JSON.stringify(legacy));
    store = new PetStore(file);
    assert.equal(store.list(userId).length, 50_001, "migration must not discard pets above the old snapshot limit");
    assert.equal(store.selected(userId)?.id, "pet-0");
    assert.equal(store.eggs(userId)[0]?.id, "legacy-egg");
    assert.ok(fs.readdirSync(directory).some(name => name.startsWith("pets.json.pre-sqlite-")), "original JSON must be backed up");
    assert.ok(store.maybeDropEgg(userId, () => 0), "collections above the old 1,000-pet limit must still find eggs");
    const legacyDatabase = new DatabaseSync(store.databasePath);
    try {
        legacyDatabase.prepare("UPDATE pets SET data = json_remove(data, '$.sex') WHERE id = ?").run("pet-4");
    } finally { legacyDatabase.close(); }
    const legacySex = getPetSex(store.get("pet-4")!);
    store.awardPassiveXp(userId, 100, 1);
    assert.ok(store.get("pet-50000")!.xp > 0, "voice training must update pets beyond the old snapshot limit");
    assert.equal(store.get("pet-50000")!.training.streak, 1, "daily pet training streak must initialize for legacy records");

    const egg = store.breed(userId, "pet-0", "pet-1", () => 0.4, 5 * PET_STAGE_MS);
    const child = store.hatch(userId, egg.id, () => 0.4, 5 * PET_STAGE_MS + 1).pet!;
    assert.ok(child.phenotype.physicalAttributes?.length, "bred physical genes must be stored on the child");
    const mutatedEgg = store.breed(userId, "pet-2", "pet-3", () => 0, 5 * PET_STAGE_MS);
    assert.match(mutatedEgg.genetics!.mutationLabel!, /quantum/);
    store.sell(userId, "pet-0");
    assert.ok(formatPetFamilyTree(store.get(child.id)!).includes("Pet 0"), "sold ancestors must remain in the family tree");
    const soldPetArchive = store.petAssetArchive(userId)
        .find(entry => entry.action === "pet_sold" && entry.assetId === "pet-0")!;
    assert.throws(() => store.restorePetAssetFromArchive(userId, soldPetArchive.id), /sold/i,
        "sold pets must remain protected from duplicate restoration");
    store.backup();
    const backup = new DatabaseSync(`${store.databasePath}.bak`, { readOnly: true });
    try {
        const row = backup.prepare("SELECT COUNT(*) AS count FROM pets WHERE user_id = ?").get(userId);
        assert.equal(Number(row?.count), 50_001, "SQLite backup must include current records");
    } finally {
        backup.close();
    }
    store.backup();
    assert.ok(fs.existsSync(`${store.databasePath}.bak.previous`), "backup rotation must preserve the previous backup");
    const emptyGuardFile = path.join(directory, "empty-guard.json");
    fs.writeFileSync(emptyGuardFile, JSON.stringify({ schemaVersion: 2, selectedPetIds: {}, pets: [], eggs: [], battles: [], trades: [] }));
    const guarded = new PetStore(emptyGuardFile);
    guarded.close();
    fs.copyFileSync(store.databasePath, `${guarded.databasePath}.bak`);
    assert.throws(() => new PetStore(emptyGuardFile), /reset detected/i,
        "a fresh empty active store must never replace a backup containing live pets");
    store.upgradeIncubator(userId, 1);
    assert.equal(store.incubator(userId).tier, "augmented");
    store.updateHatcherySettings(userId, {
        primaryColor: "#123abc",
        secondaryColor: "#abcdef",
        accentColor: "#fedcba",
        design: "void-orbit"
    }, 2);
    store.close();
    store = new PetStore(file);
    assert.equal(store.list(userId).length, 50_001);
    assert.equal(store.incubator(userId).tier, "augmented", "incubator upgrades must survive a SQLite reopen");
    assert.equal(store.hatcherySettings(userId).primaryColor, "#123abc");
    assert.equal(store.hatcherySettings(userId).design, "void-orbit");
    assert.ok(store.hatcherySettingsHistory(userId).length >= 1);
    const migratedGenes = getPetPhysicalAttributes(store.get("pet-4")!);
    assert.ok(migratedGenes.length > 0, "legacy pets must receive physical genes during migration");
    assert.ok(migratedGenes.every(id => PET_PHYSICAL_ATTRIBUTES.some(attribute => attribute.id === id)));
    assert.equal(getPetSex(store.get("pet-4")!), legacySex, "pre-existing SQLite pets need stable sex across restarts");
    assert.ok(formatPetFamilyTree(store.get(child.id)!).includes("Pet 0"), "ancestry must survive a restart");
    const savedEgg = store.eggs(userId).find(item => item.id === mutatedEgg.id)!;
    assert.deepEqual(savedEgg.genetics!.phenotype, mutatedEgg.genetics!.phenotype);
    assert.deepEqual(savedEgg.genetics!.stats, mutatedEgg.genetics!.stats);
    assert.deepEqual(savedEgg.genetics!.mutationRecords, mutatedEgg.genetics!.mutationRecords,
        "detailed mutation records must survive SQLite egg persistence");
    const mutatedChild = store.hatch(userId, savedEgg.id, () => 0.5, 5 * PET_STAGE_MS + 2).pet!;
    assert.deepEqual(mutatedChild.phenotype, savedEgg.genetics!.phenotype);
    assert.deepEqual(mutatedChild.stats, savedEgg.genetics!.stats);
    assert.deepEqual(mutatedChild.mutationRecords, savedEgg.genetics!.mutationRecords);
    assert.ok(store.pendingMutationRevealPets(userId).some(pet => pet.id === mutatedChild.id),
        "mutated hatches must enter the durable reveal queue");
    store.markMutationRevealSeen(userId, mutatedChild.id, 5 * PET_STAGE_MS + 3);
    assert.ok(!store.pendingMutationRevealPets(userId).some(pet => pet.id === mutatedChild.id),
        "completed mutation reveals must be marked seen");
    const databasePath = store.databasePath;
    store.close();
    store = undefined;
    fs.renameSync(databasePath, `${databasePath}.saved`);
    assert.throws(() => new PetStore(file), /refusing to re-import stale JSON/, "a missing database must never roll back to stale legacy data");
    fs.renameSync(`${databasePath}.saved`, databasePath);
    store = new PetStore(file);
    assert.deepEqual(store.get(mutatedChild.id)!.phenotype, mutatedChild.phenotype);
    assert.deepEqual(store.get(mutatedChild.id)!.stats, mutatedChild.stats);

    const badFile = path.join(directory, "invalid.json");
    const invalid = JSON.stringify({ ...legacy, pets: [pets[0], pets[0]] });
    fs.writeFileSync(badFile, invalid);
    assert.throws(() => new PetStore(badFile), /Duplicate legacy pet pets IDs/);
    assert.equal(fs.readFileSync(badFile, "utf8"), invalid, "failed migration must leave the legacy file intact");
    assert.throws(() => new PetStore(badFile), /Duplicate legacy pet pets IDs/, "failed migration must remain retryable");
    console.log("Pet SQLite migration, large collection, ancestry and backup tests passed");
} finally {
    store?.close();
    fs.rmSync(directory, { recursive: true, force: true });
}
