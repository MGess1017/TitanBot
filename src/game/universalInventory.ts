import { COSMETICS, grantCosmetic, type CosmeticRarity, type CosmeticState } from "./cosmetics";
import { ITEM_DEFS, type ItemDef } from "./catalog";

export const INVENTORY_METADATA_VERSION = 1;
export const MAX_REWARD_RECEIPTS = 500;
export const MAX_INVENTORY_FAVORITES = 100;
export const MAX_LOCKED_ITEMS = 250;

export type InventoryCategory =
    | "cosmetic" | "achievement" | "raid" | "pet" | "consumable"
    | "collection" | "currency" | "event";

export type InventoryMetadataState = {
    schemaVersion: typeof INVENTORY_METADATA_VERSION;
    favoriteIds: string[];
    lockedIds: string[];
    rewardReceipts: Array<{ claimId: string; source: string; at: number }>;
};

export type UniversalInventoryView = {
    id: string;
    name: string;
    description: string;
    category: InventoryCategory;
    kind: string;
    rarity: CosmeticRarity | string;
    quantity: number;
    stackable: boolean;
    favorite: boolean;
    locked: boolean;
    equipped: boolean;
    emoji?: string;
};

export type RewardBundle = {
    tokens?: number;
    xp?: number;
    reputation?: number;
    achievementPoints?: number;
    prestigePoints?: number;
    items?: Array<{ id: string; quantity?: number }>;
    cosmeticIds?: string[];
    petIds?: string[];
    guildContribution?: number;
};

export type RewardState = {
    inventory: Record<string, number>;
    cosmetics: CosmeticState;
    inventoryMeta: InventoryMetadataState;
    fnTokens: number;
    xp: number;
    prestige: number;
};

export function defaultInventoryMetadata(): InventoryMetadataState {
    return {
        schemaVersion: INVENTORY_METADATA_VERSION,
        favoriteIds: [],
        lockedIds: [],
        rewardReceipts: []
    };
}

function knownItem(id: string): boolean {
    return Boolean(ITEM_DEFS[id] || COSMETICS.some(item => item.id === id));
}

export function normalizeInventoryMetadata(raw: unknown): InventoryMetadataState {
    const source = raw && typeof raw === "object" ? raw as Partial<InventoryMetadataState> : {};
    const receipts = Array.isArray(source.rewardReceipts) ? source.rewardReceipts : [];
    const seenClaims = new Set<string>();
    return {
        schemaVersion: INVENTORY_METADATA_VERSION,
        favoriteIds: [...new Set(Array.isArray(source.favoriteIds) ? source.favoriteIds : [])]
            .filter((id): id is string => typeof id === "string" && knownItem(id))
            .slice(0, MAX_INVENTORY_FAVORITES),
        lockedIds: [...new Set(Array.isArray(source.lockedIds) ? source.lockedIds : [])]
            .filter((id): id is string => typeof id === "string" && knownItem(id))
            .slice(0, MAX_LOCKED_ITEMS),
        rewardReceipts: receipts.filter(receipt => {
            if (!receipt || typeof receipt !== "object") return false;
            const candidate = receipt as Partial<InventoryMetadataState["rewardReceipts"][number]>;
            if (typeof candidate.claimId !== "string" || !candidate.claimId || seenClaims.has(candidate.claimId)) return false;
            seenClaims.add(candidate.claimId);
            return typeof candidate.source === "string" && typeof candidate.at === "number";
        }) as InventoryMetadataState["rewardReceipts"]
    };
}

function categoryFor(item: ItemDef): InventoryCategory {
    if (item.kind === "consumable") return "consumable";
    if (["collectible", "achievement", "token"].includes(item.kind || "")) return "collection";
    if (["crate", "key", "intel", "resource", "weapon", "armor", "module"].includes(item.kind || "")) return "raid";
    return "raid";
}

export function buildUniversalInventory(
    inventory: Record<string, number>,
    cosmetics: CosmeticState,
    metadata: InventoryMetadataState
): UniversalInventoryView[] {
    const stackItems = Object.entries(inventory)
        .filter(([, quantity]) => quantity > 0)
        .map(([id, quantity]) => {
            const item = ITEM_DEFS[id] || {
                id, name: id, desc: "Unknown legacy inventory item.", rarity: "common", price: 0
            };
            return {
                id,
                name: item.name,
                description: item.desc,
                category: categoryFor(item),
                kind: item.kind || "item",
                rarity: item.rarity,
                quantity,
                stackable: true,
                favorite: metadata.favoriteIds.includes(id),
                locked: metadata.lockedIds.includes(id),
                equipped: false
            } satisfies UniversalInventoryView;
        });
    const cosmeticItems = COSMETICS
        .filter(item => cosmetics.owned.includes(item.id))
        .map(item => ({
            id: item.id,
            name: item.name,
            description: item.description,
            category: "cosmetic" as const,
            kind: item.kind,
            rarity: item.rarity || "common",
            quantity: 1,
            stackable: false,
            favorite: metadata.favoriteIds.includes(item.id) || cosmetics.favorites.includes(item.id),
            locked: metadata.lockedIds.includes(item.id),
            equipped: item.id === cosmetics.themeId
                || item.id === cosmetics.titleId
                || cosmetics.badgeIds.includes(item.id)
                || cosmetics.emojiIds.includes(item.id)
                || cosmetics.loadout[item.kind] === item.id,
            ...(item.emoji ? { emoji: item.emoji } : {})
        }));
    return [...stackItems, ...cosmeticItems];
}

export function filterUniversalInventory(
    items: UniversalInventoryView[],
    options: { query?: string; category?: InventoryCategory; rarity?: string; favoritesOnly?: boolean; sort?: "name" | "rarity" | "quantity" } = {}
): UniversalInventoryView[] {
    const query = options.query?.trim().toLowerCase();
    const rarityWeight: Record<string, number> = {
        common: 1, uncommon: 2, rare: 3, epic: 4, legendary: 5, mythic: 6
    };
    const filtered = items.filter(item =>
        (!query || `${item.name} ${item.description} ${item.id}`.toLowerCase().includes(query))
        && (!options.category || item.category === options.category)
        && (!options.rarity || item.rarity === options.rarity)
        && (!options.favoritesOnly || item.favorite)
    );
    if (options.sort === "rarity") {
        return filtered.sort((a, b) => (rarityWeight[b.rarity] || 0) - (rarityWeight[a.rarity] || 0) || a.name.localeCompare(b.name));
    }
    if (options.sort === "quantity") return filtered.sort((a, b) => b.quantity - a.quantity || a.name.localeCompare(b.name));
    return filtered.sort((a, b) => a.name.localeCompare(b.name));
}

export function toggleInventoryFlag(
    metadata: InventoryMetadataState,
    itemId: string,
    kind: "favorite" | "locked"
): boolean {
    if (!knownItem(itemId)) return false;
    const field = kind === "favorite" ? metadata.favoriteIds : metadata.lockedIds;
    const limit = kind === "favorite" ? MAX_INVENTORY_FAVORITES : MAX_LOCKED_ITEMS;
    const index = field.indexOf(itemId);
    if (index >= 0) {
        field.splice(index, 1);
        return false;
    }
    if (field.length >= limit) throw new Error(`Your ${kind} list is full.`);
    field.push(itemId);
    return true;
}

export function grantUniversalReward(
    state: RewardState,
    reward: RewardBundle,
    claimId: string,
    source: string,
    now = Date.now()
): { duplicate: boolean; granted: RewardBundle } {
    const cleanClaimId = claimId.trim();
    const cleanSource = source.trim();
    if (!cleanClaimId || cleanClaimId.length > 200 || !cleanSource || cleanSource.length > 100 || !Number.isSafeInteger(now) || now <= 0) {
        throw new Error("Invalid reward claim receipt.");
    }
    if (state.inventoryMeta.rewardReceipts.some(receipt => receipt.claimId === cleanClaimId)) {
        return { duplicate: true, granted: {} };
    }
    const amount = (raw: number | undefined): number => {
        if (raw === undefined) return 0;
        if (!Number.isFinite(raw) || raw < 0) throw new Error("Reward amounts must be finite and non-negative.");
        const value = Math.floor(raw);
        if (!Number.isSafeInteger(value)) throw new Error("Reward amount exceeds the supported safe range.");
        return value;
    };
    const tokens = amount(reward.tokens);
    const xp = amount(reward.xp);
    const prestigePoints = amount(reward.prestigePoints);
    if (!Number.isSafeInteger(state.fnTokens + tokens) || !Number.isSafeInteger(state.xp + xp)
        || !Number.isSafeInteger(state.prestige + prestigePoints)) {
        throw new Error("Reward would exceed the supported safe range.");
    }
    const rewardItems = (reward.items || [])
        .filter(item => ITEM_DEFS[item.id])
        .map(item => ({ id: item.id, quantity: amount(item.quantity ?? 1) }))
        .filter(item => item.quantity > 0);
    for (const item of rewardItems) {
        if (!Number.isSafeInteger((state.inventory[item.id] || 0) + item.quantity)) {
            throw new Error("Reward inventory quantity exceeds the supported safe range.");
        }
    }

    const granted: RewardBundle = {};
    if (tokens > 0) {
        granted.tokens = tokens;
        state.fnTokens += granted.tokens;
    }
    if (xp > 0) {
        granted.xp = xp;
        state.xp += granted.xp;
    }
    if (prestigePoints > 0) {
        granted.prestigePoints = prestigePoints;
        state.prestige += granted.prestigePoints;
    }
    if (rewardItems.length) {
        granted.items = [];
        for (const item of rewardItems) {
            const quantity = item.quantity;
            state.inventory[item.id] = (state.inventory[item.id] || 0) + quantity;
            granted.items.push({ id: item.id, quantity });
        }
    }
    if (reward.cosmeticIds?.length) {
        granted.cosmeticIds = [];
        for (const id of reward.cosmeticIds) {
            if (grantCosmetic(state.cosmetics, id)) granted.cosmeticIds.push(id);
        }
    }
    if (reward.reputation || reward.achievementPoints || reward.guildContribution || reward.petIds?.length) {
        granted.reputation = Math.max(0, Math.floor(reward.reputation || 0));
        granted.achievementPoints = Math.max(0, Math.floor(reward.achievementPoints || 0));
        granted.guildContribution = Math.max(0, Math.floor(reward.guildContribution || 0));
        granted.petIds = reward.petIds?.slice(0, 10);
    }
    state.inventoryMeta.rewardReceipts.push({ claimId: cleanClaimId, source: cleanSource, at: now });
    return { duplicate: false, granted };
}
