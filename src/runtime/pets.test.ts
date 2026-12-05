import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
    PET_ELDER_AGE_MS, PET_SPECIES, PET_SPECIES_BY_ID, getPetBattleStats, getPetStage,
    getPetValuation, PET_EGG_HATCH_SURVIVAL, createOwnedPet, rollPetSpecies
} from "../game/pets";
import { renderPetCard, renderPetCardFrames } from "../features/petCard";
import { PetStore } from "./petStore";
import { flushJsonWrites } from "./jsonPersistence";

async function runPetTests(): Promise<void> {
    assert.equal(PET_SPECIES.length, 53);
    assert.equal(PET_SPECIES.filter(species => species.bossPet).length, 21);
    assert.equal(PET_SPECIES.filter(species => !species.bossPet).length, 32);
    assert.equal(new Set(PET_SPECIES.map(species => species.id)).size, PET_SPECIES.length);
    assert.equal(PET_EGG_HATCH_SURVIVAL, 0.92);

    const deterministic = rollPetSpecies(() => 0);
    assert.equal(deterministic.rarity, "common");
    const mythic = rollPetSpecies(() => 0.999);
    assert.equal(mythic.rarity, "mythic");
    const mythicCardPet = createOwnedPet("402639384756879360", mythic, Date.now() - 8 * 86_400_000, 3);
    mythicCardPet.xp = 100_000;
    const mythicCard = await renderPetCard(mythicCardPet);
    assert.ok(mythicCard.filename.endsWith(".gif"), "mythic pets must render as animated GIF cards");
    assert.equal(mythicCard.buffer.subarray(0, 3).toString(), "GIF", "animated card output must be a valid GIF stream");

    const directory = fs.mkdtempSync(path.join(os.tmpdir(), "titan-pets-"));
    try {
        const file = path.join(directory, "pets.json");
        const store = new PetStore(file);
        const userId = "402639384756879360";
        const egg = store.maybeDropEgg(userId, 100_000, () => 0, 1_000)!;
        assert.ok(egg);
        const failed = store.hatch(userId, egg.id, () => 0.99, 2_000);
        assert.equal(failed.survived, false);
        assert.equal(store.list(userId).length, 0);

        const livingEgg = store.maybeDropEgg(userId, 100_000, () => 0, 3_000)!;
        const hatched = store.hatch(userId, livingEgg.id, () => 0, 4_000);
        assert.equal(hatched.survived, true);
        assert.ok(hatched.pet);
        assert.equal(getPetStage(hatched.pet!, 4_000), "baby");

        store.awardPassiveXp(userId, 20_000);
        store.awardPassiveXp(userId, 8_000, 10);
        const grown = { ...hatched.pet!, hatchedAt: 0, xp: 250_000, stats: {
            attack: 100, stamina: 90, speed: 80, health: 240, armor: 80
        } };
        assert.equal(getPetStage(grown, PET_ELDER_AGE_MS + 1), "elder");
        const babyValue = getPetValuation({ ...grown, hatchedAt: Date.now() });
        const elderValue = getPetValuation({ ...grown, hatchedAt: Date.now() - PET_ELDER_AGE_MS - 1 });
        assert.ok(elderValue > babyValue, "age must increase valuation");
        assert.ok(getPetBattleStats(grown).power > 200, "battle stats must include age and pet XP");
        const first = hatched.pet!;
        const trained = store.get(first.id)!;
        assert.ok(trained.training.chatXp > 0 && trained.training.voiceXp > 0);
        assert.deepEqual(
            ["attack", "stamina", "speed", "health", "armor"].every(key =>
                Number.isFinite(getPetBattleStats(trained)[key as "attack" | "stamina" | "speed" | "health" | "armor"])),
            true
        );
        const babySaleValue = getPetValuation({ ...trained, hatchedAt: Date.now() });
        assert.ok(babySaleValue > 0, "babies must remain marketable");

        const secondEgg = store.maybeDropEgg(userId, 100_000, () => 0, 5_000)!;
        const second = store.hatch(userId, secondEgg.id, () => 0, 6_000).pet!;
        assert.throws(() => store.breed(userId, first.id, second.id, () => 0, 7_000), /3 days/i);
        first.hatchedAt = 0;
        second.hatchedAt = 0;
        const bredEgg = store.breed(userId, first.id, second.id, () => 0, 4 * 86_400_000);
        assert.equal(bredEgg.generation, 1);
        assert.ok(bredEgg.genetics, "bred eggs must carry a full genetics blueprint");
        assert.equal(bredEgg.parentIds?.length, 2);
        assert.ok(bredEgg.genetics!.traits.length >= 1);
        assert.ok(["attack", "stamina", "speed", "health", "armor"].every(key =>
            Number.isFinite(bredEgg.genetics!.stats[key as keyof typeof bredEgg.genetics.stats])));
        const bred = store.hatch(userId, bredEgg.id, () => 0, 4 * 86_400_000 + 1).pet!;
        assert.deepEqual(bred.stats, bredEgg.genetics!.stats);
        assert.equal(bred.lineage.parentOneId, first.id);
        assert.equal(bred.lineage.parentTwoId, second.id);
        assert.equal(bred.generation, 1);

        const opponentId = "982100681471176735";
        const opponentEgg = store.maybeDropEgg(opponentId, 100_000, () => 0, 3_000)!;
        const opponent = store.hatch(opponentId, opponentEgg.id, () => 0, 4_000).pet!;
        assert.throws(() => store.challenge("1491266115933048914", userId, first.id, userId), /itself/i);
        const battleAt = Date.now();
        const challenged = store.challenge("1491266115933048914", userId, first.id, opponentId, battleAt);
        assert.equal(challenged.status, "pending");
        const completed = store.acceptBattle(challenged.id, opponentId, () => 0.5, battleAt + 1_000);
        assert.equal(completed.status, "completed");
        assert.ok(completed.winnerUserId === userId || completed.winnerUserId === opponentId);
        assert.ok(completed.log.length >= 1);
        assert.throws(() => store.challenge("1491266115933048914", userId, first.id, opponentId, battleAt + 1_001), /battle again/i);

        const rendered = await renderPetCard(first);
        assert.ok(rendered.filename.endsWith(".gif") || rendered.filename.endsWith(".png"));
        assert.ok(rendered.buffer.length > 10_000);
        const frames = await renderPetCardFrames(first, Date.now(), 2);
        assert.equal(frames.length, 2);

        await flushJsonWrites();
        const restored = new PetStore(file);
        assert.equal(restored.list(userId).length, 3);
        assert.equal(restored.eggs(userId).length, 0);
        assert.equal(restored.listBattles(userId)[0]?.status, "completed");
        assert.equal(restored.get(first.id) !== null, true);

        const tradeBuyerId = "1517355213940457516";
        const sellable = restored.list(userId)[0];
        const offer = store.offerTrade("1491266115933048914", userId, tradeBuyerId, sellable.id, 125_000_000, "Elite lineage");
        const prepared = store.prepareTradeAcceptance(offer.id, tradeBuyerId, 125_000_000);
        assert.equal(prepared.price, 125_000_000);
        const completedTrade = store.completeTrade(prepared.id);
        assert.equal(completedTrade.status, "completed");
        assert.equal(store.get(sellable.id)?.userId, tradeBuyerId);

        const maxLineage = {
            ...mythicCardPet,
            hatchedAt: Date.now() - 120 * 86_400_000,
            xp: 1_000_000_000,
            generation: 45,
            mutationCount: 24,
            mutationLabel: "Twelve-stack miracle lineage",
            traits: ["Quickstrike", "Ironhide", "Endless Spark", "Heartwood", "Duelist"],
            stats: {
                attack: mythic.baseAttack * 10,
                stamina: 1_000,
                speed: 1_000,
                health: 5_000,
                armor: 900
            }
        };
        const eliteValue = getPetValuation(maxLineage);
        assert.ok(eliteValue >= 100_000_000, `elite breeding must reach hundreds of millions, received ${eliteValue}`);
    } finally {
        fs.rmSync(directory, { recursive: true, force: true });
    }
}

void runPetTests().then(() => {
    console.log("Pet species, economy, growth, breeding and card tests passed");
}).catch(error => {
    console.error(error);
    process.exitCode = 1;
});
