import path from "node:path";
import { addTokens, ensureUser, getTokens, removeTokens } from "../../utils";
import { PetStore } from "../../runtime/petStore";
import {
    PET_AUGMENTED_INCUBATOR_COST, PET_INCUBATOR_AUTO_INTERVAL_MS, getPetEggDropChance,
    settlePetTradePayment, type PetEggSaleQuote, type PetIncubatorState
} from "../../game/pets";
import { BOT_SRC_DIR } from "./paths";
import { appendAuditEvent } from "./audit";
import { runAsyncWithBoundary } from "./metrics";

let store: PetStore | undefined;
export function getPetStore(): PetStore {
    if (!store) {
        const opened = new PetStore(path.resolve(BOT_SRC_DIR, "..", "src", "data", "pets.json"));
        try {
            opened.backup();
        } catch (error) {
            opened.close();
            throw error;
        }
        store = opened;
        setInterval(() => {
            try {
                opened.backup();
            } catch (error) {
                console.error("[pets] SQLite backup failed:", error);
            }
        }, 6 * 60 * 60 * 1000).unref();
        setTimeout(() => runAsyncWithBoundary("petAutomaticIncubationStartup", async () => {
            processAutomaticPetIncubation();
        }), 1000).unref();
        setInterval(() => runAsyncWithBoundary("petAutomaticIncubation", async () => {
            processAutomaticPetIncubation();
        }), PET_INCUBATOR_AUTO_INTERVAL_MS).unref();
    }
    return store;
}

export function backupPetStore(): void {
    if (store) store.backup();
}

export function startPetIncubatorAutomation(): void {
    getPetStore();
}

export function onPetEngagementXp(userId: string, xpDelta: number, voiceMinutesDelta = 0): void {
    getPetStore().awardPassiveXp(userId, xpDelta, voiceMinutesDelta);
}

type PetHatchResult = ReturnType<PetStore["autoHatchReadyEggs"]>[number];

function recordAutomaticHatches(userId: string, results: PetHatchResult[]): void {
    for (const result of results) {
        appendAuditEvent(result.survived
            ? "pet_auto_hatched"
            : result.retained ? "pet_auto_egg_retained" : "pet_auto_egg_died", {
            userId,
            eggId: result.eggId,
            speciesId: result.speciesId,
            petId: result.pet?.id || null,
            retained: result.retained
        });
    }
}

export function onPetEggDiscovery(guildId: string, userId: string, source: "message" | "voice", attempts: number): void {
    const petStore = getPetStore();
    const engagementXp = source === "voice"
        ? Math.max(0, Number(ensureUser(userId).xp) || 0)
        : 0;
    const dropChance = getPetEggDropChance(source, engagementXp);
    for (let i = 0; i < attempts; i++) {
        const egg = petStore.maybeDropActivityEgg(userId, source, Math.random, Date.now(), engagementXp);
        if (!egg) continue;
        appendAuditEvent("pet_egg_found", {
            guildId, userId, eggId: egg.id, speciesId: egg.speciesId, source,
            engagementXp, dropChance
        });
        const incubator = petStore.incubator(userId);
        if (incubator.tier === "augmented" && incubator.autoHatchEnabled) {
            recordAutomaticHatches(userId, petStore.autoHatchReadyEggs(userId));
        }
    }
}

export function processAutomaticPetIncubation(): number {
    if (!store) return 0;
    let processed = 0;
    for (const userId of store.automaticIncubatorUserIds()) {
        const results = store.autoHatchReadyEggs(userId);
        processed += results.length;
        recordAutomaticHatches(userId, results);
    }
    return processed;
}

export function purchaseAugmentedIncubator(userId: string): {
    incubator: PetIncubatorState;
    hatched: PetHatchResult[];
    cost: number;
    wallet: number;
} {
    const petStore = getPetStore();
    if (petStore.incubator(userId).tier === "augmented") throw new Error("Your incubator is already augmented.");
    const balance = getTokens(userId);
    if (balance < PET_AUGMENTED_INCUBATOR_COST) {
        throw new Error(`You need ${PET_AUGMENTED_INCUBATOR_COST.toLocaleString("en-US")} FN Token$ for the Augmented Incubator. Wallet: ${balance.toLocaleString("en-US")}.`);
    }
    removeTokens(userId, PET_AUGMENTED_INCUBATOR_COST);
    let incubator: PetIncubatorState;
    try {
        incubator = petStore.upgradeIncubator(userId);
    } catch (error) {
        addTokens(userId, PET_AUGMENTED_INCUBATOR_COST);
        throw error;
    }
    const hatched = petStore.autoHatchReadyEggs(userId);
    appendAuditEvent("pet_incubator_augmented", {
        userId,
        cost: PET_AUGMENTED_INCUBATOR_COST,
        purchasedAt: incubator.purchasedAt,
        eggsProcessed: hatched.length
    });
    recordAutomaticHatches(userId, hatched);
    return { incubator, hatched, cost: PET_AUGMENTED_INCUBATOR_COST, wallet: getTokens(userId) };
}

export function setPetIncubatorAutomation(userId: string, enabled: boolean): {
    incubator: PetIncubatorState;
    hatched: PetHatchResult[];
} {
    const petStore = getPetStore();
    const incubator = petStore.setIncubatorAutomation(userId, enabled);
    const hatched = incubator.autoHatchEnabled ? petStore.autoHatchReadyEggs(userId) : [];
    appendAuditEvent("pet_incubator_automation_changed", {
        userId, enabled: incubator.autoHatchEnabled, eggsProcessed: hatched.length
    });
    recordAutomaticHatches(userId, hatched);
    return { incubator, hatched };
}

export function sellPetEggsForTokens(userId: string, eggIds: readonly string[]): PetEggSaleQuote {
    const sale = getPetStore().sellEggs(userId, eggIds);
    addTokens(userId, sale.value);
    appendAuditEvent("pet_eggs_sold", {
        userId,
        eggIds: sale.eggIds,
        speciesIds: sale.eggs.map(egg => egg.speciesId),
        count: sale.eggs.length,
        value: sale.value
    });
    return sale;
}

export function sellPetForTokens(userId: string, petId: string): { value: number } {
    const sale = getPetStore().sell(userId, petId);
    addTokens(userId, sale.value);
    appendAuditEvent("pet_sold", {
        userId, petId, speciesId: sale.pet.speciesId, value: sale.value, petXp: sale.pet.xp
    });
    return { value: sale.value };
}

export function acceptPetTrade(offerId: string, buyerId: string): ReturnType<PetStore["completeTrade"]> {
    const store = getPetStore();
    const prepared = store.prepareTradeAcceptance(offerId, buyerId, getTokens(buyerId));
    const completed = prepared.price > 0
        ? settlePetTradePayment({
            debitBuyer: () => { removeTokens(buyerId, prepared.price); },
            creditSeller: () => { addTokens(prepared.sellerId, prepared.price); },
            completeTrade: () => store.completeTrade(offerId),
            refundBuyer: () => { addTokens(buyerId, prepared.price); },
            revokeSellerCredit: () => { removeTokens(prepared.sellerId, prepared.price); }
        })
        : store.completeTrade(offerId);
    appendAuditEvent("pet_trade_completed", {
        tradeId: completed.id, petId: completed.petId, sellerId: completed.sellerId,
        buyerId: completed.buyerId, price: completed.price
    });
    return completed;
}
