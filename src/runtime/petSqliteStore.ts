import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import {
    PET_BREED_AGE_MS, PET_EGG_HATCH_SURVIVAL, PET_EGG_INVENTORY_CAP, PET_INCUBATOR_RETRY_INTERVAL_MS,
    PET_HATCHERY_DESIGNS, PET_HATCHERY_SLOT_COUNT,
    PET_EGG_VOICE_GUARANTEE_MINUTES, PET_IMPRINT_INTERVAL_MS,
    PET_SPECIES_BY_ID, PET_STAGE_MS, PET_TRADE_EXPIRY_MS, PET_VALUE_MAX,
    applyWildEggGenetics, breedPetGenetics, canBreedPet, createBredPet, createOwnedPet, defaultPetHatcherySettings,
    defaultPetSnapshot,
    getPetBattleStats, getPetCollectionProgress, getPetEggDropChance, getPetImprintProgress, getPetLevel, getPetPhysicalAttributes, getPetSex, getPetStage,
    getPetValuation, normalizePetSnapshot, rollPetSpecies, simulatePetBattle,
    getPetEggSaleValue, isPetHatcheryColor, normalizePetHatcherySettings, type OwnedPet, type PetAncestor,
    type PetAssetArchiveEntry, type PetBattle, type PetEgg, type PetEggSaleQuote, type PetHatcherySettings,
    PET_CARD_BASE_STYLE_IDS, PET_CARD_EFFECTS,
    type PetCardEffectId, type PetCardStyleId, type PetCollectionProgress, type PetHatcherySettingsHistory, type PetHatchResult,
    type PetIncubatorState, type PetSnapshot, type PetTradeOffer
} from "../game/pets";

export const PET_BATTLE_COOLDOWN_MS = 60 * 60 * 1000;
export const PET_BATTLE_EXPIRY_MS = 15 * 60 * 1000;

export class PetStore {
    private readonly db: DatabaseSync;
    readonly databasePath: string;

    constructor(filePath: string) {
        this.databasePath = filePath.endsWith(".json") ? `${filePath.slice(0, -5)}.sqlite` : `${filePath}.sqlite`;
        fs.mkdirSync(path.dirname(this.databasePath), { recursive: true });
        const marker = `${this.databasePath}.initialized`;
        if (!fs.existsSync(this.databasePath) && [marker, `${this.databasePath}.bak`, `${this.databasePath}.bak.previous`, `${this.databasePath}-wal`, `${this.databasePath}-shm`].some(file => fs.existsSync(file))) {
            throw new Error("Pet SQLite database is missing but migration or backup records exist; refusing to re-import stale JSON.");
        }
        this.db = new DatabaseSync(this.databasePath);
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
            if (version && version.value !== "1") throw new Error("Unsupported pet SQLite schema version.");
            if (!version) {
                if (fs.existsSync(marker)) throw new Error("Pet SQLite schema marker is missing; refusing to re-import stale JSON.");
                for (const table of ["pets", "eggs", "selected", "ancestors", "trades", "battles"]) {
                    if (this.db.prepare(`SELECT 1 FROM ${table} LIMIT 1`).get()) {
                        throw new Error("Pet database contains records without a schema version; refusing migration.");
                    }
                }
                this.migrate(filePath);
            }
            this.assertNoSilentPetReset();
            if (!fs.existsSync(marker)) {
                const handle = fs.openSync(marker, "wx");
                try {
                    fs.writeFileSync(handle, "Pet SQLite database initialized.\n", "utf8");
                    fs.fsyncSync(handle);
                } finally {
                    fs.closeSync(handle);
                }
            }
        } catch (error) {
            this.db.close();
            throw error;
        }
    }

    close(): void {
        this.db.close();
    }

    backup(): void {
        const destination = `${this.databasePath}.bak`;
        const temporary = `${this.databasePath}.${randomUUID()}.backup.tmp`;
        try {
            this.assertNoBackupDemotion(destination);
            this.db.prepare("VACUUM INTO ?").run(temporary);
            const handle = fs.openSync(temporary, "r+");
            try {
                fs.fsyncSync(handle);
            } finally {
                fs.closeSync(handle);
            }
            if (fs.existsSync(destination)) fs.copyFileSync(destination, `${destination}.previous`);
            fs.renameSync(temporary, destination);
        } finally {
            if (fs.existsSync(temporary)) fs.rmSync(temporary);
        }
    }

    private countRecords(database: DatabaseSync, table: string): number {
        return Number(database.prepare(`SELECT COUNT(*) AS count FROM ${table}`).get()?.count || 0);
    }

    private assertNoSilentPetReset(): void {
        const backupPath = `${this.databasePath}.bak`;
        if (!fs.existsSync(backupPath)) return;
        const currentPets = this.countRecords(this.db, "pets");
        const currentArchive = this.countRecords(this.db, "pet_asset_archive");
        if (currentPets > 0 || currentArchive > 0) return;
        const backup = new DatabaseSync(backupPath, { readOnly: true });
        try {
            if (this.countRecords(backup, "pets") > 0 || this.countRecords(backup, "pet_asset_archive") > 0) {
                throw new Error(
                    "Pet database reset detected: the active store is empty while a backup contains pet records. "
                    + "Restore pets.sqlite from a verified backup before starting the bot."
                );
            }
        } finally {
            backup.close();
        }
    }

    private assertNoBackupDemotion(destination: string): void {
        if (!fs.existsSync(destination)) return;
        if (this.countRecords(this.db, "pets") > 0) return;
        const backup = new DatabaseSync(destination, { readOnly: true });
        try {
            const backupHasPets = this.countRecords(backup, "pets") > 0
                || this.countRecords(backup, "pet_asset_archive") > 0;
            if (backupHasPets) {
                throw new Error("Refusing to replace a non-empty pet backup with an empty active store.");
            }
        } finally {
            backup.close();
        }
    }

    private transaction<T>(operation: () => T): T {
        this.db.exec("BEGIN IMMEDIATE");
        try {
            const result = operation();
            this.db.exec("COMMIT");
            return result;
        } catch (error) {
            this.db.exec("ROLLBACK");
            throw error;
        }
    }

    private migrate(filePath: string): void {
        let snapshot: PetSnapshot = defaultPetSnapshot();
        if (fs.existsSync(filePath)) {
            const raw: unknown = JSON.parse(fs.readFileSync(filePath, "utf8"));
            if (!raw || typeof raw !== "object" || ![1, 2].includes(Number((raw as { schemaVersion?: unknown }).schemaVersion))) {
                throw new Error("Invalid legacy pet snapshot; SQLite migration aborted.");
            }
            const source = raw as Partial<PetSnapshot>;
            snapshot = normalizePetSnapshot(raw);
            for (const key of ["pets", "eggs", "battles", "trades"] as const) {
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
            fs.copyFileSync(filePath, `${filePath}.pre-sqlite-${randomUUID()}.bak`, fs.constants.COPYFILE_EXCL);
        } else if ([".bak", ".bak.1", ".bak.2"].some(suffix => fs.existsSync(`${filePath}${suffix}`))) {
            throw new Error("Legacy pet snapshot is missing but backups exist; restore it before migration.");
        }
        this.transaction(() => {
            for (const pet of snapshot.pets) this.savePet(pet);
            for (const egg of snapshot.eggs) this.saveEgg(egg);
            for (const trade of snapshot.trades) this.saveTrade(trade);
            for (const battle of snapshot.battles) this.saveBattle(battle);
            for (const [userId, petId] of Object.entries(snapshot.selectedPetIds)) {
                this.db.prepare("INSERT INTO selected(user_id, pet_id) VALUES (?, ?)").run(userId, petId);
            }
            this.db.prepare("INSERT INTO metadata(key, value) VALUES ('schema_version', '1')").run();
        });
    }

    private one<T>(sql: string, ...args: SQLInputValue[]): T | null {
        const row = this.db.prepare(sql).get(...args);
        return row ? JSON.parse(String(row.data)) as T : null;
    }

    private many<T>(sql: string, ...args: SQLInputValue[]): T[] {
        return this.db.prepare(sql).all(...args).map(row => JSON.parse(String(row.data)) as T);
    }

    private saveAncestor(ancestor: PetAncestor, update = false): void {
        const conflict = update ? "DO UPDATE SET data = excluded.data" : "DO NOTHING";
        this.db.prepare(`INSERT INTO ancestors(id, data) VALUES (?, ?) ON CONFLICT(id) ${conflict}`)
            .run(ancestor.id, JSON.stringify(ancestor));
    }

    private savePet(pet: OwnedPet): void {
        pet.phenotype.physicalAttributes = getPetPhysicalAttributes(pet);
        for (const ancestor of pet.lineage.ancestors || []) this.saveAncestor(ancestor);
        this.saveAncestor({
            id: pet.id, name: pet.name, speciesId: pet.speciesId,
            parentIds: [pet.lineage.parentOneId, pet.lineage.parentTwoId].filter((id): id is string => Boolean(id))
        }, true);
        const compact = { ...pet, lineage: { ...pet.lineage, ancestors: undefined } };
        this.db.prepare("INSERT INTO pets(id, user_id, data) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET user_id = excluded.user_id, data = excluded.data")
            .run(pet.id, pet.userId, JSON.stringify(compact));
    }

    private saveEgg(egg: PetEgg): void {
        for (const ancestor of egg.genetics?.ancestors || []) this.saveAncestor(ancestor);
        const genetics = egg.genetics ? { ...egg.genetics, ancestors: undefined } : undefined;
        this.db.prepare("INSERT INTO eggs(id, user_id, data) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET user_id = excluded.user_id, data = excluded.data")
            .run(egg.id, egg.userId, JSON.stringify({ ...egg, genetics }));
    }

    private archivePetAsset(
        userId: string,
        assetType: PetAssetArchiveEntry["assetType"],
        assetId: string,
        action: PetAssetArchiveEntry["action"],
        data: PetEgg | OwnedPet,
        createdAt: number,
        petId: string | null = null
    ): void {
        this.db.prepare(`INSERT INTO pet_asset_archive(id, user_id, asset_type, asset_id, pet_id, action, data, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
            .run(randomUUID(), userId, assetType, assetId, petId, action, JSON.stringify(data), Math.max(0, Math.floor(createdAt)));
    }

    petAssetArchive(userId: string, limit = 100): PetAssetArchiveEntry[] {
        const safeLimit = Math.max(1, Math.min(1_000, Math.floor(limit)));
        return this.db.prepare(`SELECT id, user_id, asset_type, asset_id, pet_id, action, data, created_at
            FROM pet_asset_archive WHERE user_id = ? ORDER BY created_at DESC LIMIT ?`)
            .all(userId, safeLimit)
            .map(row => ({
                id: String(row.id),
                userId: String(row.user_id),
                assetType: row.asset_type as PetAssetArchiveEntry["assetType"],
                assetId: String(row.asset_id),
                petId: row.pet_id === null || row.pet_id === undefined ? null : String(row.pet_id),
                action: row.action as PetAssetArchiveEntry["action"],
                data: JSON.parse(String(row.data)) as PetEgg | OwnedPet,
                createdAt: Number(row.created_at)
            }));
    }

    petAssetArchiveEntry(userId: string, archiveId: string): PetAssetArchiveEntry | null {
        const row = this.db.prepare(`SELECT id, user_id, asset_type, asset_id, pet_id, action, data, created_at
            FROM pet_asset_archive WHERE user_id = ? AND id = ?`).get(userId, archiveId);
        if (!row) return null;
        return {
            id: String(row.id),
            userId: String(row.user_id),
            assetType: row.asset_type as PetAssetArchiveEntry["assetType"],
            assetId: String(row.asset_id),
            petId: row.pet_id === null || row.pet_id === undefined ? null : String(row.pet_id),
            action: row.action as PetAssetArchiveEntry["action"],
            data: JSON.parse(String(row.data)) as PetEgg | OwnedPet,
            createdAt: Number(row.created_at)
        };
    }

    restorePetAssetFromArchive(userId: string, archiveId: string, now = Date.now()):
        { kind: "egg"; egg: PetEgg } | { kind: "pet"; pet: OwnedPet } {
        return this.transaction(() => {
            const entry = this.petAssetArchiveEntry(userId, archiveId);
            if (!entry) throw new Error("That recovery archive entry is no longer available.");
            if (entry.action === "egg_sold" || entry.action === "pet_sold") {
                throw new Error("Sold assets cannot be restored without an owner-managed balance correction.");
            }
            const saleConflict = this.db.prepare(`SELECT 1 FROM pet_asset_archive
                WHERE user_id = ? AND asset_id = ? AND action IN ('egg_sold', 'pet_sold') LIMIT 1`)
                .get(userId, entry.assetId);
            if (saleConflict) throw new Error("That archived asset was sold and cannot be restored automatically.");

            if (entry.assetType === "egg") {
                if (this.db.prepare("SELECT 1 FROM eggs WHERE id = ?").get(entry.assetId)) {
                    throw new Error("That egg is already active; no duplicate was created.");
                }
                const hatchedConflict = this.db.prepare(`SELECT 1 FROM pet_asset_archive
                    WHERE user_id = ? AND asset_id = ? AND action IN ('auto_hatch_survived', 'manual_hatch_survived')
                    AND asset_type = 'egg' LIMIT 1`).get(userId, entry.assetId);
                if (hatchedConflict) throw new Error("That egg already produced a pet and cannot be restored as another egg.");
                if (this.eggs(userId).length >= PET_EGG_INVENTORY_CAP) {
                    throw new Error(`That member's egg incubator is full at ${PET_EGG_INVENTORY_CAP} eggs.`);
                }
                const snapshot = normalizePetSnapshot({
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
                return { kind: "egg" as const, egg };
            }

            if (this.db.prepare("SELECT 1 FROM pets WHERE id = ?").get(entry.assetId)) {
                throw new Error("That pet is already active; no duplicate was created.");
            }
            const snapshot = normalizePetSnapshot({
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
            return { kind: "pet" as const, pet };
        });
    }

    queueMutationReveal(userId: string, petId: string, now = Date.now()): void {
        const pet = this.get(petId);
        if (!pet || pet.userId !== userId) throw new Error("That pet is not in your sanctuary.");
        const hasNewMutationRecord = pet.mutationRecords?.some(record => record.generation === pet.generation);
        if (!hasNewMutationRecord && pet.mutationRecords?.length) return;
        if (!hasNewMutationRecord && !pet.mutationCount) return;
        this.db.prepare(`INSERT INTO pet_mutation_reveals(pet_id, user_id, created_at, seen_at)
            VALUES (?, ?, ?, NULL) ON CONFLICT(pet_id) DO NOTHING`)
            .run(petId, userId, Math.max(0, Math.floor(now)));
    }

    pendingMutationRevealPets(userId: string, limit = 20): OwnedPet[] {
        const safeLimit = Math.max(1, Math.min(100, Math.floor(limit)));
        return this.db.prepare(`SELECT pet_id FROM pet_mutation_reveals
            WHERE user_id = ? AND seen_at IS NULL ORDER BY created_at, rowid LIMIT ?`)
            .all(userId, safeLimit)
            .map(row => this.get(String(row.pet_id)))
            .filter((pet): pet is OwnedPet => Boolean(pet && pet.userId === userId));
    }

    markMutationRevealSeen(userId: string, petId: string, now = Date.now()): void {
        const result = this.db.prepare(`UPDATE pet_mutation_reveals SET seen_at = ?
            WHERE user_id = ? AND pet_id = ? AND seen_at IS NULL`)
            .run(Math.max(0, Math.floor(now)), userId, petId);
        if (Number(result.changes) === 0) {
            const pet = this.get(petId);
            if (!pet || pet.userId !== userId) throw new Error("That mutation reveal is no longer available.");
        }
    }

    private saveTrade(trade: PetTradeOffer): void {
        this.db.prepare(`INSERT INTO trades(id, pet_id, seller_id, buyer_id, status, expires_at, created_at, data)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET status = excluded.status, data = excluded.data`)
            .run(trade.id, trade.petId, trade.sellerId, trade.buyerId, trade.status, trade.expiresAt, trade.createdAt, JSON.stringify(trade));
    }

    private saveBattle(battle: PetBattle): void {
        this.db.prepare(`INSERT INTO battles(id, challenger_id, defender_id, status, expires_at, created_at, data)
            VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET status = excluded.status, data = excluded.data`)
            .run(battle.id, battle.challengerId, battle.defenderId, battle.status, battle.expiresAt, battle.createdAt, JSON.stringify(battle));
    }

    private withAncestors(pet: OwnedPet): OwnedPet {
        const found: PetAncestor[] = [];
        const visited = new Set<string>();
        let ids = [pet.lineage.parentOneId, pet.lineage.parentTwoId].filter((id): id is string => Boolean(id));
        for (let generation = 0; generation < 3 && ids.length; generation++) {
            const next: string[] = [];
            for (const id of ids) {
                if (visited.has(id)) continue;
                visited.add(id);
                const ancestor = this.one<PetAncestor>("SELECT data FROM ancestors WHERE id = ?", id);
                if (ancestor) {
                    found.push(ancestor);
                    next.push(...ancestor.parentIds);
                }
            }
            ids = next;
        }
        return { ...pet, lineage: { ...pet.lineage, ancestors: found } };
    }

    list(userId: string): OwnedPet[] {
        return this.many<OwnedPet>("SELECT data FROM pets WHERE user_id = ? ORDER BY rowid", userId);
    }

    favoritePetIds(userId: string): string[] {
        return this.db.prepare("SELECT pet_id FROM pet_favorites WHERE user_id = ? ORDER BY created_at DESC")
            .all(userId)
            .map(row => String(row.pet_id));
    }

    favoritePets(userId: string): OwnedPet[] {
        return this.favoritePetIds(userId)
            .map(petId => this.get(petId))
            .filter((pet): pet is OwnedPet => Boolean(pet && pet.userId === userId));
    }

    recentPets(userId: string, limit = 20): OwnedPet[] {
        const safeLimit = Math.max(1, Math.min(100, Math.floor(limit)));
        return this.db.prepare("SELECT pet_id FROM pet_recent WHERE user_id = ? ORDER BY viewed_at DESC, rowid DESC LIMIT ?")
            .all(userId, safeLimit)
            .map(row => this.get(String(row.pet_id)))
            .filter((pet): pet is OwnedPet => Boolean(pet && pet.userId === userId));
    }

    toggleFavoritePet(userId: string, petId: string, now = Date.now()): boolean {
        return this.transaction(() => {
            const pet = this.get(petId);
            if (!pet || pet.userId !== userId) throw new Error("That pet is not in your sanctuary.");
            const existing = this.db.prepare(
                "SELECT 1 FROM pet_favorites WHERE user_id = ? AND pet_id = ?"
            ).get(userId, petId);
            if (existing) {
                this.db.prepare("DELETE FROM pet_favorites WHERE user_id = ? AND pet_id = ?").run(userId, petId);
                return false;
            }
            this.db.prepare("INSERT INTO pet_favorites(user_id, pet_id, created_at) VALUES (?, ?, ?)")
                .run(userId, petId, Math.max(0, Math.floor(now)));
            return true;
        });
    }

    syncPetCollections(userId: string, now = Date.now()): {
        progress: PetCollectionProgress[];
        newlyUnlockedStyles: PetCardStyleId[];
    } {
        const progress = getPetCollectionProgress(this.list(userId));
        const newlyUnlockedStyles: PetCardStyleId[] = [];
        this.transaction(() => {
            for (const set of progress.filter(item => item.complete)) {
                const inserted = this.db.prepare(`INSERT INTO pet_collection_claims(user_id, collection_id, claimed_at)
                    VALUES (?, ?, ?) ON CONFLICT(user_id, collection_id) DO NOTHING`)
                    .run(userId, set.id, Math.max(0, Math.floor(now)));
                if (Number(inserted.changes) > 0) {
                    const unlocked = this.db.prepare(`INSERT INTO pet_card_style_unlocks(user_id, style_id, source, unlocked_at)
                        VALUES (?, ?, ?, ?) ON CONFLICT(user_id, style_id) DO NOTHING`)
                        .run(userId, set.rewardStyle, `collection:${set.id}`, Math.max(0, Math.floor(now)));
                    if (Number(unlocked.changes) > 0) newlyUnlockedStyles.push(set.rewardStyle);
                }
            }
        });
        return { progress, newlyUnlockedStyles };
    }

    petCollectionProgress(userId: string): PetCollectionProgress[] {
        return getPetCollectionProgress(this.list(userId));
    }

    petCardStyleUnlocks(userId: string): Array<{ styleId: PetCardStyleId; source: string; unlockedAt: number }> {
        return this.db.prepare(`SELECT style_id, source, unlocked_at FROM pet_card_style_unlocks
            WHERE user_id = ? ORDER BY unlocked_at, style_id`)
            .all(userId)
            .map(row => ({
                styleId: String(row.style_id) as PetCardStyleId,
                source: String(row.source),
                unlockedAt: Number(row.unlocked_at)
            }));
    }

    availablePetCardStyleIds(userId: string): PetCardStyleId[] {
        return [...new Set([
            ...PET_CARD_BASE_STYLE_IDS,
            ...this.petCardStyleUnlocks(userId).map(item => item.styleId)
        ])];
    }

    setPetCardCustomization(
        userId: string,
        petId: string,
        customization: { styleId?: PetCardStyleId | "automatic"; effectId?: PetCardEffectId }
    ): OwnedPet {
        return this.transaction(() => {
            const pet = this.get(petId);
            if (!pet || pet.userId !== userId) throw new Error("That pet is not in your sanctuary.");
            if (customization.styleId !== undefined && customization.styleId !== "automatic"
                && !this.availablePetCardStyleIds(userId).includes(customization.styleId)) {
                throw new Error("That card style is locked. Complete its collection or Trophy milestone first.");
            }
            if (customization.effectId !== undefined
                && !PET_CARD_EFFECTS.some(effect => effect.id === customization.effectId)) {
                throw new Error("Choose a valid pet card effect.");
            }
            if (customization.styleId !== undefined) pet.cardStyleId = customization.styleId;
            if (customization.effectId !== undefined) pet.cardEffectId = customization.effectId;
            this.savePet(pet);
            return pet;
        });
    }

    listPetLoadouts(userId: string): Array<{
        slot: number;
        name: string;
        pets: OwnedPet[];
        updatedAt: number;
    }> {
        const rows = this.db.prepare(`SELECT slot, name, pet_ids, updated_at FROM pet_loadouts
            WHERE user_id = ? ORDER BY slot`).all(userId);
        return rows.map(row => {
            let ids: unknown;
            try {
                ids = JSON.parse(String(row.pet_ids));
            } catch {
                ids = [];
            }
            const petIds = Array.isArray(ids) ? ids.filter((id): id is string => typeof id === "string") : [];
            return {
                slot: Number(row.slot),
                name: String(row.name),
                pets: petIds
                    .map(petId => this.get(petId))
                    .filter((pet): pet is OwnedPet => Boolean(pet && pet.userId === userId))
                    .slice(0, 5),
                updatedAt: Number(row.updated_at)
            };
        });
    }

    addPetToLoadout(userId: string, slot: number, petId: string, now = Date.now()): {
        slot: number;
        name: string;
        pets: OwnedPet[];
        updatedAt: number;
    } {
        const safeSlot = Math.floor(slot);
        if (!Number.isInteger(safeSlot) || safeSlot < 0 || safeSlot > 2) {
            throw new Error("Choose loadout slot 1, 2 or 3.");
        }
        return this.transaction(() => {
            const pet = this.get(petId);
            if (!pet || pet.userId !== userId) throw new Error("That pet is not in your sanctuary.");
            const existing = this.listPetLoadouts(userId).find(loadout => loadout.slot === safeSlot);
            const pets = existing?.pets || [];
            const withoutDuplicate = pets.filter(item => item.id !== petId);
            if (withoutDuplicate.length >= 5) throw new Error("That loadout already contains five pets. Clear a slot first.");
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

    clearPetLoadout(userId: string, slot: number, now = Date.now()): void {
        const safeSlot = Math.floor(slot);
        if (!Number.isInteger(safeSlot) || safeSlot < 0 || safeSlot > 2) {
            throw new Error("Choose loadout slot 1, 2 or 3.");
        }
        this.db.prepare(`INSERT INTO pet_loadouts(user_id, slot, name, pet_ids, updated_at)
            VALUES (?, ?, ?, '[]', ?) ON CONFLICT(user_id, slot) DO UPDATE SET
            name = excluded.name, pet_ids = '[]', updated_at = excluded.updated_at`)
            .run(userId, safeSlot, `Loadout ${safeSlot + 1}`, Math.max(0, Math.floor(now)));
    }

    get(petId: string): OwnedPet | null {
        const pet = this.one<OwnedPet>("SELECT data FROM pets WHERE id = ?", petId);
        return pet ? this.withAncestors(pet) : null;
    }

    eggs(userId: string): PetEgg[] {
        return this.many<PetEgg>("SELECT data FROM eggs WHERE user_id = ? ORDER BY rowid", userId);
    }

    incubator(userId: string): PetIncubatorState {
        const row = this.db.prepare(
            "SELECT purchased_at, auto_hatch_enabled FROM incubators WHERE user_id = ?"
        ).get(userId);
        if (!row) return { tier: "standard", purchasedAt: null, autoHatchEnabled: false };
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

    upgradeIncubator(userId: string, now = Date.now()): PetIncubatorState {
        return this.transaction(() => {
            if (this.incubator(userId).tier === "augmented") {
                throw new Error("Your incubator is already augmented.");
            }
            this.db.prepare(`INSERT INTO incubators(user_id, purchased_at, auto_hatch_enabled)
                VALUES (?, ?, 1)`).run(userId, Math.max(0, Math.floor(now)));
            return this.incubator(userId);
        });
    }

    setIncubatorAutomation(userId: string, enabled: boolean): PetIncubatorState {
        return this.transaction(() => {
            const state = this.incubator(userId);
            if (state.tier !== "augmented") throw new Error("Purchase the Augmented Incubator before changing automation.");
            this.db.prepare("UPDATE incubators SET auto_hatch_enabled = ? WHERE user_id = ?")
                .run(enabled ? 1 : 0, userId);
            return this.incubator(userId);
        });
    }

    automaticIncubatorUserIds(): string[] {
        return this.db.prepare("SELECT user_id FROM incubators WHERE auto_hatch_enabled = 1 ORDER BY rowid")
            .all()
            .map(row => String(row.user_id));
    }

    hatcherySettings(userId: string): PetHatcherySettings {
        const row = this.db.prepare("SELECT data FROM hatchery_settings WHERE user_id = ?").get(userId);
        if (!row) return defaultPetHatcherySettings();
        return normalizePetHatcherySettings(JSON.parse(String(row.data)));
    }

    private saveHatcherySettings(
        userId: string,
        settings: PetHatcherySettings,
        changedAt: number
    ): PetHatcherySettings {
        const existing = this.db.prepare("SELECT updated_at FROM hatchery_settings WHERE user_id = ?").get(userId);
        const revision = Math.max(
            0,
            Math.floor(changedAt),
            existing ? Number(existing.updated_at) + 1 : 0
        );
        const normalized = normalizePetHatcherySettings({ ...settings, updatedAt: revision }, revision);
        const serialized = JSON.stringify(normalized);
        this.db.prepare(`INSERT INTO hatchery_settings(user_id, data, updated_at)
            VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at`)
            .run(userId, serialized, normalized.updatedAt);
        this.db.prepare(`INSERT INTO hatchery_settings_history(id, user_id, data, changed_at)
            VALUES (?, ?, ?, ?)`).run(randomUUID(), userId, serialized, normalized.updatedAt);
        this.db.prepare(`DELETE FROM hatchery_settings_history
            WHERE user_id = ? AND id NOT IN (
                SELECT id FROM hatchery_settings_history WHERE user_id = ?
                ORDER BY changed_at DESC, rowid DESC LIMIT 50
            )`).run(userId, userId);
        return normalized;
    }

    updateHatcherySettings(
        userId: string,
        changes: Partial<Pick<PetHatcherySettings, "primaryColor" | "secondaryColor" | "accentColor" | "design">>,
        now = Date.now()
    ): PetHatcherySettings {
        for (const key of ["primaryColor", "secondaryColor", "accentColor"] as const) {
            if (changes[key] !== undefined && !isPetHatcheryColor(changes[key])) {
                throw new Error("Hatchery colors must use a complete #RRGGBB hex code.");
            }
        }
        if (changes.design !== undefined && !PET_HATCHERY_DESIGNS.some(item => item.id === changes.design)) {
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

    resetHatcherySettings(userId: string, now = Date.now()): PetHatcherySettings {
        return this.transaction(() => this.saveHatcherySettings(userId, {
            ...defaultPetHatcherySettings(now),
            showcaseMode: this.hatcherySettings(userId).showcaseMode
        }, now));
    }

    hatcherySettingsHistory(userId: string, limit = 50): PetHatcherySettingsHistory[] {
        const safeLimit = Math.max(1, Math.min(100, Math.floor(limit)));
        return this.db.prepare(`SELECT id, data, changed_at FROM hatchery_settings_history
            WHERE user_id = ? ORDER BY changed_at DESC, rowid DESC LIMIT ?`)
            .all(userId, safeLimit)
            .map(row => ({
                id: String(row.id),
                settings: normalizePetHatcherySettings(JSON.parse(String(row.data)), Number(row.changed_at)),
                changedAt: Number(row.changed_at)
            }));
    }

    private rankedHatcheryPets(userId: string): OwnedPet[] {
        const pets = this.list(userId);
        return pets.sort((left, right) =>
            getPetBattleStats(right).power - getPetBattleStats(left).power
            || getPetLevel(right) - getPetLevel(left)
            || right.generation - left.generation
            || left.name.localeCompare(right.name)
        );
    }

    hatcheryShowcase(userId: string): Array<OwnedPet | null> {
        const settings = this.hatcherySettings(userId);
        if (settings.showcaseMode === "automatic") {
            const ranked = this.rankedHatcheryPets(userId).slice(0, PET_HATCHERY_SLOT_COUNT);
            return Array.from({ length: PET_HATCHERY_SLOT_COUNT }, (_, index) => ranked[index] || null);
        }
        const slots: Array<OwnedPet | null> = Array.from({ length: PET_HATCHERY_SLOT_COUNT }, () => null);
        const rows = this.db.prepare("SELECT slot, pet_id FROM hatchery_showcase WHERE user_id = ?").all(userId);
        for (const row of rows) {
            const slot = Number(row.slot);
            if (!Number.isInteger(slot) || slot < 0 || slot >= PET_HATCHERY_SLOT_COUNT) continue;
            const pet = this.get(String(row.pet_id));
            if (pet?.userId === userId) slots[slot] = pet;
        }
        return slots;
    }

    private seedManualHatcheryShowcase(userId: string, now: number): void {
        const settings = this.hatcherySettings(userId);
        if (settings.showcaseMode === "custom") return;
        const ranked = this.rankedHatcheryPets(userId).slice(0, PET_HATCHERY_SLOT_COUNT);
        this.db.prepare("DELETE FROM hatchery_showcase WHERE user_id = ?").run(userId);
        for (const [slot, pet] of ranked.entries()) {
            this.db.prepare("INSERT INTO hatchery_showcase(user_id, slot, pet_id) VALUES (?, ?, ?)")
                .run(userId, slot, pet.id);
        }
        this.saveHatcherySettings(userId, { ...settings, showcaseMode: "custom", updatedAt: now }, now);
    }

    setHatcheryShowcasePet(userId: string, slot: number, petId: string, now = Date.now()): Array<OwnedPet | null> {
        const safeSlot = Math.floor(slot);
        if (!Number.isInteger(safeSlot) || safeSlot < 0 || safeSlot >= PET_HATCHERY_SLOT_COUNT) {
            throw new Error(`Choose a hatchery compartment between 1 and ${PET_HATCHERY_SLOT_COUNT}.`);
        }
        return this.transaction(() => {
            const pet = this.get(petId);
            if (!pet || pet.userId !== userId) throw new Error("That pet is not in your sanctuary.");
            this.seedManualHatcheryShowcase(userId, now);
            const displaced = this.db.prepare(
                "SELECT pet_id FROM hatchery_showcase WHERE user_id = ? AND slot = ?"
            ).get(userId, safeSlot);
            const existing = this.db.prepare(
                "SELECT slot FROM hatchery_showcase WHERE user_id = ? AND pet_id = ?"
            ).get(userId, petId);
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

    addPetToHatcheryShowcase(userId: string, petId: string, now = Date.now()): {
        slot: number;
        pets: Array<OwnedPet | null>;
        replacedPetId: string | null;
    } {
        const pet = this.get(petId);
        if (!pet || pet.userId !== userId) throw new Error("That pet is not in your sanctuary.");
        const showcase = this.hatcheryShowcase(userId);
        const emptySlot = showcase.findIndex(item => item === null);
        let slot = emptySlot;
        if (slot < 0) {
            let weakestPower = Number.POSITIVE_INFINITY;
            for (let index = 0; index < showcase.length; index++) {
                const candidate = showcase[index];
                if (!candidate) continue;
                const power = getPetBattleStats(candidate).power;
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

    applyPetLoadoutToHatcheryShowcase(userId: string, slot: number, now = Date.now()): Array<OwnedPet | null> {
        const safeSlot = Math.floor(slot);
        const loadout = this.listPetLoadouts(userId).find(item => item.slot === safeSlot);
        if (!loadout?.pets.length) throw new Error("That loadout is empty.");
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

    clearHatcheryShowcaseSlot(userId: string, slot: number, now = Date.now()): Array<OwnedPet | null> {
        const safeSlot = Math.floor(slot);
        if (!Number.isInteger(safeSlot) || safeSlot < 0 || safeSlot >= PET_HATCHERY_SLOT_COUNT) {
            throw new Error(`Choose a hatchery compartment between 1 and ${PET_HATCHERY_SLOT_COUNT}.`);
        }
        return this.transaction(() => {
            this.seedManualHatcheryShowcase(userId, now);
            this.db.prepare("DELETE FROM hatchery_showcase WHERE user_id = ? AND slot = ?").run(userId, safeSlot);
            return this.hatcheryShowcase(userId);
        });
    }

    resetHatcheryShowcase(userId: string, now = Date.now()): Array<OwnedPet | null> {
        return this.transaction(() => {
            this.db.prepare("DELETE FROM hatchery_showcase WHERE user_id = ?").run(userId);
            const settings = this.hatcherySettings(userId);
            this.saveHatcherySettings(userId, { ...settings, showcaseMode: "automatic", updatedAt: now }, now);
            return this.hatcheryShowcase(userId);
        });
    }

    selected(userId: string): OwnedPet | null {
        const row = this.db.prepare("SELECT pet_id FROM selected WHERE user_id = ?").get(userId);
        const pet = row ? this.get(String(row.pet_id)) : null;
        if (pet?.userId === userId) return pet;
        const first = this.one<OwnedPet>("SELECT data FROM pets WHERE user_id = ? ORDER BY rowid LIMIT 1", userId);
        return first ? this.withAncestors(first) : null;
    }

    select(userId: string, petId: string): OwnedPet {
        const pet = this.get(petId);
        if (!pet || pet.userId !== userId) throw new Error("That pet is not in your inventory.");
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

    maybeDropEgg(userId: string, roll: () => number = Math.random, now = Date.now()): PetEgg | null {
        return this.maybeDropActivityEgg(userId, "message", roll, now);
    }

    maybeDropActivityEgg(
        userId: string,
        source: "message" | "voice",
        roll: () => number = Math.random,
        now = Date.now(),
        engagementXp = 0
    ): PetEgg | null {
        return this.transaction(() => {
            const count = this.db.prepare("SELECT COUNT(*) AS count FROM eggs WHERE user_id = ?").get(userId);
            if (Number(count?.count ?? 0) >= PET_EGG_INVENTORY_CAP) return null;

            const progress = this.db.prepare(
                "SELECT voice_minutes_since_drop FROM egg_drop_progress WHERE user_id = ?"
            ).get(userId);
            const storedVoiceMinutes = Number(progress?.voice_minutes_since_drop ?? 0);
            if (!Number.isSafeInteger(storedVoiceMinutes) || storedVoiceMinutes < 0) {
                throw new Error("Pet egg discovery progress is invalid.");
            }
            const voiceMinutes = source === "voice" ? storedVoiceMinutes + 1 : storedVoiceMinutes;
            const dropChance = getPetEggDropChance(source, engagementXp);
            const guaranteed = source === "voice" && voiceMinutes >= PET_EGG_VOICE_GUARANTEE_MINUTES;
            if (roll() >= dropChance && !guaranteed) {
                if (source === "voice") {
                    this.db.prepare(`INSERT INTO egg_drop_progress(user_id, voice_minutes_since_drop)
                        VALUES (?, ?) ON CONFLICT(user_id) DO UPDATE SET
                        voice_minutes_since_drop = excluded.voice_minutes_since_drop`).run(userId, voiceMinutes);
                }
                return null;
            }
            const egg: PetEgg = { id: randomUUID(), userId, speciesId: rollPetSpecies(roll).id, discoveredAt: now, generation: 0 };
            this.saveEgg(egg);
            this.db.prepare("DELETE FROM egg_drop_progress WHERE user_id = ?").run(userId);
            return egg;
        });
    }

    private hatchEggInTransaction(
        userId: string,
        egg: PetEgg,
        roll: () => number,
        now: number,
        automatic: boolean
    ): PetHatchResult {
        const species = PET_SPECIES_BY_ID.get(egg.speciesId);
        if (!species) throw new Error("That egg contains an unknown species.");
        const survived = roll() < PET_EGG_HATCH_SURVIVAL;
        let pet: OwnedPet | null = null;
        if (survived) {
            pet = egg.genetics
                ? createBredPet(userId, species, egg.genetics, egg.parentIds?.[0] || "", egg.parentIds?.[1] || "", egg.generation || 0, now)
                : createOwnedPet(userId, species, now, egg.generation || 0);
            if (!egg.genetics) applyWildEggGenetics(pet, roll);
            this.savePet(pet);
            if (species.rarity === "ultra-rare") {
                this.db.prepare(`INSERT INTO selected(user_id, pet_id) VALUES (?, ?)
                    ON CONFLICT(user_id) DO UPDATE SET pet_id = excluded.pet_id`).run(userId, pet.id);
            } else {
                this.db.prepare("INSERT OR IGNORE INTO selected(user_id, pet_id) VALUES (?, ?)").run(userId, pet.id);
            }
            this.archivePetAsset(
                userId, "egg", egg.id, automatic ? "auto_hatch_survived" : "manual_hatch_survived",
                egg, now, pet.id
            );
            this.archivePetAsset(
                userId, "pet", pet.id, automatic ? "auto_hatch_survived" : "manual_hatch_survived",
                pet, now, pet.id
            );
            this.db.prepare("DELETE FROM eggs WHERE id = ? AND user_id = ?").run(egg.id, userId);
            this.queueMutationReveal(userId, pet.id, now);
            return { eggId: egg.id, pet: this.withAncestors(pet), speciesId: egg.speciesId, survived: true, retained: false };
        }
        const retained = automatic || species.rarity === "ultra-rare";
        if (retained) {
            const retainedEgg: PetEgg = {
                ...egg,
                failedHatchCount: Math.max(0, Math.floor(egg.failedHatchCount || 0)) + 1,
                lastHatchFailureAt: now,
                autoHatchAfter: automatic ? now + PET_INCUBATOR_RETRY_INTERVAL_MS : 0
            };
            this.saveEgg(retainedEgg);
            this.archivePetAsset(
                userId, "egg", egg.id, automatic ? "auto_hatch_retained" : "manual_hatch_retained",
                retainedEgg, now
            );
            return { eggId: egg.id, pet: null, speciesId: egg.speciesId, survived: false, retained: true };
        }
        this.archivePetAsset(userId, "egg", egg.id, "manual_hatch_failed", egg, now);
        this.db.prepare("DELETE FROM eggs WHERE id = ? AND user_id = ?").run(egg.id, userId);
        return { eggId: egg.id, pet: null, speciesId: egg.speciesId, survived: false, retained: false };
    }

    hatch(userId: string, eggId: string, roll: () => number = Math.random, now = Date.now()): PetHatchResult {
        return this.transaction(() => {
            const egg = this.one<PetEgg>("SELECT data FROM eggs WHERE id = ? AND user_id = ?", eggId, userId);
            if (!egg) throw new Error("That egg is no longer in your inventory.");
            return this.hatchEggInTransaction(userId, egg, roll, now, false);
        });
    }

    autoHatchReadyEggs(
        userId: string,
        roll: () => number = Math.random,
        now = Date.now()
    ): PetHatchResult[] {
        const incubator = this.incubator(userId);
        if (incubator.tier !== "augmented" || !incubator.autoHatchEnabled) return [];
        return this.transaction(() => {
            const eggs = this.many<PetEgg>("SELECT data FROM eggs WHERE user_id = ? ORDER BY rowid", userId);
            return eggs
                .filter(egg => !Number.isFinite(egg.autoHatchAfter) || Number(egg.autoHatchAfter) <= now)
                .map(egg => this.hatchEggInTransaction(userId, egg, roll, now, true));
        });
    }

    quoteEggSale(userId: string, eggIds: readonly string[]): PetEggSaleQuote {
        const uniqueIds = [...new Set(eggIds.filter(id => typeof id === "string" && id.length > 0))];
        if (!uniqueIds.length) throw new Error("Select at least one egg to sell.");
        const eggs = uniqueIds.map(eggId => {
            const egg = this.one<PetEgg>("SELECT data FROM eggs WHERE id = ? AND user_id = ?", eggId, userId);
            if (!egg) throw new Error("One of the selected eggs is no longer in your incubator.");
            return egg;
        });
        return {
            eggIds: eggs.map(egg => egg.id),
            eggs,
            value: eggs.reduce((total, egg) => total + getPetEggSaleValue(egg), 0)
        };
    }

    sellEggs(userId: string, eggIds: readonly string[]): PetEggSaleQuote {
        const uniqueIds = [...new Set(eggIds.filter(id => typeof id === "string" && id.length > 0))];
        if (!uniqueIds.length) throw new Error("Select at least one egg to sell.");
        return this.transaction(() => {
            const quote = this.quoteEggSale(userId, uniqueIds);
            for (const eggId of quote.eggIds) {
                const egg = quote.eggs.find(item => item.id === eggId)!;
                this.archivePetAsset(userId, "egg", egg.id, "egg_sold", egg, Date.now());
                this.db.prepare("DELETE FROM eggs WHERE id = ? AND user_id = ?").run(eggId, userId);
            }
            return quote;
        });
    }

    awardPassiveXp(userId: string, amount: number, voiceMinutesDelta = 0): void {
        const baseGain = Math.max(0, amount / 20);
        if (!baseGain) return;
        const trainingPath = voiceMinutesDelta > 0 ? "$.training.voiceXp" : "$.training.chatXp";
        const now = Date.now();
        const today = new Date(now).toISOString().slice(0, 10);
        const yesterday = new Date(now - 86_400_000).toISOString().slice(0, 10);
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
            WHERE user_id = ?`).run(baseGain, now, PET_STAGE_MS, now, 3 * PET_STAGE_MS, trainingPath, trainingPath, amount, today, today, yesterday, userId);
    }

    sell(userId: string, petId: string, now = Date.now()): { value: number; pet: OwnedPet } {
        return this.transaction(() => {
            const pet = this.get(petId);
            if (!pet || pet.userId !== userId) throw new Error("That pet is not in your inventory.");
            this.archivePetAsset(userId, "pet", pet.id, "pet_sold", pet, now, pet.id);
            this.db.prepare("DELETE FROM hatchery_showcase WHERE user_id = ? AND pet_id = ?").run(userId, petId);
            this.db.prepare("DELETE FROM pet_favorites WHERE user_id = ? AND pet_id = ?").run(userId, petId);
            this.db.prepare("DELETE FROM pet_recent WHERE user_id = ? AND pet_id = ?").run(userId, petId);
            this.db.prepare("DELETE FROM pets WHERE id = ?").run(petId);
            const removed = this.db.prepare("DELETE FROM selected WHERE user_id = ? AND pet_id = ?").run(userId, petId);
            if (Number(removed.changes) > 0) {
                const next = this.one<OwnedPet>("SELECT data FROM pets WHERE user_id = ? ORDER BY rowid LIMIT 1", userId);
                if (next) this.db.prepare("INSERT INTO selected(user_id, pet_id) VALUES (?, ?)").run(userId, next.id);
            }
            return { value: getPetValuation(pet, now), pet };
        });
    }

    breed(userId: string, firstId: string, secondId: string, random: () => number = Math.random, now = Date.now()): PetEgg {
        return this.transaction(() => {
            if (firstId === secondId) throw new Error("Choose two different pets.");
            const first = this.get(firstId);
            const second = this.get(secondId);
            if (!first || !second || first.userId !== userId || second.userId !== userId) throw new Error("Both breeding pets must belong to you.");
            if (!canBreedPet(first, now) || !canBreedPet(second, now)) throw new Error("Breeding pets must be at least 3 days old and rested for 2 days.");
            if (getPetSex(first) === getPetSex(second)) throw new Error("Breeding requires one female and one male pet.");
            if (this.eggs(userId).length >= PET_EGG_INVENTORY_CAP) throw new Error("Your egg inventory is full.");
            const species = random() < 0.5 ? PET_SPECIES_BY_ID.get(first.speciesId)! : PET_SPECIES_BY_ID.get(second.speciesId)!;
            const egg: PetEgg = {
                id: randomUUID(), userId, speciesId: species.id, discoveredAt: now,
                generation: Math.max(first.generation, second.generation) + 1,
                parentIds: [first.id, second.id], genetics: breedPetGenetics(first, second, random)
            };
            first.bredAt = now;
            second.bredAt = now;
            this.savePet(first);
            this.savePet(second);
            this.saveEgg(egg);
            return egg;
        });
    }

    imprint(userId: string, petId: string, now = Date.now()): OwnedPet {
        return this.transaction(() => {
            const pet = this.get(petId);
            if (!pet || pet.userId !== userId) throw new Error("That pet is not in your sanctuary.");
            if (!(pet.generation >= 1)) throw new Error("Only bred pets can be imprinted.");
            if (now < pet.hatchedAt || now - pet.hatchedAt >= PET_BREED_AGE_MS) throw new Error("Imprinting is only available before adulthood.");
            const progress = getPetImprintProgress(pet);
            if (progress >= 100) throw new Error("This pet is already fully imprinted.");
            if (pet.imprint && now < pet.imprint.nextAt) throw new Error(`This pet can be imprinted again <t:${Math.floor(pet.imprint.nextAt / 1000)}:R>.`);
            pet.imprint = { progress: Math.min(100, progress + 20), nextAt: now + PET_IMPRINT_INTERVAL_MS, lastOwnerId: userId };
            this.savePet(pet);
            return pet;
        });
    }

    rename(userId: string, petId: string, name: string): OwnedPet {
        const clean = name.trim().replace(/\s+/g, " ");
        if (clean.length < 2 || clean.length > 24) throw new Error("Pet names must be 2-24 characters.");
        return this.transaction(() => {
            const pet = this.get(petId);
            if (!pet || pet.userId !== userId) throw new Error("That pet is not in your inventory.");
            pet.name = clean;
            this.savePet(pet);
            return pet;
        });
    }

    offerTrade(guildId: string, sellerId: string, buyerId: string, petId: string, price: number, notes = "", now = Date.now()): PetTradeOffer {
        return this.transaction(() => {
            if (sellerId === buyerId) throw new Error("You cannot trade a pet to yourself.");
            const pet = this.get(petId);
            if (!pet || pet.userId !== sellerId) throw new Error("That pet is not in your sanctuary.");
            if (!Number.isSafeInteger(price) || price < 0 || price > PET_VALUE_MAX) {
                throw new Error(`The asking price must be between 0 and ${PET_VALUE_MAX.toLocaleString("en-US")} FN Token$.`);
            }
            if (this.one<PetTradeOffer>("SELECT data FROM trades WHERE pet_id = ? AND status = 'pending' LIMIT 1", petId)) {
                throw new Error("That pet already has an active trade offer.");
            }
            const offer: PetTradeOffer = {
                id: randomUUID(), guildId, sellerId, buyerId, petId, price, status: "pending",
                createdAt: now, expiresAt: now + PET_TRADE_EXPIRY_MS, completedAt: null, notes: notes.trim().slice(0, 300)
            };
            this.saveTrade(offer);
            return offer;
        });
    }

    getPetTrade(offerId: string): PetTradeOffer | null {
        return this.one<PetTradeOffer>("SELECT data FROM trades WHERE id = ?", offerId);
    }

    listPetTrades(userId: string): PetTradeOffer[] {
        this.expireTrades();
        return this.many<PetTradeOffer>("SELECT data FROM trades WHERE seller_id = ? OR buyer_id = ? ORDER BY created_at DESC", userId, userId);
    }

    prepareTradeAcceptance(offerId: string, buyerId: string, availableTokens: number, now = Date.now()): PetTradeOffer {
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

    completeTrade(offerId: string, now = Date.now()): PetTradeOffer {
        const result = this.transaction(() => {
            const offer = this.getPetTrade(offerId);
            if (!offer || offer.status !== "pending") throw new Error("That pet trade is no longer available.");
            const pet = this.get(offer.petId);
            if (!pet || pet.userId !== offer.sellerId) {
                offer.status = "cancelled";
                offer.completedAt = now;
                this.saveTrade(offer);
                return null;
            }
            pet.userId = offer.buyerId;
            pet.battleCooldownUntil = Math.max(pet.battleCooldownUntil, now + 10 * 60_000);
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
        if (!result) throw new Error("The seller no longer owns that pet.");
        return result;
    }

    declineTrade(offerId: string, userId: string, now = Date.now()): PetTradeOffer {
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

    expireTrades(now = Date.now()): number {
        return this.transaction(() => {
            const expired = this.many<PetTradeOffer>("SELECT data FROM trades WHERE status = 'pending' AND expires_at <= ?", now);
            for (const offer of expired) {
                offer.status = "expired";
                offer.completedAt = now;
                this.saveTrade(offer);
            }
            return expired.length;
        });
    }

    listBattles(userId: string): PetBattle[] {
        this.expireBattles();
        return this.many<PetBattle>("SELECT data FROM battles WHERE challenger_id = ? OR defender_id = ? ORDER BY created_at DESC", userId, userId);
    }

    listBattlesForPet(petId: string): PetBattle[] {
        return this.many<PetBattle>(`SELECT data FROM battles
            WHERE json_extract(data, '$.challengerPetId') = ? OR json_extract(data, '$.defenderPetId') = ?
            ORDER BY created_at DESC`, petId, petId);
    }

    challenge(guildId: string, challengerId: string, challengerPetId: string, defenderId: string, now = Date.now()): PetBattle {
        if (challengerId === defenderId) throw new Error("A pet cannot challenge itself.");
        this.expireBattles(now);
        return this.transaction(() => {
            const pet = this.get(challengerPetId);
            if (!pet || pet.userId !== challengerId) throw new Error("Choose one of your own pets.");
            if (getPetStage(pet, now) === "baby") throw new Error("Baby pets cannot enter battles. Raise them to juvenile first.");
            if (pet.battleCooldownUntil > now) throw new Error(`That pet can battle again <t:${Math.floor(pet.battleCooldownUntil / 1000)}:R>.`);
            const defenderPet = this.selected(defenderId);
            if (!defenderPet) throw new Error("That player has no selected pet.");
            if (getPetStage(defenderPet, now) === "baby") throw new Error("That player's selected pet is still a baby.");
            const existing = this.one<PetBattle>(`SELECT data FROM battles WHERE status = 'pending'
                AND ((challenger_id = ? AND defender_id = ?) OR (challenger_id = ? AND defender_id = ?)) LIMIT 1`,
            challengerId, defenderId, defenderId, challengerId);
            if (existing) throw new Error("A battle challenge already exists between these players.");
            const battle: PetBattle = {
                id: randomUUID(), guildId, challengerId, defenderId, challengerPetId,
                defenderPetId: defenderPet.id, status: "pending", createdAt: now,
                expiresAt: now + PET_BATTLE_EXPIRY_MS, completedAt: null,
                winnerUserId: null, winnerPetId: null, log: [], rewardXp: { winner: 500, loser: 150 }
            };
            this.saveBattle(battle);
            return battle;
        });
    }

    declineBattle(battleId: string, defenderId: string, now = Date.now()): PetBattle {
        return this.transaction(() => {
            const battle = this.one<PetBattle>("SELECT data FROM battles WHERE id = ?", battleId);
            if (!battle || battle.defenderId !== defenderId || battle.status !== "pending" || battle.expiresAt <= now) {
                throw new Error("That battle challenge is no longer available.");
            }
            battle.status = "declined";
            battle.completedAt = now;
            this.saveBattle(battle);
            return battle;
        });
    }

    acceptBattle(battleId: string, defenderId: string, random: () => number = Math.random, now = Date.now()): PetBattle {
        return this.transaction(() => {
            const battle = this.one<PetBattle>("SELECT data FROM battles WHERE id = ?", battleId);
            if (!battle || battle.defenderId !== defenderId || battle.status !== "pending" || battle.expiresAt <= now) {
                throw new Error("That battle challenge is stale or already resolved.");
            }
            const challenger = this.get(battle.challengerPetId);
            const defender = battle.defenderPetId ? this.get(battle.defenderPetId) : null;
            if (!challenger || !defender || challenger.userId !== battle.challengerId || defender.userId !== defenderId) throw new Error("One of the challenged pets is no longer available.");
            if (challenger.battleCooldownUntil > now || defender.battleCooldownUntil > now) throw new Error("One of the pets is still cooling down.");
            if (getPetStage(challenger, now) === "baby" || getPetStage(defender, now) === "baby") throw new Error("Baby pets cannot battle.");
            const result = simulatePetBattle(challenger, defender, random, now);
            challenger.battleCooldownUntil = now + PET_BATTLE_COOLDOWN_MS;
            defender.battleCooldownUntil = now + PET_BATTLE_COOLDOWN_MS;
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

    expireBattles(now = Date.now()): number {
        return this.transaction(() => {
            const expired = this.many<PetBattle>("SELECT data FROM battles WHERE status = 'pending' AND expires_at <= ?", now);
            for (const battle of expired) {
                battle.status = "expired";
                battle.completedAt = now;
                this.saveBattle(battle);
            }
            return expired.length;
        });
    }
}
