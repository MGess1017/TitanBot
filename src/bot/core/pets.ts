import path from "node:path";
import { addTokens, getTokens, removeTokens } from "../../utils";
import { PetStore } from "../../runtime/petStore";
import { BOT_SRC_DIR } from "./paths";
import { appendAuditEvent } from "./audit";
import { client } from "./client";
import { runAsyncWithBoundary } from "./metrics";

let store: PetStore | undefined;
export function getPetStore(): PetStore {
    return store ??= new PetStore(path.resolve(BOT_SRC_DIR, "..", "src", "data", "pets.json"));
}

export function onPetEngagementXp(guildId: string, userId: string, xpDelta: number, voiceMinutesDelta = 0): void {
    const petStore = getPetStore();
    petStore.awardPassiveXp(userId, xpDelta, voiceMinutesDelta);
    const egg = petStore.maybeDropEgg(userId, xpDelta);
    if (!egg) return;
    appendAuditEvent("pet_egg_found", { guildId, userId, eggId: egg.id, speciesId: egg.speciesId });
    runAsyncWithBoundary("petEggDiscoveryDm", async () => {
        const user = await client.users.fetch(userId);
        await user.send({
            content: "🥚 **A mysterious pet egg was added to your sanctuary.**\nUse `/pet` to incubate it. Hatch survival is 92%."
        });
    });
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
    if (prepared.price > 0) {
        removeTokens(buyerId, prepared.price);
        addTokens(prepared.sellerId, prepared.price);
    }
    const completed = store.completeTrade(offerId);
    appendAuditEvent("pet_trade_completed", {
        tradeId: completed.id, petId: completed.petId, sellerId: completed.sellerId,
        buyerId: completed.buyerId, price: completed.price
    });
    return completed;
}
