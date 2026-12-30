"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getPetStore = getPetStore;
exports.backupPetStore = backupPetStore;
exports.startPetIncubatorAutomation = startPetIncubatorAutomation;
exports.onPetEngagementXp = onPetEngagementXp;
exports.onPetEggDiscovery = onPetEggDiscovery;
exports.processAutomaticPetIncubation = processAutomaticPetIncubation;
exports.purchaseAugmentedIncubator = purchaseAugmentedIncubator;
exports.setPetIncubatorAutomation = setPetIncubatorAutomation;
exports.sellPetEggsForTokens = sellPetEggsForTokens;
exports.sellPetForTokens = sellPetForTokens;
exports.acceptPetTrade = acceptPetTrade;
const node_path_1 = __importDefault(require("node:path"));
const utils_1 = require("../../utils");
const petStore_1 = require("../../runtime/petStore");
const pets_1 = require("../../game/pets");
const paths_1 = require("./paths");
const audit_1 = require("./audit");
const metrics_1 = require("./metrics");
let store;
function getPetStore() {
    if (!store) {
        const opened = new petStore_1.PetStore(node_path_1.default.resolve(paths_1.BOT_SRC_DIR, "..", "src", "data", "pets.json"));
        try {
            opened.backup();
        }
        catch (error) {
            opened.close();
            throw error;
        }
        store = opened;
        setInterval(() => {
            try {
                opened.backup();
            }
            catch (error) {
                console.error("[pets] SQLite backup failed:", error);
            }
        }, 6 * 60 * 60 * 1000).unref();
        setTimeout(() => (0, metrics_1.runAsyncWithBoundary)("petAutomaticIncubationStartup", async () => {
            processAutomaticPetIncubation();
        }), 1000).unref();
        setInterval(() => (0, metrics_1.runAsyncWithBoundary)("petAutomaticIncubation", async () => {
            processAutomaticPetIncubation();
        }), pets_1.PET_INCUBATOR_AUTO_INTERVAL_MS).unref();
    }
    return store;
}
function backupPetStore() {
    if (store)
        store.backup();
}
function startPetIncubatorAutomation() {
    getPetStore();
}
function onPetEngagementXp(userId, xpDelta, voiceMinutesDelta = 0) {
    getPetStore().awardPassiveXp(userId, xpDelta, voiceMinutesDelta);
}
function recordAutomaticHatches(userId, results) {
    for (const result of results) {
        (0, audit_1.appendAuditEvent)(result.survived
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
function onPetEggDiscovery(guildId, userId, source, attempts) {
    const petStore = getPetStore();
    const engagementXp = source === "voice"
        ? Math.max(0, Number((0, utils_1.ensureUser)(userId).xp) || 0)
        : 0;
    const dropChance = (0, pets_1.getPetEggDropChance)(source, engagementXp);
    for (let i = 0; i < attempts; i++) {
        const egg = petStore.maybeDropActivityEgg(userId, source, Math.random, Date.now(), engagementXp);
        if (!egg)
            continue;
        (0, audit_1.appendAuditEvent)("pet_egg_found", {
            guildId, userId, eggId: egg.id, speciesId: egg.speciesId, source,
            engagementXp, dropChance
        });
        const incubator = petStore.incubator(userId);
        if (incubator.tier === "augmented" && incubator.autoHatchEnabled) {
            recordAutomaticHatches(userId, petStore.autoHatchReadyEggs(userId));
        }
    }
}
function processAutomaticPetIncubation() {
    if (!store)
        return 0;
    let processed = 0;
    for (const userId of store.automaticIncubatorUserIds()) {
        const results = store.autoHatchReadyEggs(userId);
        processed += results.length;
        recordAutomaticHatches(userId, results);
    }
    return processed;
}
function purchaseAugmentedIncubator(userId) {
    const petStore = getPetStore();
    if (petStore.incubator(userId).tier === "augmented")
        throw new Error("Your incubator is already augmented.");
    const balance = (0, utils_1.getTokens)(userId);
    if (balance < pets_1.PET_AUGMENTED_INCUBATOR_COST) {
        throw new Error(`You need ${pets_1.PET_AUGMENTED_INCUBATOR_COST.toLocaleString("en-US")} FN Token$ for the Augmented Incubator. Wallet: ${balance.toLocaleString("en-US")}.`);
    }
    (0, utils_1.removeTokens)(userId, pets_1.PET_AUGMENTED_INCUBATOR_COST);
    let incubator;
    try {
        incubator = petStore.upgradeIncubator(userId);
    }
    catch (error) {
        (0, utils_1.addTokens)(userId, pets_1.PET_AUGMENTED_INCUBATOR_COST);
        throw error;
    }
    const hatched = petStore.autoHatchReadyEggs(userId);
    (0, audit_1.appendAuditEvent)("pet_incubator_augmented", {
        userId,
        cost: pets_1.PET_AUGMENTED_INCUBATOR_COST,
        purchasedAt: incubator.purchasedAt,
        eggsProcessed: hatched.length
    });
    recordAutomaticHatches(userId, hatched);
    return { incubator, hatched, cost: pets_1.PET_AUGMENTED_INCUBATOR_COST, wallet: (0, utils_1.getTokens)(userId) };
}
function setPetIncubatorAutomation(userId, enabled) {
    const petStore = getPetStore();
    const incubator = petStore.setIncubatorAutomation(userId, enabled);
    const hatched = incubator.autoHatchEnabled ? petStore.autoHatchReadyEggs(userId) : [];
    (0, audit_1.appendAuditEvent)("pet_incubator_automation_changed", {
        userId, enabled: incubator.autoHatchEnabled, eggsProcessed: hatched.length
    });
    recordAutomaticHatches(userId, hatched);
    return { incubator, hatched };
}
function sellPetEggsForTokens(userId, eggIds) {
    const sale = getPetStore().sellEggs(userId, eggIds);
    (0, utils_1.addTokens)(userId, sale.value);
    (0, audit_1.appendAuditEvent)("pet_eggs_sold", {
        userId,
        eggIds: sale.eggIds,
        speciesIds: sale.eggs.map(egg => egg.speciesId),
        count: sale.eggs.length,
        value: sale.value
    });
    return sale;
}
function sellPetForTokens(userId, petId) {
    const sale = getPetStore().sell(userId, petId);
    (0, utils_1.addTokens)(userId, sale.value);
    (0, audit_1.appendAuditEvent)("pet_sold", {
        userId, petId, speciesId: sale.pet.speciesId, value: sale.value, petXp: sale.pet.xp
    });
    return { value: sale.value };
}
function acceptPetTrade(offerId, buyerId) {
    const store = getPetStore();
    const prepared = store.prepareTradeAcceptance(offerId, buyerId, (0, utils_1.getTokens)(buyerId));
    const completed = prepared.price > 0
        ? (0, pets_1.settlePetTradePayment)({
            debitBuyer: () => { (0, utils_1.removeTokens)(buyerId, prepared.price); },
            creditSeller: () => { (0, utils_1.addTokens)(prepared.sellerId, prepared.price); },
            completeTrade: () => store.completeTrade(offerId),
            refundBuyer: () => { (0, utils_1.addTokens)(buyerId, prepared.price); },
            revokeSellerCredit: () => { (0, utils_1.removeTokens)(prepared.sellerId, prepared.price); }
        })
        : store.completeTrade(offerId);
    (0, audit_1.appendAuditEvent)("pet_trade_completed", {
        tradeId: completed.id, petId: completed.petId, sellerId: completed.sellerId,
        buyerId: completed.buyerId, price: completed.price
    });
    return completed;
}
