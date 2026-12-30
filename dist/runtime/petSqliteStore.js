"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.PetStore = exports.PET_BATTLE_EXPIRY_MS = exports.PET_BATTLE_COOLDOWN_MS = void 0;
const node_fs_1 = __importDefault(require("node:fs"));
const node_path_1 = __importDefault(require("node:path"));
const node_crypto_1 = require("node:crypto");
const node_sqlite_1 = require("node:sqlite");
const pets_1 = require("../game/pets");
exports.PET_BATTLE_COOLDOWN_MS = 60 * 60 * 1000;
exports.PET_BATTLE_EXPIRY_MS = 15 * 60 * 1000;
class PetStore {
    constructor(filePath) {
        this.databasePath = filePath.endsWith(".json") ? `${filePath.slice(0, -5)}.sqlite` : `${filePath}.sqlite`;
        node_fs_1.default.mkdirSync(node_path_1.default.dirname(this.databasePath), { recursive: true });
        const marker = `${this.databasePath}.initialized`;
        if (!node_fs_1.default.existsSync(this.databasePath) && [marker, `${this.databasePath}.bak`, `${this.databasePath}.bak.previous`, `${this.databasePath}-wal`, `${this.databasePath}-shm`].some(file => node_fs_1.default.existsSync(file))) {
            throw new Error("Pet SQLite database is missing but migration or backup records exist; refusing to re-import stale JSON.");
        }
        this.db = new node_sqlite_1.DatabaseSync(this.databasePath);
        try {
            this.db.exec(`
            PRAGMA journal_mode = WAL;
            PRAGMA synchronous = FULL;
            PRAGMA busy_timeout = 5000;
            CREATE TABLE IF NOT EXISTS metadata (key TEXT PRIMARY KEY, value TEXT NOT NULL);
            CREATE TABLE IF NOT EXISTS pets (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, data TEXT NOT NULL);
            CREATE INDEX IF NOT EXISTS pets_user ON pets(user_id);
            CREATE TABLE IF NOT EXISTS eggs (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, data TEXT NOT NULL);
            CREATE INDEX IF NOT EXISTS eggs_user ON eggs(user_id);
            CREATE TABLE IF NOT EXISTS egg_drop_progress (user_id TEXT PRIMARY KEY, voice_minutes_since_drop INTEGER NOT NULL);
            CREATE TABLE IF NOT EXISTS incubators (user_id TEXT PRIMARY KEY, purchased_at INTEGER NOT NULL, auto_hatch_enabled INTEGER NOT NULL);
            CREATE TABLE IF NOT EXISTS pet_asset_archive (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, asset_type TEXT NOT NULL, asset_id TEXT NOT NULL, pet_id TEXT, action TEXT NOT NULL, data TEXT NOT NULL, created_at INTEGER NOT NULL);
            CREATE INDEX IF NOT EXISTS pet_asset_archive_user_time ON pet_asset_archive(user_id, created_at DESC);
            CREATE INDEX IF NOT EXISTS pet_asset_archive_asset ON pet_asset_archive(asset_type, asset_id);
            CREATE TABLE IF NOT EXISTS hatchery_settings (user_id TEXT PRIMARY KEY, data TEXT NOT NULL, updated_at INTEGER NOT NULL);
            CREATE TABLE IF NOT EXISTS hatchery_showcase (user_id TEXT NOT NULL, slot INTEGER NOT NULL, pet_id TEXT NOT NULL, PRIMARY KEY(user_id, slot), UNIQUE(user_id, pet_id));
            CREATE INDEX IF NOT EXISTS hatchery_showcase_user ON hatchery_showcase(user_id);
            CREATE TABLE IF NOT EXISTS hatchery_settings_history (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, data TEXT NOT NULL, changed_at INTEGER NOT NULL);
            CREATE INDEX IF NOT EXISTS hatchery_settings_history_user_time ON hatchery_settings_history(user_id, changed_at DESC);
            CREATE TABLE IF NOT EXISTS pet_favorites (user_id TEXT NOT NULL, pet_id TEXT NOT NULL, created_at INTEGER NOT NULL, PRIMARY KEY(user_id, pet_id));
            CREATE INDEX IF NOT EXISTS pet_favorites_user ON pet_favorites(user_id, created_at DESC);
            CREATE TABLE IF NOT EXISTS pet_recent (user_id TEXT NOT NULL, pet_id TEXT NOT NULL, viewed_at INTEGER NOT NULL, PRIMARY KEY(user_id, pet_id));
            CREATE INDEX IF NOT EXISTS pet_recent_user ON pet_recent(user_id, viewed_at DESC);
            CREATE TABLE IF NOT EXISTS pet_collection_claims (user_id TEXT NOT NULL, collection_id TEXT NOT NULL, claimed_at INTEGER NOT NULL, PRIMARY KEY(user_id, collection_id));
            CREATE TABLE IF NOT EXISTS pet_card_style_unlocks (user_id TEXT NOT NULL, style_id TEXT NOT NULL, source TEXT NOT NULL, unlocked_at INTEGER NOT NULL, PRIMARY KEY(user_id, style_id));
            CREATE TABLE IF NOT EXISTS pet_loadouts (user_id TEXT NOT NULL, slot INTEGER NOT NULL, name TEXT NOT NULL, pet_ids TEXT NOT NULL, updated_at INTEGER NOT NULL, PRIMARY KEY(user_id, slot));
            CREATE TABLE IF NOT EXISTS pet_mutation_reveals (pet_id TEXT PRIMARY KEY, user_id TEXT NOT NULL, created_at INTEGER NOT NULL, seen_at INTEGER);
            CREATE INDEX IF NOT EXISTS pet_mutation_reveals_user ON pet_mutation_reveals(user_id, created_at);
            CREATE TABLE IF NOT EXISTS selected (user_id TEXT PRIMARY KEY, pet_id TEXT NOT NULL);
            CREATE TABLE IF NOT EXISTS ancestors (id TEXT PRIMARY KEY, data TEXT NOT NULL);
            CREATE TABLE IF NOT EXISTS trades (id TEXT PRIMARY KEY, pet_id TEXT NOT NULL, seller_id TEXT NOT NULL, buyer_id TEXT NOT NULL, status TEXT NOT NULL, expires_at INTEGER NOT NULL, created_at INTEGER NOT NULL, data TEXT NOT NULL);
            CREATE INDEX IF NOT EXISTS trades_pet_status ON trades(pet_id, status);
            CREATE INDEX IF NOT EXISTS trades_seller ON trades(seller_id);
            CREATE INDEX IF NOT EXISTS trades_buyer ON trades(buyer_id);
            CREATE INDEX IF NOT EXISTS trades_expiry ON trades(status, expires_at);
            CREATE TABLE IF NOT EXISTS battles (id TEXT PRIMARY KEY, challenger_id TEXT NOT NULL, defender_id TEXT NOT NULL, status TEXT NOT NULL, expires_at INTEGER NOT NULL, created_at INTEGER NOT NULL, data TEXT NOT NULL);
            CREATE INDEX IF NOT EXISTS battles_challenger ON battles(challenger_id);
            CREATE INDEX IF NOT EXISTS battles_defender ON battles(defender_id);
            CREATE INDEX IF NOT EXISTS battles_expiry ON battles(status, expires_at);
        `);
            const version = this.db.prepare("SELECT value FROM metadata WHERE key = 'schema_version'").get();
            if (version && version.value !== "1")
                throw new Error("Unsupported pet SQLite schema version.");
            if (!version) {
                if (node_fs_1.default.existsSync(marker))
                    throw new Error("Pet SQLite schema marker is missing; refusing to re-import stale JSON.");
                for (const table of ["pets", "eggs", "selected", "ancestors", "trades", "battles"]) {
                    if (this.db.prepare(`SELECT 1 FROM ${table} LIMIT 1`).get()) {
                        throw new Error("Pet database contains records without a schema version; refusing migration.");
                    }
                }
                this.migrate(filePath);
            }
            this.assertNoSilentPetReset();
            if (!node_fs_1.default.existsSync(marker)) {
                const handle = node_fs_1.default.openSync(marker, "wx");
                try {
                    node_fs_1.default.writeFileSync(handle, "Pet SQLite database initialized.\n", "utf8");
                    node_fs_1.default.fsyncSync(handle);
                }
                finally {
                    node_fs_1.default.closeSync(handle);
                }
            }
        }
        catch (error) {
            this.db.close();
            throw error;
        }
    }
    close() {
        this.db.close();
    }
    backup() {
        const destination = `${this.databasePath}.bak`;
        const temporary = `${this.databasePath}.${(0, node_crypto_1.randomUUID)()}.backup.tmp`;
        try {
            this.assertNoBackupDemotion(destination);
            this.db.prepare("VACUUM INTO ?").run(temporary);
            const handle = node_fs_1.default.openSync(temporary, "r+");
            try {
                node_fs_1.default.fsyncSync(handle);
            }
            finally {
                node_fs_1.default.closeSync(handle);
            }
            if (node_fs_1.default.existsSync(destination))
                node_fs_1.default.copyFileSync(destination, `${destination}.previous`);
            node_fs_1.default.renameSync(temporary, destination);
        }
        finally {
            if (node_fs_1.default.existsSync(temporary))
                node_fs_1.default.rmSync(temporary);
        }
    }
    countRecords(database, table) {
        return Number(database.prepare(`SELECT COUNT(*) AS count FROM ${table}`).get()?.count || 0);
    }
    assertNoSilentPetReset() {
        const backupPath = `${this.databasePath}.bak`;
        if (!node_fs_1.default.existsSync(backupPath))
            return;
        const currentPets = this.countRecords(this.db, "pets");
        const currentArchive = this.countRecords(this.db, "pet_asset_archive");
        if (currentPets > 0 || currentArchive > 0)
            return;
        const backup = new node_sqlite_1.DatabaseSync(backupPath, { readOnly: true });
        try {
            if (this.countRecords(backup, "pets") > 0 || this.countRecords(backup, "pet_asset_archive") > 0) {
                throw new Error("Pet database reset detected: the active store is empty while a backup contains pet records. "
                    + "Restore pets.sqlite from a verified backup before starting the bot.");
            }
        }
        finally {
            backup.close();
        }
    }
    assertNoBackupDemotion(destination) {
        if (!node_fs_1.default.existsSync(destination))
            return;
        if (this.countRecords(this.db, "pets") > 0)
            return;
        const backup = new node_sqlite_1.DatabaseSync(destination, { readOnly: true });
        try {
            const backupHasPets = this.countRecords(backup, "pets") > 0
                || this.countRecords(backup, "pet_asset_archive") > 0;
            if (backupHasPets) {
                throw new Error("Refusing to replace a non-empty pet backup with an empty active store.");
            }
        }
        finally {
            backup.close();
        }
    }
    transaction(operation) {
        this.db.exec("BEGIN IMMEDIATE");
        try {
            const result = operation();
            this.db.exec("COMMIT");
            return result;
        }
        catch (error) {
            this.db.exec("ROLLBACK");
            throw error;
        }
    }
    migrate(filePath) {
        let snapshot = (0, pets_1.defaultPetSnapshot)();
        if (node_fs_1.default.existsSync(filePath)) {
            const raw = JSON.parse(node_fs_1.default.readFileSync(filePath, "utf8"));
            if (!raw || typeof raw !== "object" || ![1, 2].includes(Number(raw.schemaVersion))) {
                throw new Error("Invalid legacy pet snapshot; SQLite migration aborted.");
            }
            const source = raw;
            snapshot = (0, pets_1.normalizePetSnapshot)(raw);
            for (const key of ["pets", "eggs", "battles", "trades"]) {
                if (source[key] !== undefined && (!Array.isArray(source[key]) || source[key].length !== snapshot[key].length)) {
                    throw new Error(`Invalid legacy pet ${key}; SQLite migration aborted without discarding records.`);
                }
                if (new Set(snapshot[key].map(item => item.id)).size !== snapshot[key].length) {
                    throw new Error(`Duplicate legacy pet ${key} IDs; SQLite migration aborted.`);
                }
            }
            if (source.selectedPetIds && Object.keys(source.selectedPetIds).length !== Object.keys(snapshot.selectedPetIds).length) {
                throw new Error("Invalid legacy pet selections; SQLite migration aborted.");
            }
            node_fs_1.default.copyFileSync(filePath, `${filePath}.pre-sqlite-${(0, node_crypto_1.randomUUID)()}.bak`, node_fs_1.default.constants.COPYFILE_EXCL);
        }
        else if ([".bak", ".bak.1", ".bak.2"].some(suffix => node_fs_1.default.existsSync(`${filePath}${suffix}`))) {
            throw new Error("Legacy pet snapshot is missing but backups exist; restore it before migration.");
        }
        this.transaction(() => {
            for (const pet of snapshot.pets)
                this.savePet(pet);
            for (const egg of snapshot.eggs)
                this.saveEgg(egg);
            for (const trade of snapshot.trades)
                this.saveTrade(trade);
            for (const battle of snapshot.battles)
                this.saveBattle(battle);
            for (const [userId, petId] of Object.entries(snapshot.selectedPetIds)) {
                this.db.prepare("INSERT INTO selected(user_id, pet_id) VALUES (?, ?)").run(userId, petId);
            }
            this.db.prepare("INSERT INTO metadata(key, value) VALUES ('schema_version', '1')").run();
        });
    }
    one(sql, ...args) {
        const row = this.db.prepare(sql).get(...args);
        return row ? JSON.parse(String(row.data)) : null;
    }
    many(sql, ...args) {
        return this.db.prepare(sql).all(...args).map(row => JSON.parse(String(row.data)));
    }
    saveAncestor(ancestor, update = false) {
        const conflict = update ? "DO UPDATE SET data = excluded.data" : "DO NOTHING";
        this.db.prepare(`INSERT INTO ancestors(id, data) VALUES (?, ?) ON CONFLICT(id) ${conflict}`)
            .run(ancestor.id, JSON.stringify(ancestor));
    }
    savePet(pet) {
        pet.phenotype.physicalAttributes = (0, pets_1.getPetPhysicalAttributes)(pet);
        for (const ancestor of pet.lineage.ancestors || [])
            this.saveAncestor(ancestor);
        this.saveAncestor({
            id: pet.id, name: pet.name, speciesId: pet.speciesId,
            parentIds: [pet.lineage.parentOneId, pet.lineage.parentTwoId].filter((id) => Boolean(id))
        }, true);
        const compact = { ...pet, lineage: { ...pet.lineage, ancestors: undefined } };
        this.db.prepare("INSERT INTO pets(id, user_id, data) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET user_id = excluded.user_id, data = excluded.data")
            .run(pet.id, pet.userId, JSON.stringify(compact));
    }
    saveEgg(egg) {
        for (const ancestor of egg.genetics?.ancestors || [])
            this.saveAncestor(ancestor);
        const genetics = egg.genetics ? { ...egg.genetics, ancestors: undefined } : undefined;
        this.db.prepare("INSERT INTO eggs(id, user_id, data) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET user_id = excluded.user_id, data = excluded.data")
            .run(egg.id, egg.userId, JSON.stringify({ ...egg, genetics }));
    }
    archivePetAsset(userId, assetType, assetId, action, data, createdAt, petId = null) {
        this.db.prepare(`INSERT INTO pet_asset_archive(id, user_id, asset_type, asset_id, pet_id, action, data, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
            .run((0, node_crypto_1.randomUUID)(), userId, assetType, assetId, petId, action, JSON.stringify(data), Math.max(0, Math.floor(createdAt)));
    }
    petAssetArchive(userId, limit = 100) {
        const safeLimit = Math.max(1, Math.min(1000, Math.floor(limit)));
        return this.db.prepare(`SELECT id, user_id, asset_type, asset_id, pet_id, action, data, created_at
            FROM pet_asset_archive WHERE user_id = ? ORDER BY created_at DESC LIMIT ?`)
            .all(userId, safeLimit)
            .map(row => ({
            id: String(row.id),
            userId: String(row.user_id),
            assetType: row.asset_type,
            assetId: String(row.asset_id),
            petId: row.pet_id === null || row.pet_id === undefined ? null : String(row.pet_id),
            action: row.action,
            data: JSON.parse(String(row.data)),
            createdAt: Number(row.created_at)
        }));
    }
    petAssetArchiveEntry(userId, archiveId) {
        const row = this.db.prepare(`SELECT id, user_id, asset_type, asset_id, pet_id, action, data, created_at
            FROM pet_asset_archive WHERE user_id = ? AND id = ?`).get(userId, archiveId);
        if (!row)
            return null;
        return {
            id: String(row.id),
            userId: String(row.user_id),
            assetType: row.asset_type,
            assetId: String(row.asset_id),
            petId: row.pet_id === null || row.pet_id === undefined ? null : String(row.pet_id),
            action: row.action,
            data: JSON.parse(String(row.data)),
            createdAt: Number(row.created_at)
        };
    }
    restorePetAssetFromArchive(userId, archiveId, now = Date.now()) {
        return this.transaction(() => {
            const entry = this.petAssetArchiveEntry(userId, archiveId);
            if (!entry)
                throw new Error("That recovery archive entry is no longer available.");
            if (entry.action === "egg_sold" || entry.action === "pet_sold") {
                throw new Error("Sold assets cannot be restored without an owner-managed balance correction.");
            }
            const saleConflict = this.db.prepare(`SELECT 1 FROM pet_asset_archive
                WHERE user_id = ? AND asset_id = ? AND action IN ('egg_sold', 'pet_sold') LIMIT 1`)
                .get(userId, entry.assetId);
            if (saleConflict)
                throw new Error("That archived asset was sold and cannot be restored automatically.");
            if (entry.assetType === "egg") {
                if (this.db.prepare("SELECT 1 FROM eggs WHERE id = ?").get(entry.assetId)) {
                    throw new Error("That egg is already active; no duplicate was created.");
                }
                const hatchedConflict = this.db.prepare(`SELECT 1 FROM pet_asset_archive
                    WHERE user_id = ? AND asset_id = ? AND action IN ('auto_hatch_survived', 'manual_hatch_survived')
                    AND asset_type = 'egg' LIMIT 1`).get(userId, entry.assetId);
                if (hatchedConflict)
                    throw new Error("That egg already produced a pet and cannot be restored as another egg.");
                if (this.eggs(userId).length >= pets_1.PET_EGG_INVENTORY_CAP) {
                    throw new Error(`That member's egg incubator is full at ${pets_1.PET_EGG_INVENTORY_CAP} eggs.`);
                }
                const snapshot = (0, pets_1.normalizePetSnapshot)({
                    schemaVersion: 2,
                    selectedPetIds: {},
                    pets: [],
                    eggs: [entry.data],
                    battles: [],
                    trades: []
                });
                const egg = snapshot.eggs[0];
                if (!egg || egg.id !== entry.assetId || egg.userId !== userId) {
                    throw new Error("The archived egg snapshot failed integrity validation.");
                }
                this.saveEgg(egg);
                this.archivePetAsset(userId, "egg", egg.id, "egg_restored", egg, now, null);
                return { kind: "egg", egg };
            }
            if (this.db.prepare("SELECT 1 FROM pets WHERE id = ?").get(entry.assetId)) {
                throw new Error("That pet is already active; no duplicate was created.");
            }
            const snapshot = (0, pets_1.normalizePetSnapshot)({
                schemaVersion: 2,
                selectedPetIds: {},
                pets: [entry.data],
                eggs: [],
                battles: [],
                trades: []
            });
            const pet = snapshot.pets[0];
            if (!pet || pet.id !== entry.assetId || pet.userId !== userId) {
                throw new Error("The archived pet snapshot failed integrity validation.");
            }
            this.savePet(pet);
            this.db.prepare("INSERT OR IGNORE INTO selected(user_id, pet_id) VALUES (?, ?)").run(userId, pet.id);
            this.archivePetAsset(userId, "pet", pet.id, "pet_restored", pet, now, pet.id);
            return { kind: "pet", pet };
        });
    }
    queueMutationReveal(userId, petId, now = Date.now()) {
        const pet = this.get(petId);
        if (!pet || pet.userId !== userId)
            throw new Error("That pet is not in your sanctuary.");
        const hasNewMutationRecord = pet.mutationRecords?.some(record => record.generation === pet.generation);
        if (!hasNewMutationRecord && pet.mutationRecords?.length)
            return;
        if (!hasNewMutationRecord && !pet.mutationCount)
            return;
        this.db.prepare(`INSERT INTO pet_mutation_reveals(pet_id, user_id, created_at, seen_at)
            VALUES (?, ?, ?, NULL) ON CONFLICT(pet_id) DO NOTHING`)
            .run(petId, userId, Math.max(0, Math.floor(now)));
    }
    pendingMutationRevealPets(userId, limit = 20) {
        const safeLimit = Math.max(1, Math.min(100, Math.floor(limit)));
        return this.db.prepare(`SELECT pet_id FROM pet_mutation_reveals
            WHERE user_id = ? AND seen_at IS NULL ORDER BY created_at, rowid LIMIT ?`)
            .all(userId, safeLimit)
            .map(row => this.get(String(row.pet_id)))
            .filter((pet) => Boolean(pet && pet.userId === userId));
    }
    markMutationRevealSeen(userId, petId, now = Date.now()) {
        const result = this.db.prepare(`UPDATE pet_mutation_reveals SET seen_at = ?
            WHERE user_id = ? AND pet_id = ? AND seen_at IS NULL`)
            .run(Math.max(0, Math.floor(now)), userId, petId);
        if (Number(result.changes) === 0) {
            const pet = this.get(petId);
            if (!pet || pet.userId !== userId)
                throw new Error("That mutation reveal is no longer available.");
        }
    }
    saveTrade(trade) {
        this.db.prepare(`INSERT INTO trades(id, pet_id, seller_id, buyer_id, status, expires_at, created_at, data)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET status = excluded.status, data = excluded.data`)
            .run(trade.id, trade.petId, trade.sellerId, trade.buyerId, trade.status, trade.expiresAt, trade.createdAt, JSON.stringify(trade));
    }
    saveBattle(battle) {
        this.db.prepare(`INSERT INTO battles(id, challenger_id, defender_id, status, expires_at, created_at, data)
            VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET status = excluded.status, data = excluded.data`)
            .run(battle.id, battle.challengerId, battle.defenderId, battle.status, battle.expiresAt, battle.createdAt, JSON.stringify(battle));
    }
    withAncestors(pet) {
        const found = [];
        const visited = new Set();
        let ids = [pet.lineage.parentOneId, pet.lineage.parentTwoId].filter((id) => Boolean(id));
        for (let generation = 0; generation < 3 && ids.length; generation++) {
            const next = [];
            for (const id of ids) {
                if (visited.has(id))
                    continue;
                visited.add(id);
                const ancestor = this.one("SELECT data FROM ancestors WHERE id = ?", id);
                if (ancestor) {
                    found.push(ancestor);
                    next.push(...ancestor.parentIds);
                }
            }
            ids = next;
        }
        return { ...pet, lineage: { ...pet.lineage, ancestors: found } };
    }
    list(userId) {
        return this.many("SELECT data FROM pets WHERE user_id = ? ORDER BY rowid", userId);
    }
    favoritePetIds(userId) {
        return this.db.prepare("SELECT pet_id FROM pet_favorites WHERE user_id = ? ORDER BY created_at DESC")
            .all(userId)
            .map(row => String(row.pet_id));
    }
    favoritePets(userId) {
        return this.favoritePetIds(userId)
            .map(petId => this.get(petId))
            .filter((pet) => Boolean(pet && pet.userId === userId));
    }
    recentPets(userId, limit = 20) {
        const safeLimit = Math.max(1, Math.min(100, Math.floor(limit)));
        return this.db.prepare("SELECT pet_id FROM pet_recent WHERE user_id = ? ORDER BY viewed_at DESC, rowid DESC LIMIT ?")
            .all(userId, safeLimit)
            .map(row => this.get(String(row.pet_id)))
            .filter((pet) => Boolean(pet && pet.userId === userId));
    }
    toggleFavoritePet(userId, petId, now = Date.now()) {
        return this.transaction(() => {
            const pet = this.get(petId);
            if (!pet || pet.userId !== userId)
                throw new Error("That pet is not in your sanctuary.");
            const existing = this.db.prepare("SELECT 1 FROM pet_favorites WHERE user_id = ? AND pet_id = ?").get(userId, petId);
            if (existing) {
                this.db.prepare("DELETE FROM pet_favorites WHERE user_id = ? AND pet_id = ?").run(userId, petId);
                return false;
            }
            this.db.prepare("INSERT INTO pet_favorites(user_id, pet_id, created_at) VALUES (?, ?, ?)")
                .run(userId, petId, Math.max(0, Math.floor(now)));
            return true;
        });
    }
    syncPetCollections(userId, now = Date.now()) {
        const progress = (0, pets_1.getPetCollectionProgress)(this.list(userId));
        const newlyUnlockedStyles = [];
        this.transaction(() => {
            for (const set of progress.filter(item => item.complete)) {
                const inserted = this.db.prepare(`INSERT INTO pet_collection_claims(user_id, collection_id, claimed_at)
                    VALUES (?, ?, ?) ON CONFLICT(user_id, collection_id) DO NOTHING`)
                    .run(userId, set.id, Math.max(0, Math.floor(now)));
                if (Number(inserted.changes) > 0) {
                    const unlocked = this.db.prepare(`INSERT INTO pet_card_style_unlocks(user_id, style_id, source, unlocked_at)
                        VALUES (?, ?, ?, ?) ON CONFLICT(user_id, style_id) DO NOTHING`)
                        .run(userId, set.rewardStyle, `collection:${set.id}`, Math.max(0, Math.floor(now)));
                    if (Number(unlocked.changes) > 0)
                        newlyUnlockedStyles.push(set.rewardStyle);
                }
            }
        });
        return { progress, newlyUnlockedStyles };
    }
    petCollectionProgress(userId) {
        return (0, pets_1.getPetCollectionProgress)(this.list(userId));
    }
    petCardStyleUnlocks(userId) {
        return this.db.prepare(`SELECT style_id, source, unlocked_at FROM pet_card_style_unlocks
            WHERE user_id = ? ORDER BY unlocked_at, style_id`)
            .all(userId)
            .map(row => ({
            styleId: String(row.style_id),
            source: String(row.source),
            unlockedAt: Number(row.unlocked_at)
        }));
    }
    availablePetCardStyleIds(userId) {
        return [...new Set([
                ...pets_1.PET_CARD_BASE_STYLE_IDS,
                ...this.petCardStyleUnlocks(userId).map(item => item.styleId)
            ])];
    }
    setPetCardCustomization(userId, petId, customization) {
        return this.transaction(() => {
            const pet = this.get(petId);
            if (!pet || pet.userId !== userId)
                throw new Error("That pet is not in your sanctuary.");
            if (customization.styleId !== undefined && customization.styleId !== "automatic"
                && !this.availablePetCardStyleIds(userId).includes(customization.styleId)) {
                throw new Error("That card style is locked. Complete its collection or Trophy milestone first.");
            }
            if (customization.effectId !== undefined
                && !pets_1.PET_CARD_EFFECTS.some(effect => effect.id === customization.effectId)) {
                throw new Error("Choose a valid pet card effect.");
            }
            if (customization.styleId !== undefined)
                pet.cardStyleId = customization.styleId;
            if (customization.effectId !== undefined)
                pet.cardEffectId = customization.effectId;
            this.savePet(pet);
            return pet;
        });
    }
    listPetLoadouts(userId) {
        const rows = this.db.prepare(`SELECT slot, name, pet_ids, updated_at FROM pet_loadouts
            WHERE user_id = ? ORDER BY slot`).all(userId);
        return rows.map(row => {
            let ids;
            try {
                ids = JSON.parse(String(row.pet_ids));
            }
            catch {
                ids = [];
            }
            const petIds = Array.isArray(ids) ? ids.filter((id) => typeof id === "string") : [];
            return {
                slot: Number(row.slot),
                name: String(row.name),
                pets: petIds
                    .map(petId => this.get(petId))
                    .filter((pet) => Boolean(pet && pet.userId === userId))
                    .slice(0, 5),
                updatedAt: Number(row.updated_at)
            };
        });
    }
    addPetToLoadout(userId, slot, petId, now = Date.now()) {
        const safeSlot = Math.floor(slot);
        if (!Number.isInteger(safeSlot) || safeSlot < 0 || safeSlot > 2) {
            throw new Error("Choose loadout slot 1, 2 or 3.");
        }
        return this.transaction(() => {
            const pet = this.get(petId);
            if (!pet || pet.userId !== userId)
                throw new Error("That pet is not in your sanctuary.");
            const existing = this.listPetLoadouts(userId).find(loadout => loadout.slot === safeSlot);
            const pets = existing?.pets || [];
            const withoutDuplicate = pets.filter(item => item.id !== petId);
            if (withoutDuplicate.length >= 5)
                throw new Error("That loadout already contains five pets. Clear a slot first.");
            const next = [...withoutDuplicate, pet];
            const name = existing?.name || `Loadout ${safeSlot + 1}`;
            const updatedAt = Math.max(0, Math.floor(now));
            this.db.prepare(`INSERT INTO pet_loadouts(user_id, slot, name, pet_ids, updated_at)
                VALUES (?, ?, ?, ?, ?) ON CONFLICT(user_id, slot) DO UPDATE SET
                name = excluded.name, pet_ids = excluded.pet_ids, updated_at = excluded.updated_at`)
                .run(userId, safeSlot, name, JSON.stringify(next.map(item => item.id)), updatedAt);
            return { slot: safeSlot, name, pets: next, updatedAt };
        });
    }
    clearPetLoadout(userId, slot, now = Date.now()) {
        const safeSlot = Math.floor(slot);
        if (!Number.isInteger(safeSlot) || safeSlot < 0 || safeSlot > 2) {
            throw new Error("Choose loadout slot 1, 2 or 3.");
        }
        this.db.prepare(`INSERT INTO pet_loadouts(user_id, slot, name, pet_ids, updated_at)
            VALUES (?, ?, ?, '[]', ?) ON CONFLICT(user_id, slot) DO UPDATE SET
            name = excluded.name, pet_ids = '[]', updated_at = excluded.updated_at`)
            .run(userId, safeSlot, `Loadout ${safeSlot + 1}`, Math.max(0, Math.floor(now)));
    }
    get(petId) {
        const pet = this.one("SELECT data FROM pets WHERE id = ?", petId);
        return pet ? this.withAncestors(pet) : null;
    }
    eggs(userId) {
        return this.many("SELECT data FROM eggs WHERE user_id = ? ORDER BY rowid", userId);
    }
    incubator(userId) {
        const row = this.db.prepare("SELECT purchased_at, auto_hatch_enabled FROM incubators WHERE user_id = ?").get(userId);
        if (!row)
            return { tier: "standard", purchasedAt: null, autoHatchEnabled: false };
        const purchasedAt = Number(row.purchased_at);
        if (!Number.isSafeInteger(purchasedAt) || purchasedAt < 0) {
            throw new Error("Pet incubator upgrade state is invalid.");
        }
        return {
            tier: "augmented",
            purchasedAt,
            autoHatchEnabled: Number(row.auto_hatch_enabled) === 1
        };
    }
    upgradeIncubator(userId, now = Date.now()) {
        return this.transaction(() => {
            if (this.incubator(userId).tier === "augmented") {
                throw new Error("Your incubator is already augmented.");
            }
            this.db.prepare(`INSERT INTO incubators(user_id, purchased_at, auto_hatch_enabled)
                VALUES (?, ?, 1)`).run(userId, Math.max(0, Math.floor(now)));
            return this.incubator(userId);
        });
    }
    setIncubatorAutomation(userId, enabled) {
        return this.transaction(() => {
            const state = this.incubator(userId);
            if (state.tier !== "augmented")
                throw new Error("Purchase the Augmented Incubator before changing automation.");
            this.db.prepare("UPDATE incubators SET auto_hatch_enabled = ? WHERE user_id = ?")
                .run(enabled ? 1 : 0, userId);
            return this.incubator(userId);
        });
    }
    automaticIncubatorUserIds() {
        return this.db.prepare("SELECT user_id FROM incubators WHERE auto_hatch_enabled = 1 ORDER BY rowid")
            .all()
            .map(row => String(row.user_id));
    }
    hatcherySettings(userId) {
        const row = this.db.prepare("SELECT data FROM hatchery_settings WHERE user_id = ?").get(userId);
        if (!row)
            return (0, pets_1.defaultPetHatcherySettings)();
        return (0, pets_1.normalizePetHatcherySettings)(JSON.parse(String(row.data)));
    }
    saveHatcherySettings(userId, settings, changedAt) {
        const existing = this.db.prepare("SELECT updated_at FROM hatchery_settings WHERE user_id = ?").get(userId);
        const revision = Math.max(0, Math.floor(changedAt), existing ? Number(existing.updated_at) + 1 : 0);
        const normalized = (0, pets_1.normalizePetHatcherySettings)({ ...settings, updatedAt: revision }, revision);
        const serialized = JSON.stringify(normalized);
        this.db.prepare(`INSERT INTO hatchery_settings(user_id, data, updated_at)
            VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at`)
            .run(userId, serialized, normalized.updatedAt);
        this.db.prepare(`INSERT INTO hatchery_settings_history(id, user_id, data, changed_at)
            VALUES (?, ?, ?, ?)`).run((0, node_crypto_1.randomUUID)(), userId, serialized, normalized.updatedAt);
        this.db.prepare(`DELETE FROM hatchery_settings_history
            WHERE user_id = ? AND id NOT IN (
                SELECT id FROM hatchery_settings_history WHERE user_id = ?
                ORDER BY changed_at DESC, rowid DESC LIMIT 50
            )`).run(userId, userId);
        return normalized;
    }
    updateHatcherySettings(userId, changes, now = Date.now()) {
        for (const key of ["primaryColor", "secondaryColor", "accentColor"]) {
            if (changes[key] !== undefined && !(0, pets_1.isPetHatcheryColor)(changes[key])) {
                throw new Error("Hatchery colors must use a complete #RRGGBB hex code.");
            }
        }
        if (changes.design !== undefined && !pets_1.PET_HATCHERY_DESIGNS.some(item => item.id === changes.design)) {
            throw new Error("Choose a valid hatchery design.");
        }
        return this.transaction(() => {
            const current = this.hatcherySettings(userId);
            return this.saveHatcherySettings(userId, {
                ...current,
                ...changes,
                updatedAt: Math.max(0, Math.floor(now))
            }, now);
        });
    }
    resetHatcherySettings(userId, now = Date.now()) {
        return this.transaction(() => this.saveHatcherySettings(userId, {
            ...(0, pets_1.defaultPetHatcherySettings)(now),
            showcaseMode: this.hatcherySettings(userId).showcaseMode
        }, now));
    }
    hatcherySettingsHistory(userId, limit = 50) {
        const safeLimit = Math.max(1, Math.min(100, Math.floor(limit)));
        return this.db.prepare(`SELECT id, data, changed_at FROM hatchery_settings_history
            WHERE user_id = ? ORDER BY changed_at DESC, rowid DESC LIMIT ?`)
            .all(userId, safeLimit)
            .map(row => ({
            id: String(row.id),
            settings: (0, pets_1.normalizePetHatcherySettings)(JSON.parse(String(row.data)), Number(row.changed_at)),
            changedAt: Number(row.changed_at)
        }));
    }
    rankedHatcheryPets(userId) {
        const pets = this.list(userId);
        return pets.sort((left, right) => (0, pets_1.getPetBattleStats)(right).power - (0, pets_1.getPetBattleStats)(left).power
            || (0, pets_1.getPetLevel)(right) - (0, pets_1.getPetLevel)(left)
            || right.generation - left.generation
            || left.name.localeCompare(right.name));
    }
    hatcheryShowcase(userId) {
        const settings = this.hatcherySettings(userId);
        if (settings.showcaseMode === "automatic") {
            const ranked = this.rankedHatcheryPets(userId).slice(0, pets_1.PET_HATCHERY_SLOT_COUNT);
            return Array.from({ length: pets_1.PET_HATCHERY_SLOT_COUNT }, (_, index) => ranked[index] || null);
        }
        const slots = Array.from({ length: pets_1.PET_HATCHERY_SLOT_COUNT }, () => null);
        const rows = this.db.prepare("SELECT slot, pet_id FROM hatchery_showcase WHERE user_id = ?").all(userId);
        for (const row of rows) {
            const slot = Number(row.slot);
            if (!Number.isInteger(slot) || slot < 0 || slot >= pets_1.PET_HATCHERY_SLOT_COUNT)
                continue;
            const pet = this.get(String(row.pet_id));
            if (pet?.userId === userId)
                slots[slot] = pet;
        }
        return slots;
    }
    seedManualHatcheryShowcase(userId, now) {
        const settings = this.hatcherySettings(userId);
        if (settings.showcaseMode === "custom")
            return;
        const ranked = this.rankedHatcheryPets(userId).slice(0, pets_1.PET_HATCHERY_SLOT_COUNT);
        this.db.prepare("DELETE FROM hatchery_showcase WHERE user_id = ?").run(userId);
        for (const [slot, pet] of ranked.entries()) {
            this.db.prepare("INSERT INTO hatchery_showcase(user_id, slot, pet_id) VALUES (?, ?, ?)")
                .run(userId, slot, pet.id);
        }
        this.saveHatcherySettings(userId, { ...settings, showcaseMode: "custom", updatedAt: now }, now);
    }
    setHatcheryShowcasePet(userId, slot, petId, now = Date.now()) {
        const safeSlot = Math.floor(slot);
        if (!Number.isInteger(safeSlot) || safeSlot < 0 || safeSlot >= pets_1.PET_HATCHERY_SLOT_COUNT) {
            throw new Error(`Choose a hatchery compartment between 1 and ${pets_1.PET_HATCHERY_SLOT_COUNT}.`);
        }
        return this.transaction(() => {
            const pet = this.get(petId);
            if (!pet || pet.userId !== userId)
                throw new Error("That pet is not in your sanctuary.");
            this.seedManualHatcheryShowcase(userId, now);
            const displaced = this.db.prepare("SELECT pet_id FROM hatchery_showcase WHERE user_id = ? AND slot = ?").get(userId, safeSlot);
            const existing = this.db.prepare("SELECT slot FROM hatchery_showcase WHERE user_id = ? AND pet_id = ?").get(userId, petId);
            this.db.prepare("DELETE FROM hatchery_showcase WHERE user_id = ? AND slot = ?").run(userId, safeSlot);
            if (existing) {
                this.db.prepare("DELETE FROM hatchery_showcase WHERE user_id = ? AND slot = ? AND pet_id = ?")
                    .run(userId, Number(existing.slot), petId);
                if (Number(existing.slot) !== safeSlot && displaced?.pet_id) {
                    this.db.prepare("INSERT INTO hatchery_showcase(user_id, slot, pet_id) VALUES (?, ?, ?)")
                        .run(userId, Number(existing.slot), String(displaced.pet_id));
                }
            }
            this.db.prepare(`INSERT INTO hatchery_showcase(user_id, slot, pet_id)
                VALUES (?, ?, ?) ON CONFLICT(user_id, slot) DO UPDATE SET pet_id = excluded.pet_id`)
                .run(userId, safeSlot, petId);
            return this.hatcheryShowcase(userId);
        });
    }
    addPetToHatcheryShowcase(userId, petId, now = Date.now()) {
        const pet = this.get(petId);
        if (!pet || pet.userId !== userId)
            throw new Error("That pet is not in your sanctuary.");
        const showcase = this.hatcheryShowcase(userId);
        const emptySlot = showcase.findIndex(item => item === null);
        let slot = emptySlot;
        if (slot < 0) {
            let weakestPower = Number.POSITIVE_INFINITY;
            for (let index = 0; index < showcase.length; index++) {
                const candidate = showcase[index];
                if (!candidate)
                    continue;
                const power = (0, pets_1.getPetBattleStats)(candidate).power;
                if (power < weakestPower) {
                    weakestPower = power;
                    slot = index;
                }
            }
        }
        const replacedPetId = showcase[slot]?.id || null;
        const pets = this.setHatcheryShowcasePet(userId, slot, petId, now);
        return { slot, pets, replacedPetId };
    }
    applyPetLoadoutToHatcheryShowcase(userId, slot, now = Date.now()) {
        const safeSlot = Math.floor(slot);
        const loadout = this.listPetLoadouts(userId).find(item => item.slot === safeSlot);
        if (!loadout?.pets.length)
            throw new Error("That loadout is empty.");
        return this.transaction(() => {
            this.seedManualHatcheryShowcase(userId, now);
            this.db.prepare("DELETE FROM hatchery_showcase WHERE user_id = ? AND slot < 5").run(userId);
            for (const [index, pet] of loadout.pets.entries()) {
                this.db.prepare(`INSERT INTO hatchery_showcase(user_id, slot, pet_id)
                    VALUES (?, ?, ?) ON CONFLICT(user_id, slot) DO UPDATE SET pet_id = excluded.pet_id`)
                    .run(userId, index, pet.id);
            }
            return this.hatcheryShowcase(userId);
        });
    }
    clearHatcheryShowcaseSlot(userId, slot, now = Date.now()) {
        const safeSlot = Math.floor(slot);
        if (!Number.isInteger(safeSlot) || safeSlot < 0 || safeSlot >= pets_1.PET_HATCHERY_SLOT_COUNT) {
            throw new Error(`Choose a hatchery compartment between 1 and ${pets_1.PET_HATCHERY_SLOT_COUNT}.`);
        }
        return this.transaction(() => {
            this.seedManualHatcheryShowcase(userId, now);
            this.db.prepare("DELETE FROM hatchery_showcase WHERE user_id = ? AND slot = ?").run(userId, safeSlot);
            return this.hatcheryShowcase(userId);
        });
    }
    resetHatcheryShowcase(userId, now = Date.now()) {
        return this.transaction(() => {
            this.db.prepare("DELETE FROM hatchery_showcase WHERE user_id = ?").run(userId);
            const settings = this.hatcherySettings(userId);
            this.saveHatcherySettings(userId, { ...settings, showcaseMode: "automatic", updatedAt: now }, now);
            return this.hatcheryShowcase(userId);
        });
    }
    selected(userId) {
        const row = this.db.prepare("SELECT pet_id FROM selected WHERE user_id = ?").get(userId);
        const pet = row ? this.get(String(row.pet_id)) : null;
        if (pet?.userId === userId)
            return pet;
        const first = this.one("SELECT data FROM pets WHERE user_id = ? ORDER BY rowid LIMIT 1", userId);
        return first ? this.withAncestors(first) : null;
    }
    select(userId, petId) {
        const pet = this.get(petId);
        if (!pet || pet.userId !== userId)
            throw new Error("That pet is not in your inventory.");
        return this.transaction(() => {
            this.db.prepare("INSERT INTO selected(user_id, pet_id) VALUES (?, ?) ON CONFLICT(user_id) DO UPDATE SET pet_id = excluded.pet_id").run(userId, petId);
            this.db.prepare(`INSERT INTO pet_recent(user_id, pet_id, viewed_at) VALUES (?, ?, ?)
                ON CONFLICT(user_id, pet_id) DO UPDATE SET viewed_at = excluded.viewed_at`)
                .run(userId, petId, Date.now());
            this.db.prepare(`DELETE FROM pet_recent WHERE user_id = ? AND pet_id NOT IN (
                SELECT pet_id FROM pet_recent WHERE user_id = ? ORDER BY viewed_at DESC, rowid DESC LIMIT 100
            )`).run(userId, userId);
            return pet;
        });
    }
    maybeDropEgg(userId, roll = Math.random, now = Date.now()) {
        return this.maybeDropActivityEgg(userId, "message", roll, now);
    }
    maybeDropActivityEgg(userId, source, roll = Math.random, now = Date.now(), engagementXp = 0) {
        return this.transaction(() => {
            const count = this.db.prepare("SELECT COUNT(*) AS count FROM eggs WHERE user_id = ?").get(userId);
            if (Number(count?.count ?? 0) >= pets_1.PET_EGG_INVENTORY_CAP)
                return null;
            const progress = this.db.prepare("SELECT voice_minutes_since_drop FROM egg_drop_progress WHERE user_id = ?").get(userId);
            const storedVoiceMinutes = Number(progress?.voice_minutes_since_drop ?? 0);
            if (!Number.isSafeInteger(storedVoiceMinutes) || storedVoiceMinutes < 0) {
                throw new Error("Pet egg discovery progress is invalid.");
            }
            const voiceMinutes = source === "voice" ? storedVoiceMinutes + 1 : storedVoiceMinutes;
            const dropChance = (0, pets_1.getPetEggDropChance)(source, engagementXp);
            const guaranteed = source === "voice" && voiceMinutes >= pets_1.PET_EGG_VOICE_GUARANTEE_MINUTES;
            if (roll() >= dropChance && !guaranteed) {
                if (source === "voice") {
                    this.db.prepare(`INSERT INTO egg_drop_progress(user_id, voice_minutes_since_drop)
                        VALUES (?, ?) ON CONFLICT(user_id) DO UPDATE SET
                        voice_minutes_since_drop = excluded.voice_minutes_since_drop`).run(userId, voiceMinutes);
                }
                return null;
            }
            const egg = { id: (0, node_crypto_1.randomUUID)(), userId, speciesId: (0, pets_1.rollPetSpecies)(roll).id, discoveredAt: now, generation: 0 };
            this.saveEgg(egg);
            this.db.prepare("DELETE FROM egg_drop_progress WHERE user_id = ?").run(userId);
            return egg;
        });
    }
    hatchEggInTransaction(userId, egg, roll, now, automatic) {
        const species = pets_1.PET_SPECIES_BY_ID.get(egg.speciesId);
        if (!species)
            throw new Error("That egg contains an unknown species.");
        const survived = roll() < pets_1.PET_EGG_HATCH_SURVIVAL;
        let pet = null;
        if (survived) {
            pet = egg.genetics
                ? (0, pets_1.createBredPet)(userId, species, egg.genetics, egg.parentIds?.[0] || "", egg.parentIds?.[1] || "", egg.generation || 0, now)
                : (0, pets_1.createOwnedPet)(userId, species, now, egg.generation || 0);
            if (!egg.genetics)
                (0, pets_1.applyWildEggGenetics)(pet, roll);
            this.savePet(pet);
            if (species.rarity === "ultra-rare") {
                this.db.prepare(`INSERT INTO selected(user_id, pet_id) VALUES (?, ?)
                    ON CONFLICT(user_id) DO UPDATE SET pet_id = excluded.pet_id`).run(userId, pet.id);
            }
            else {
                this.db.prepare("INSERT OR IGNORE INTO selected(user_id, pet_id) VALUES (?, ?)").run(userId, pet.id);
            }
            this.archivePetAsset(userId, "egg", egg.id, automatic ? "auto_hatch_survived" : "manual_hatch_survived", egg, now, pet.id);
            this.archivePetAsset(userId, "pet", pet.id, automatic ? "auto_hatch_survived" : "manual_hatch_survived", pet, now, pet.id);
            this.db.prepare("DELETE FROM eggs WHERE id = ? AND user_id = ?").run(egg.id, userId);
            this.queueMutationReveal(userId, pet.id, now);
            return { eggId: egg.id, pet: this.withAncestors(pet), speciesId: egg.speciesId, survived: true, retained: false };
        }
        const retained = automatic || species.rarity === "ultra-rare";
        if (retained) {
            const retainedEgg = {
                ...egg,
                failedHatchCount: Math.max(0, Math.floor(egg.failedHatchCount || 0)) + 1,
                lastHatchFailureAt: now,
                autoHatchAfter: automatic ? now + pets_1.PET_INCUBATOR_RETRY_INTERVAL_MS : 0
            };
            this.saveEgg(retainedEgg);
            this.archivePetAsset(userId, "egg", egg.id, automatic ? "auto_hatch_retained" : "manual_hatch_retained", retainedEgg, now);
            return { eggId: egg.id, pet: null, speciesId: egg.speciesId, survived: false, retained: true };
        }
        this.archivePetAsset(userId, "egg", egg.id, "manual_hatch_failed", egg, now);
        this.db.prepare("DELETE FROM eggs WHERE id = ? AND user_id = ?").run(egg.id, userId);
        return { eggId: egg.id, pet: null, speciesId: egg.speciesId, survived: false, retained: false };
    }
    hatch(userId, eggId, roll = Math.random, now = Date.now()) {
        return this.transaction(() => {
            const egg = this.one("SELECT data FROM eggs WHERE id = ? AND user_id = ?", eggId, userId);
            if (!egg)
                throw new Error("That egg is no longer in your inventory.");
            return this.hatchEggInTransaction(userId, egg, roll, now, false);
        });
    }
    autoHatchReadyEggs(userId, roll = Math.random, now = Date.now()) {
        const incubator = this.incubator(userId);
        if (incubator.tier !== "augmented" || !incubator.autoHatchEnabled)
            return [];
        return this.transaction(() => {
            const eggs = this.many("SELECT data FROM eggs WHERE user_id = ? ORDER BY rowid", userId);
            return eggs
                .filter(egg => !Number.isFinite(egg.autoHatchAfter) || Number(egg.autoHatchAfter) <= now)
                .map(egg => this.hatchEggInTransaction(userId, egg, roll, now, true));
        });
    }
    quoteEggSale(userId, eggIds) {
        const uniqueIds = [...new Set(eggIds.filter(id => typeof id === "string" && id.length > 0))];
        if (!uniqueIds.length)
            throw new Error("Select at least one egg to sell.");
        const eggs = uniqueIds.map(eggId => {
            const egg = this.one("SELECT data FROM eggs WHERE id = ? AND user_id = ?", eggId, userId);
            if (!egg)
                throw new Error("One of the selected eggs is no longer in your incubator.");
            return egg;
        });
        return {
            eggIds: eggs.map(egg => egg.id),
            eggs,
            value: eggs.reduce((total, egg) => total + (0, pets_1.getPetEggSaleValue)(egg), 0)
        };
    }
    sellEggs(userId, eggIds) {
        const uniqueIds = [...new Set(eggIds.filter(id => typeof id === "string" && id.length > 0))];
        if (!uniqueIds.length)
            throw new Error("Select at least one egg to sell.");
        return this.transaction(() => {
            const quote = this.quoteEggSale(userId, uniqueIds);
            for (const eggId of quote.eggIds) {
                const egg = quote.eggs.find(item => item.id === eggId);
                this.archivePetAsset(userId, "egg", egg.id, "egg_sold", egg, Date.now());
                this.db.prepare("DELETE FROM eggs WHERE id = ? AND user_id = ?").run(eggId, userId);
            }
            return quote;
        });
    }
    awardPassiveXp(userId, amount, voiceMinutesDelta = 0) {
        const baseGain = Math.max(0, amount / 20);
        if (!baseGain)
            return;
        const trainingPath = voiceMinutesDelta > 0 ? "$.training.voiceXp" : "$.training.chatXp";
        const now = Date.now();
        const today = new Date(now).toISOString().slice(0, 10);
        const yesterday = new Date(now - 86400000).toISOString().slice(0, 10);
        this.db.prepare(`UPDATE pets SET data = json_set(data,
            '$.xp', COALESCE(json_extract(data, '$.xp'), 0) + ? * CASE
                WHEN ? - json_extract(data, '$.hatchedAt') < ? THEN 1
                WHEN ? - json_extract(data, '$.hatchedAt') < ? THEN 0.7 ELSE 0.25 END,
            ?, COALESCE(json_extract(data, ?), 0) + ?,
            '$.training.lastTrainingDay', ?,
            '$.training.streak', CASE
                WHEN json_extract(data, '$.training.lastTrainingDay') = ? THEN MAX(1, COALESCE(json_extract(data, '$.training.streak'), 1))
                WHEN json_extract(data, '$.training.lastTrainingDay') = ? THEN COALESCE(json_extract(data, '$.training.streak'), 0) + 1
                ELSE 1 END)
            WHERE user_id = ?`).run(baseGain, now, pets_1.PET_STAGE_MS, now, 3 * pets_1.PET_STAGE_MS, trainingPath, trainingPath, amount, today, today, yesterday, userId);
    }
    sell(userId, petId, now = Date.now()) {
        return this.transaction(() => {
            const pet = this.get(petId);
            if (!pet || pet.userId !== userId)
                throw new Error("That pet is not in your inventory.");
            this.archivePetAsset(userId, "pet", pet.id, "pet_sold", pet, now, pet.id);
            this.db.prepare("DELETE FROM hatchery_showcase WHERE user_id = ? AND pet_id = ?").run(userId, petId);
            this.db.prepare("DELETE FROM pet_favorites WHERE user_id = ? AND pet_id = ?").run(userId, petId);
            this.db.prepare("DELETE FROM pet_recent WHERE user_id = ? AND pet_id = ?").run(userId, petId);
            this.db.prepare("DELETE FROM pets WHERE id = ?").run(petId);
            const removed = this.db.prepare("DELETE FROM selected WHERE user_id = ? AND pet_id = ?").run(userId, petId);
            if (Number(removed.changes) > 0) {
                const next = this.one("SELECT data FROM pets WHERE user_id = ? ORDER BY rowid LIMIT 1", userId);
                if (next)
                    this.db.prepare("INSERT INTO selected(user_id, pet_id) VALUES (?, ?)").run(userId, next.id);
            }
            return { value: (0, pets_1.getPetValuation)(pet, now), pet };
        });
    }
    breed(userId, firstId, secondId, random = Math.random, now = Date.now()) {
        return this.transaction(() => {
            if (firstId === secondId)
                throw new Error("Choose two different pets.");
            const first = this.get(firstId);
            const second = this.get(secondId);
            if (!first || !second || first.userId !== userId || second.userId !== userId)
                throw new Error("Both breeding pets must belong to you.");
            if (!(0, pets_1.canBreedPet)(first, now) || !(0, pets_1.canBreedPet)(second, now))
                throw new Error("Breeding pets must be at least 3 days old and rested for 2 days.");
            if ((0, pets_1.getPetSex)(first) === (0, pets_1.getPetSex)(second))
                throw new Error("Breeding requires one female and one male pet.");
            if (this.eggs(userId).length >= pets_1.PET_EGG_INVENTORY_CAP)
                throw new Error("Your egg inventory is full.");
            const species = random() < 0.5 ? pets_1.PET_SPECIES_BY_ID.get(first.speciesId) : pets_1.PET_SPECIES_BY_ID.get(second.speciesId);
            const egg = {
                id: (0, node_crypto_1.randomUUID)(), userId, speciesId: species.id, discoveredAt: now,
                generation: Math.max(first.generation, second.generation) + 1,
                parentIds: [first.id, second.id], genetics: (0, pets_1.breedPetGenetics)(first, second, random)
            };
            first.bredAt = now;
            second.bredAt = now;
            this.savePet(first);
            this.savePet(second);
            this.saveEgg(egg);
            return egg;
        });
    }
    imprint(userId, petId, now = Date.now()) {
        return this.transaction(() => {
            const pet = this.get(petId);
            if (!pet || pet.userId !== userId)
                throw new Error("That pet is not in your sanctuary.");
            if (!(pet.generation >= 1))
                throw new Error("Only bred pets can be imprinted.");
            if (now < pet.hatchedAt || now - pet.hatchedAt >= pets_1.PET_BREED_AGE_MS)
                throw new Error("Imprinting is only available before adulthood.");
            const progress = (0, pets_1.getPetImprintProgress)(pet);
            if (progress >= 100)
                throw new Error("This pet is already fully imprinted.");
            if (pet.imprint && now < pet.imprint.nextAt)
                throw new Error(`This pet can be imprinted again <t:${Math.floor(pet.imprint.nextAt / 1000)}:R>.`);
            pet.imprint = { progress: Math.min(100, progress + 20), nextAt: now + pets_1.PET_IMPRINT_INTERVAL_MS, lastOwnerId: userId };
            this.savePet(pet);
            return pet;
        });
    }
    rename(userId, petId, name) {
        const clean = name.trim().replace(/\s+/g, " ");
        if (clean.length < 2 || clean.length > 24)
            throw new Error("Pet names must be 2-24 characters.");
        return this.transaction(() => {
            const pet = this.get(petId);
            if (!pet || pet.userId !== userId)
                throw new Error("That pet is not in your inventory.");
            pet.name = clean;
            this.savePet(pet);
            return pet;
        });
    }
    offerTrade(guildId, sellerId, buyerId, petId, price, notes = "", now = Date.now()) {
        return this.transaction(() => {
            if (sellerId === buyerId)
                throw new Error("You cannot trade a pet to yourself.");
            const pet = this.get(petId);
            if (!pet || pet.userId !== sellerId)
                throw new Error("That pet is not in your sanctuary.");
            if (!Number.isSafeInteger(price) || price < 0 || price > pets_1.PET_VALUE_MAX) {
                throw new Error(`The asking price must be between 0 and ${pets_1.PET_VALUE_MAX.toLocaleString("en-US")} FN Token$.`);
            }
            if (this.one("SELECT data FROM trades WHERE pet_id = ? AND status = 'pending' LIMIT 1", petId)) {
                throw new Error("That pet already has an active trade offer.");
            }
            const offer = {
                id: (0, node_crypto_1.randomUUID)(), guildId, sellerId, buyerId, petId, price, status: "pending",
                createdAt: now, expiresAt: now + pets_1.PET_TRADE_EXPIRY_MS, completedAt: null, notes: notes.trim().slice(0, 300)
            };
            this.saveTrade(offer);
            return offer;
        });
    }
    getPetTrade(offerId) {
        return this.one("SELECT data FROM trades WHERE id = ?", offerId);
    }
    listPetTrades(userId) {
        this.expireTrades();
        return this.many("SELECT data FROM trades WHERE seller_id = ? OR buyer_id = ? ORDER BY created_at DESC", userId, userId);
    }
    prepareTradeAcceptance(offerId, buyerId, availableTokens, now = Date.now()) {
        this.expireTrades(now);
        const offer = this.getPetTrade(offerId);
        if (!offer || offer.status !== "pending" || offer.buyerId !== buyerId || offer.expiresAt <= now) {
            throw new Error("That pet offer is no longer available.");
        }
        if (!Number.isSafeInteger(availableTokens) || availableTokens < offer.price) {
            throw new Error(`You need ${offer.price.toLocaleString("en-US")} FN Token$ to accept this pet trade.`);
        }
        const pet = this.get(offer.petId);
        if (!pet || pet.userId !== offer.sellerId) {
            offer.status = "cancelled";
            offer.completedAt = now;
            this.saveTrade(offer);
            throw new Error("The seller no longer owns that pet; the offer was cancelled.");
        }
        return offer;
    }
    completeTrade(offerId, now = Date.now()) {
        const result = this.transaction(() => {
            const offer = this.getPetTrade(offerId);
            if (!offer || offer.status !== "pending")
                throw new Error("That pet trade is no longer available.");
            const pet = this.get(offer.petId);
            if (!pet || pet.userId !== offer.sellerId) {
                offer.status = "cancelled";
                offer.completedAt = now;
                this.saveTrade(offer);
                return null;
            }
            pet.userId = offer.buyerId;
            pet.battleCooldownUntil = Math.max(pet.battleCooldownUntil, now + 10 * 60000);
            offer.status = "completed";
            offer.completedAt = now;
            this.savePet(pet);
            this.saveTrade(offer);
            this.db.prepare("DELETE FROM selected WHERE user_id = ? AND pet_id = ?").run(offer.sellerId, pet.id);
            this.db.prepare("DELETE FROM hatchery_showcase WHERE user_id = ? AND pet_id = ?").run(offer.sellerId, pet.id);
            this.db.prepare("DELETE FROM pet_favorites WHERE user_id = ? AND pet_id = ?").run(offer.sellerId, pet.id);
            this.db.prepare("DELETE FROM pet_recent WHERE user_id = ? AND pet_id = ?").run(offer.sellerId, pet.id);
            this.db.prepare("INSERT OR IGNORE INTO selected(user_id, pet_id) VALUES (?, ?)").run(offer.buyerId, pet.id);
            return offer;
        });
        if (!result)
            throw new Error("The seller no longer owns that pet.");
        return result;
    }
    declineTrade(offerId, userId, now = Date.now()) {
        this.expireTrades(now);
        return this.transaction(() => {
            const offer = this.getPetTrade(offerId);
            if (!offer || offer.status !== "pending" || (offer.buyerId !== userId && offer.sellerId !== userId)) {
                throw new Error("That pet offer is no longer available to you.");
            }
            offer.status = offer.sellerId === userId ? "cancelled" : "declined";
            offer.completedAt = now;
            this.saveTrade(offer);
            return offer;
        });
    }
    expireTrades(now = Date.now()) {
        return this.transaction(() => {
            const expired = this.many("SELECT data FROM trades WHERE status = 'pending' AND expires_at <= ?", now);
            for (const offer of expired) {
                offer.status = "expired";
                offer.completedAt = now;
                this.saveTrade(offer);
            }
            return expired.length;
        });
    }
    listBattles(userId) {
        this.expireBattles();
        return this.many("SELECT data FROM battles WHERE challenger_id = ? OR defender_id = ? ORDER BY created_at DESC", userId, userId);
    }
    listBattlesForPet(petId) {
        return this.many(`SELECT data FROM battles
            WHERE json_extract(data, '$.challengerPetId') = ? OR json_extract(data, '$.defenderPetId') = ?
            ORDER BY created_at DESC`, petId, petId);
    }
    challenge(guildId, challengerId, challengerPetId, defenderId, now = Date.now()) {
        if (challengerId === defenderId)
            throw new Error("A pet cannot challenge itself.");
        this.expireBattles(now);
        return this.transaction(() => {
            const pet = this.get(challengerPetId);
            if (!pet || pet.userId !== challengerId)
                throw new Error("Choose one of your own pets.");
            if ((0, pets_1.getPetStage)(pet, now) === "baby")
                throw new Error("Baby pets cannot enter battles. Raise them to juvenile first.");
            if (pet.battleCooldownUntil > now)
                throw new Error(`That pet can battle again <t:${Math.floor(pet.battleCooldownUntil / 1000)}:R>.`);
            const defenderPet = this.selected(defenderId);
            if (!defenderPet)
                throw new Error("That player has no selected pet.");
            if ((0, pets_1.getPetStage)(defenderPet, now) === "baby")
                throw new Error("That player's selected pet is still a baby.");
            const existing = this.one(`SELECT data FROM battles WHERE status = 'pending'
                AND ((challenger_id = ? AND defender_id = ?) OR (challenger_id = ? AND defender_id = ?)) LIMIT 1`, challengerId, defenderId, defenderId, challengerId);
            if (existing)
                throw new Error("A battle challenge already exists between these players.");
            const battle = {
                id: (0, node_crypto_1.randomUUID)(), guildId, challengerId, defenderId, challengerPetId,
                defenderPetId: defenderPet.id, status: "pending", createdAt: now,
                expiresAt: now + exports.PET_BATTLE_EXPIRY_MS, completedAt: null,
                winnerUserId: null, winnerPetId: null, log: [], rewardXp: { winner: 500, loser: 150 }
            };
            this.saveBattle(battle);
            return battle;
        });
    }
    declineBattle(battleId, defenderId, now = Date.now()) {
        return this.transaction(() => {
            const battle = this.one("SELECT data FROM battles WHERE id = ?", battleId);
            if (!battle || battle.defenderId !== defenderId || battle.status !== "pending" || battle.expiresAt <= now) {
                throw new Error("That battle challenge is no longer available.");
            }
            battle.status = "declined";
            battle.completedAt = now;
            this.saveBattle(battle);
            return battle;
        });
    }
    acceptBattle(battleId, defenderId, random = Math.random, now = Date.now()) {
        return this.transaction(() => {
            const battle = this.one("SELECT data FROM battles WHERE id = ?", battleId);
            if (!battle || battle.defenderId !== defenderId || battle.status !== "pending" || battle.expiresAt <= now) {
                throw new Error("That battle challenge is stale or already resolved.");
            }
            const challenger = this.get(battle.challengerPetId);
            const defender = battle.defenderPetId ? this.get(battle.defenderPetId) : null;
            if (!challenger || !defender || challenger.userId !== battle.challengerId || defender.userId !== defenderId)
                throw new Error("One of the challenged pets is no longer available.");
            if (challenger.battleCooldownUntil > now || defender.battleCooldownUntil > now)
                throw new Error("One of the pets is still cooling down.");
            if ((0, pets_1.getPetStage)(challenger, now) === "baby" || (0, pets_1.getPetStage)(defender, now) === "baby")
                throw new Error("Baby pets cannot battle.");
            const result = (0, pets_1.simulatePetBattle)(challenger, defender, random, now);
            challenger.battleCooldownUntil = now + exports.PET_BATTLE_COOLDOWN_MS;
            defender.battleCooldownUntil = now + exports.PET_BATTLE_COOLDOWN_MS;
            challenger.training.battles++;
            defender.training.battles++;
            const winner = result.winner === challenger ? challenger : defender;
            const loser = result.winner === challenger ? defender : challenger;
            winner.training.wins++;
            winner.xp += battle.rewardXp.winner;
            loser.xp += battle.rewardXp.loser;
            battle.status = "completed";
            battle.completedAt = now;
            battle.winnerUserId = winner.userId;
            battle.winnerPetId = winner.id;
            battle.log = result.log;
            this.savePet(challenger);
            this.savePet(defender);
            this.saveBattle(battle);
            return battle;
        });
    }
    expireBattles(now = Date.now()) {
        return this.transaction(() => {
            const expired = this.many("SELECT data FROM battles WHERE status = 'pending' AND expires_at <= ?", now);
            for (const battle of expired) {
                battle.status = "expired";
                battle.completedAt = now;
                this.saveBattle(battle);
            }
            return expired.length;
        });
    }
}
exports.PetStore = PetStore;
