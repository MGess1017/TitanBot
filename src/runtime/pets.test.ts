import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import {
    PET_ABILITIES, PET_ELDER_AGE_MS, PET_STAGE_MS, PET_SPECIES, PET_SPECIES_BY_ID, getPetBattleStats, getPetLevel, getPetStage,
    getPetBattleRecord, getPetBloodlineMultiplier, getPetImprintProgress, getPetPhysicalAttributeDefinitions, getPetPhysicalAttributes,
    getPetAbility, getPetSex, getPetValuation, PET_EGG_DROP_CHANCE, PET_EGG_HATCH_SURVIVAL, PET_IMPRINT_INTERVAL_MS,
    PET_EGG_INVENTORY_CAP, PET_EGG_VOICE_DROP_CHANCE, PET_EGG_VOICE_GUARANTEE_MINUTES,
    PET_EGG_VOICE_XP_BOOST_CHANCE, PET_EGG_VOICE_XP_BOOST_THRESHOLD, PET_EGG_VOICE_XP_MAX_CHANCE,
    PET_EGG_VOICE_XP_MAX_THRESHOLD, PET_AUGMENTED_INCUBATOR_COST, PET_CARD_STYLES,
    PET_CARD_EFFECTS,
    PET_INCUBATOR_RETRY_INTERVAL_MS, PET_EGG_SALE_VALUES, PET_HATCHERY_PALETTE, PET_HATCHERY_DESIGNS,
    PET_HATCHERY_SLOT_COUNT, comparePets, defaultPetHatcherySettings, getPetCardStyle, getPetCollectionProgress,
    getPetEggDropChance, forecastPetBreeding, getPetEggSaleValue, getPetMutationProfile,
    PET_MUTATION_MARKINGS, PET_MUTATION_CRESTS, PET_PHYSICAL_ATTRIBUTES,
    PET_RARITIES, applyWildEggGenetics, breedPetGenetics, createBredPet, createOwnedPet, rollPetSpecies, settlePetTradePayment, simulatePetBattle
    , getPetTrainingSummary
} from "../game/pets";
import {
    clearPetCardRenderCache, getPetCardRenderCacheStats, renderPetBattleResult,
    renderPetBattleResultFrames, renderPetCard, renderPetCardFrames, renderPetMutationReveal
} from "../features/petCard";
import {
    PET_INVENTORY_PAGE_SIZE, buildPetBattleResultEmbed, buildPetEggPicker, buildPetEggSaleConfirmation,
    buildPetActionMenu, buildPetBreedingPicker, buildPetHatcheryCustomizer, buildPetHatcheryDisplayPetPicker, buildPetHatcheryDisplaySlots,
    buildPetCardStylePanel, buildPetComparePicker, buildPetComparison, buildPetHatcheryTrophyRoom, buildPetIncubatorUpgradeConfirmation,
    buildPetLoadoutPanel, buildPetMutationReveal, buildPetSalePreview, buildPetWorkspace, filterPetInventory,
    formatPetFamilyTree, movePetInventoryPage
} from "../features/petPanel";
import { EXPANDED_PET_FAMILIES, EXPANDED_PET_SPECIES, ULTRA_RARE_ELEMENTAL_BEASTS } from "../game/petSpeciesExpansion";
import {
    clearPetHatcheryRenderCache, getPetHatcheryAttachmentName, getPetHatcheryRenderCacheStats,
    renderPetHatchery, renderPetHatcheryFrames
} from "../features/hatcheryCard";
import { PetStore } from "./petStore";
import { flushJsonWrites } from "./jsonPersistence";
import { getBrandLogoAttachmentUrl } from "../bot/ui/brand";

async function runPetTests(): Promise<void> {
    assert.equal(PET_SPECIES.length, 218);
    const trainingPet = createOwnedPet("402639384756879360", PET_SPECIES[0], 0);
    trainingPet.training = { chatXp: 100, voiceXp: 300, battles: 10, wins: 7, streak: 4, lastTrainingDay: "2026-12-30" };
    assert.deepEqual(getPetTrainingSummary(trainingPet), {
        totalXp: 400, chatSharePct: 25, voiceSharePct: 75, battleWinRate: 70, streak: 4
    });
    assert.equal(PET_SPECIES.filter(species => species.bossPet).length, 21);
    assert.equal(PET_SPECIES.filter(species => !species.bossPet).length, 197);
    assert.equal(new Set(PET_SPECIES.map(species => species.id)).size, PET_SPECIES.length);
    assert.equal(PET_PHYSICAL_ATTRIBUTES.length, 41, "the documented physical gene pool must contain 41 attributes");
    assert.equal(new Set(PET_PHYSICAL_ATTRIBUTES.map(attribute => attribute.id)).size, PET_PHYSICAL_ATTRIBUTES.length);
    assert.equal(EXPANDED_PET_SPECIES.length, 165);
    assert.equal(new Set(EXPANDED_PET_SPECIES.map(species => species.name)).size, EXPANDED_PET_SPECIES.length);
    assert.equal(new Set(PET_ABILITIES.map(ability => ability.id)).size, PET_ABILITIES.length);
    assert.ok(EXPANDED_PET_SPECIES.every(species => PET_ABILITIES.some(ability => ability.id === `ability_${species.id}`)));
    assert.equal(ULTRA_RARE_ELEMENTAL_BEASTS.length, 8);
    assert.equal(new Set(ULTRA_RARE_ELEMENTAL_BEASTS.map(species => species.element)).size, 8);
    assert.ok(ULTRA_RARE_ELEMENTAL_BEASTS.every(species =>
        species.rarity === "ultra-rare" && species.illustration === "beast" && species.name.endsWith(" Beast")));
    const beastElementGenes = {
        Ember: "ember_veins", Nature: "photosynthetic_fronds", Frost: "frostcrystal_hide",
        Storm: "storm_sinew", Arcane: "rune_blood", Void: "phantom_body",
        Light: "spectral_hide", Water: "aquatic_gills"
    } as const;
    for (const beast of ULTRA_RARE_ELEMENTAL_BEASTS) {
        const pet = createOwnedPet("402639384756879360", beast, 0);
        const genes = getPetPhysicalAttributes(pet);
        assert.ok(genes.includes(beastElementGenes[beast.element]), `${beast.element} Beast must retain its elemental gene`);
        assert.equal(getPetAbility(pet.abilityId).element, beast.element);
        assert.equal((await renderPetCardFrames(pet, 1, 1)).length, 1, `${beast.element} Beast card must render`);
    }
    const rarityRolls = {
        common: 0.1, uncommon: 0.5, rare: 0.78, epic: 0.9,
        legendary: 0.97, mythic: 0.997, "ultra-rare": 0.999
    };
    for (const theme of ["infernal", "abyssal", "ethereal", "digital", "fantasy"] as const) {
        const species = PET_SPECIES.filter(item => item.theme === theme);
        assert.equal(species.length, 12, `${theme} should have twelve distinct variants`);
        for (const item of species) {
            const pool = PET_SPECIES.filter(candidate => candidate.rarity === item.rarity);
            const rolls = [rarityRolls[item.rarity], (pool.indexOf(item) + 0.5) / pool.length];
            assert.equal(rollPetSpecies(() => rolls.shift()!).id, item.id, `${item.name} must be obtainable from eggs`);
        }
    }
    for (const family of EXPANDED_PET_FAMILIES) {
        const species = EXPANDED_PET_SPECIES.find(item => item.illustration === family)!;
        const pet = createOwnedPet("402639384756879360", species, 0);
        assert.equal(pet.abilityId, `ability_${species.id}`);
        const frames = await renderPetCardFrames(pet, 1, 1);
        assert.equal(frames.length, 1, `${family} artwork must render`);
        assert.ok(getPetPhysicalAttributes(pet).length > 0, `${family} must receive natural physical genes`);
    }
    const armoredSpecies = PET_SPECIES.find(species => species.illustration === "turtle")!;
    const armoredPet = createOwnedPet("402639384756879360", armoredSpecies, 0);
    assert.ok(getPetPhysicalAttributes(armoredPet).includes("armored_plating"), "turtle species must be naturally armored");
    const armoredStats = getPetBattleStats(armoredPet, 1);
    assert.ok(armoredStats.physicalBonus.armor > 0, "natural armored plating must increase armor");
    const unarmoredPet = { ...armoredPet, phenotype: { ...armoredPet.phenotype, physicalAttributes: ["keen_senses" as const] } };
    assert.ok(armoredStats.armor > getPetBattleStats(unarmoredPet, 1).armor, "physical genes must affect combat");
    const phantomSpecies = PET_SPECIES.find(species => species.theme === "ethereal")!;
    const phantomPet = createOwnedPet("402639384756879360", phantomSpecies, 0);
    assert.ok(getPetPhysicalAttributeDefinitions(phantomPet).some(attribute => attribute.category === "phantom"),
        "ethereal species must possess phantom-like properties");
    assert.ok(getPetBattleStats(phantomPet, 1).physicalBonus.speed > 0);
    const legacyPet = { ...commonLegacyPet(phantomPet), phenotype: { ...phantomPet.phenotype, physicalAttributes: undefined } };
    assert.deepEqual(getPetPhysicalAttributes(legacyPet), getPetPhysicalAttributes(phantomPet),
        "pets saved before physical genes must receive stable natural attributes");
    assert.equal(PET_EGG_HATCH_SURVIVAL, 0.92);
    assert.equal(PET_EGG_DROP_CHANCE, 0.00025);
    assert.equal(PET_EGG_VOICE_DROP_CHANCE, 0.001);
    assert.equal(PET_EGG_VOICE_XP_BOOST_CHANCE, 0.07);
    assert.equal(PET_EGG_VOICE_XP_BOOST_THRESHOLD, 11_000_000);
    assert.equal(PET_EGG_VOICE_XP_MAX_CHANCE, 0.3);
    assert.equal(PET_EGG_VOICE_XP_MAX_THRESHOLD, 500_000_000);
    assert.equal(getPetEggDropChance("voice", -1), PET_EGG_VOICE_DROP_CHANCE);
    assert.equal(getPetEggDropChance("voice", 0), PET_EGG_VOICE_DROP_CHANCE);
    assert.ok(getPetEggDropChance("voice", PET_EGG_VOICE_XP_BOOST_THRESHOLD - 1) < PET_EGG_VOICE_XP_BOOST_CHANCE);
    assert.equal(getPetEggDropChance("voice", PET_EGG_VOICE_XP_BOOST_THRESHOLD), PET_EGG_VOICE_XP_BOOST_CHANCE);
    assert.ok(getPetEggDropChance("voice", PET_EGG_VOICE_XP_MAX_THRESHOLD - 1) < PET_EGG_VOICE_XP_MAX_CHANCE);
    assert.equal(getPetEggDropChance("voice", PET_EGG_VOICE_XP_MAX_THRESHOLD), PET_EGG_VOICE_XP_MAX_CHANCE);
    assert.equal(getPetEggDropChance("voice", Number.MAX_SAFE_INTEGER), PET_EGG_VOICE_XP_MAX_CHANCE);
    assert.equal(getPetEggDropChance("message", PET_EGG_VOICE_XP_MAX_THRESHOLD), PET_EGG_DROP_CHANCE,
        "the XP boost applies to eligible voice minutes, not every chat message");
    const oddsByXp = [0, 1_000_000, 7_000_000, 11_000_000, 50_000_000, 100_000_000, 250_000_000, 500_000_000]
        .map(xp => getPetEggDropChance("voice", xp));
    assert.ok(oddsByXp.every((chance, index) => index === 0 || chance > oddsByXp[index - 1]),
        "voice egg odds must increase continuously across the XP ladder");
    assert.equal(PET_EGG_VOICE_GUARANTEE_MINUTES, 480);
    assert.equal(PET_EGG_INVENTORY_CAP, 20);
    assert.equal(PET_AUGMENTED_INCUBATOR_COST, 5_000_000);
    assert.equal(PET_INCUBATOR_RETRY_INTERVAL_MS, 5 * 60_000);
    assert.equal(PET_HATCHERY_SLOT_COUNT, 20);
    assert.ok(PET_HATCHERY_PALETTE.length >= 16);
    assert.ok(PET_HATCHERY_DESIGNS.length >= 6);
    assert.ok(PET_CARD_STYLES.length >= 9, "individual pets need a broad set of card styles");
    assert.ok(PET_CARD_EFFECTS.length >= 6);
    const elementCollectionPets = ["Ember", "Nature", "Frost", "Storm", "Arcane", "Void", "Light", "Water"].map(element =>
        createOwnedPet("402639384756879360", PET_SPECIES.find(species => species.element === element)!, 0)
    );
    const elementProgress = getPetCollectionProgress(elementCollectionPets)
        .find(item => item.id === "elemental-convergence")!;
    assert.equal(elementProgress.current, 8);
    assert.equal(elementProgress.complete, true);
    assert.equal(PET_EGG_SALE_VALUES.common, 500);
    assert.equal(PET_EGG_SALE_VALUES["ultra-rare"], 500_000);

    const progressionPet = createOwnedPet("402639384756879360", PET_SPECIES[0], 0);
    const inventory = PET_SPECIES.slice(0, 30).map(species => createOwnedPet("402639384756879360", species, 0));
    const inventoryView = { page: 1, query: "", rarity: "", sort: "name" };
    const inventoryPayload = buildPetWorkspace(progressionPet.userId, inventory, [], inventory[0], inventoryView);
    const select = inventoryPayload.components.flatMap(row => row.toJSON().components)
        .find(component => "options" in component)!;
    const expectedSecondPage = filterPetInventory(inventory, inventoryView).slice(
        PET_INVENTORY_PAGE_SIZE, PET_INVENTORY_PAGE_SIZE * 2
    );
    assert.equal(PET_INVENTORY_PAGE_SIZE, 12);
    assert.ok("options" in select && select.options?.length === PET_INVENTORY_PAGE_SIZE,
        "the second inventory page must show one full compact roster page");
    assert.ok("options" in select && select.options.every((option, index) =>
        option.value === expectedSecondPage[index]?.id), "page navigation must preserve filtered sort order");
    const rosterField = inventoryPayload.embeds[0].toJSON().fields?.find(field =>
        field.name.includes("Active Pet Roster"));
    assert.ok(rosterField);
    for (const pet of expectedSecondPage) {
        assert.ok(rosterField.value.includes(pet.name), `visible roster must include ${pet.name}`);
    }
    const inventoryControls = JSON.stringify(inventoryPayload.components.map(row => row.toJSON()));
    for (const action of ["inventory_first", "inventory_prev", "inventory_page", "inventory_next", "inventory_last"]) {
        assert.match(inventoryControls, new RegExp(action));
    }
    assert.ok(inventoryPayload.components.length <= 5, "pet pagination must stay within Discord's five-row limit");
    const workspaceCustomIds = inventoryPayload.components
        .map(row => row.toJSON())
        .flatMap(row => row.components)
        .map(component => "custom_id" in component ? component.custom_id : null)
        .filter((id): id is string => Boolean(id));
    assert.equal(new Set(workspaceCustomIds).size, workspaceCustomIds.length,
        "the pet workspace must never contain duplicate Discord custom IDs");
    assert.match(inventoryControls, /hatchery_trophy/, "the card sanctuary must link to the nest trophy room");
    assert.match(inventoryControls, /pet_more/, "pet actions must remain available from the compact gallery");
    const breedingPicker = buildPetBreedingPicker(inventory, null);
    const breedingIds = breedingPicker.components.flatMap(row => row.toJSON().components)
        .map(component => "custom_id" in component ? component.custom_id : null)
        .filter((id): id is string => Boolean(id));
    assert.equal(new Set(breedingIds).size, breedingIds.length,
        "Breeding Lab component IDs must be unique");
    assert.match(JSON.stringify(breedingIds), /breed_restart/,
        "Breeding Lab restart must not reuse the gallery tab custom ID");
    assert.ok(breedingPicker.components.length <= 5, "Breeding Lab must stay within five rows");
    assert.match(inventoryControls, /hatchery_trophy/, "the card sanctuary must link to the Trophy Room");
    const actionMenuPayload = buildPetActionMenu(progressionPet, false, "pet-action-exact.gif");
    assert.equal(actionMenuPayload.embeds[0].toJSON().image?.url, "attachment://pet-action-exact.gif");
    assert.equal(actionMenuPayload.embeds[0].toJSON().thumbnail?.url, getBrandLogoAttachmentUrl());
    assert.match(JSON.stringify(actionMenuPayload.components.map(row => row.toJSON())), /sell/);
    assert.match(JSON.stringify(actionMenuPayload.components.map(row => row.toJSON())), /favorite/);
    assert.match(JSON.stringify(actionMenuPayload.components.map(row => row.toJSON())), /card_style/);
    assert.equal(movePetInventoryPage(inventory, inventoryView, "first").page, 0);
    assert.equal(movePetInventoryPage(inventory, inventoryView, "previous").page, 0);
    assert.equal(movePetInventoryPage(inventory, inventoryView, "next").page, 2);
    assert.equal(movePetInventoryPage(inventory, inventoryView, "last").page, 2);
    assert.equal(movePetInventoryPage(inventory, { ...inventoryView, page: 99 }, "next").page, 2);
    const finalPagePayload = buildPetWorkspace(
        progressionPet.userId, inventory, [], inventory[0], { ...inventoryView, page: 2 }
    );
    const finalSelect = finalPagePayload.components.flatMap(row => row.toJSON().components)
        .find(component => "options" in component)!;
    assert.ok("options" in finalSelect && finalSelect.options?.length === inventory.length - PET_INVENTORY_PAGE_SIZE * 2,
        "the last page must expose every remaining active pet");
    const rarePets = filterPetInventory(inventory, { ...inventoryView, query: "", rarity: "rare", sort: "level" });
    assert.ok(rarePets.length > 0 && rarePets.every(pet => PET_SPECIES_BY_ID.get(pet.speciesId)?.rarity === "rare"));
    assert.equal(filterPetInventory(inventory, { ...inventoryView, query: "emberfox", rarity: "", sort: "name" }).length, 1);
    const comparison = comparePets(inventory[0], inventory[1], 1);
    assert.ok(["first", "second", "even"].includes(comparison.advantage));
    assert.equal(comparison.first.stats.power, comparison.first.power);
    const comparePicker = buildPetComparePicker(inventory, inventory[0], 0);
    assert.match(JSON.stringify(comparePicker.components.map(row => row.toJSON())), /compare_select/);
    const comparedRender = buildPetComparison(
        inventory[0],
        inventory[1],
        "pet-first.gif",
        "pet-second.gif"
    );
    assert.equal(comparedRender.embeds.length, 2);
    assert.equal(comparedRender.embeds[0].toJSON().image?.url, "attachment://pet-first.gif");
    assert.equal(comparedRender.embeds[1].toJSON().image?.url, "attachment://pet-second.gif");
    const elite = { ...inventory[0], generation: 3, mutationCount: 7 };
    assert.equal(filterPetInventory([...inventory.slice(1), elite], { ...inventoryView, sort: "genetics" })[0].id, elite.id);
    for (const [roll, level, multiplier] of [[0.00005, 100, 50], [0.0005, 30, 10], [0.005, 10, 3], [0.01, 1, 1]] as const) {
        const wildPet = createOwnedPet("402639384756879360", PET_SPECIES[0], 0);
        applyWildEggGenetics(wildPet, () => roll);
        assert.equal(getPetLevel(wildPet), level);
        assert.equal(wildPet.stats.attack, progressionPet.stats.attack * multiplier);
    }
    for (const [age, stage] of [[0, "baby"], [PET_STAGE_MS, "juvenile"], [3 * PET_STAGE_MS, "adult"], [PET_ELDER_AGE_MS, "elder"]] as const) {
        assert.equal(getPetStage(progressionPet, age), stage);
        const low = getPetBattleStats({ ...progressionPet, xp: 250 * 40 ** 2 }, age);
        const high = getPetBattleStats({ ...progressionPet, xp: 250 * 100 ** 2 }, age);
        for (const key of ["attack", "stamina", "speed", "health", "armor"] as const) {
            assert.ok(high[key] > low[key], `${stage} ${key} should keep growing beyond level 33`);
        }
    }
    const ownerActiveClone = {
        ...progressionPet,
        training: { ...progressionPet.training, chatXp: 1_000_000_000, voiceXp: 1_000_000_000 }
    };
    assert.deepEqual(getPetBattleStats(ownerActiveClone, PET_STAGE_MS), getPetBattleStats(progressionPet, PET_STAGE_MS),
        "raw owner chat and voice activity must not change battle stats");
    const deepBloodline = { ...progressionPet, generation: 12, mutationCount: 8 };
    assert.ok(getPetBloodlineMultiplier(deepBloodline) > getPetBloodlineMultiplier(progressionPet));
    for (const key of ["attack", "stamina", "speed", "health", "armor"] as const) {
        assert.ok(getPetBattleStats(deepBloodline, PET_STAGE_MS)[key] > getPetBattleStats(progressionPet, PET_STAGE_MS)[key],
            `generation depth must compound ${key}`);
    }
    const duelOpponent = { ...progressionPet, id: "lineage-opponent", name: "Fresh Blood" };
    const deepWinner = simulatePetBattle({ ...deepBloodline, sex: "female" }, { ...duelOpponent, sex: "male" }, () => 0.5, PET_STAGE_MS).winner;
    assert.equal(deepWinner.id, deepBloodline.id, "a deeper equivalent bloodline must win from stronger combat stats");

    const deterministic = rollPetSpecies(() => 0);
    assert.equal(deterministic.rarity, "common");
    const mythic = rollPetSpecies(() => 0.997);
    assert.equal(mythic.rarity, "mythic");
    const ultra = rollPetSpecies(() => 0.999);
    assert.equal(ultra.rarity, "ultra-rare");
    const ultraPool = PET_SPECIES.filter(species => species.rarity === "ultra-rare");
    for (const beast of ULTRA_RARE_ELEMENTAL_BEASTS) {
        const rolls = [0.999, (ultraPool.indexOf(beast) + 0.5) / ultraPool.length];
        assert.equal(rollPetSpecies(() => rolls.shift()!).id, beast.id, `${beast.element} Beast must hatch from an ultra-rare egg`);
    }
    const mythicCardPet = createOwnedPet("402639384756879360", mythic, Date.now() - 8 * 86_400_000, 3);
    mythicCardPet.xp = 100_000;
    const mythicCard = await renderPetCard(mythicCardPet);
    assert.ok(mythicCard.filename.endsWith(".gif"), "mythic pets must render as animated GIF cards");
    assert.equal(mythicCard.buffer.subarray(0, 3).toString(), "GIF", "animated card output must be a valid GIF stream");
    const commonSpecies = PET_SPECIES.find(species => species.rarity === "common" && species.illustration)!;
    const commonPet = createOwnedPet("402639384756879360", commonSpecies, 0);
    const ordinaryCard = await renderPetCard(commonPet, 1);
    assert.ok(ordinaryCard.filename.endsWith(".gif"), "elemental effects should animate even for common pets");
    clearPetCardRenderCache();
    const [firstCardRender, concurrentCardRender] = await Promise.all([
        renderPetCard(commonPet, 1),
        renderPetCard(commonPet, 1)
    ]);
    const repeatedCardRender = await renderPetCard(commonPet, 1);
    assert.equal(firstCardRender.filename, concurrentCardRender.filename);
    assert.equal(repeatedCardRender, firstCardRender, "repeated card renders must reuse the cached object");
    assert.ok(getPetCardRenderCacheStats().hits >= 2,
        "sequential and concurrent pet card requests should hit the cache");
    const changedCard = await renderPetCard({ ...commonPet, xp: commonPet.xp + 1_000 }, 1);
    assert.notEqual(changedCard.filename, firstCardRender.filename,
        "pet state changes must invalidate the render cache");
    const salePreview = buildPetSalePreview(commonPet, ordinaryCard.filename);
    const saleEmbed = salePreview.embeds[0].toJSON();
    assert.match(String(saleEmbed.title), new RegExp(commonPet.name));
    assert.match(String(saleEmbed.description), new RegExp(commonPet.id));
    assert.equal(saleEmbed.image?.url, `attachment://${ordinaryCard.filename}`,
        "the sale preview must display the exact pet card");
    const salePreviewJson = JSON.stringify(salePreview.components.map(row => row.toJSON()));
    assert.match(salePreviewJson, new RegExp(`sell_confirm:${commonPet.id}`));
    assert.match(salePreviewJson, new RegExp(`sell_cancel:${commonPet.id}`));
    assert.match(salePreviewJson, /Cancel — Keep Pet/);
    assert.match(JSON.stringify(saleEmbed.fields), /Sale Value/);
    assert.match(JSON.stringify(saleEmbed.fields), /Combat/);
    assert.match(JSON.stringify(saleEmbed.fields), /Identity/);
    const cardStudio = buildPetCardStylePanel(commonPet, ["field-standard", "biolume"], ordinaryCard.filename);
    assert.match(JSON.stringify(cardStudio.components.map(row => row.toJSON())), /card_style_select/);
    assert.match(JSON.stringify(cardStudio.components.map(row => row.toJSON())), /card_effect_select/);
    assert.doesNotMatch(JSON.stringify(cardStudio.components.map(row => row.toJSON())), /Titan Vault/);
    for (const rarity of PET_RARITIES) {
        const species = PET_SPECIES.find(item => item.rarity === rarity)!;
        const pet = createOwnedPet(commonPet.userId, species, 0);
        const card = await renderPetCard(pet);
        const payload = buildPetWorkspace(
            pet.userId, [pet], [], pet, undefined, undefined, undefined, undefined, card.filename
        );
        assert.equal(payload.embeds[0].toJSON().image?.url, `attachment://${card.filename}`);
        const rarityFrames = await renderPetCardFrames(pet, 1, 2);
        assert.notDeepEqual(rarityFrames[0], rarityFrames[1], `${rarity} cards must animate`);
    }
    const hatcheryShowcase = Array.from({ length: PET_HATCHERY_SLOT_COUNT }, (_, index) =>
        inventory[index] || inventory[index % inventory.length]
    );
    const hatcheryEggs = ultraPool.slice(0, 3).map((species, index) => ({
        id: `hatchery-egg-${index}`,
        userId: progressionPet.userId,
        speciesId: species.id,
        discoveredAt: 1,
        generation: 0
    }));
    const hatcherySettings = {
        ...defaultPetHatcherySettings(1),
        primaryColor: PET_HATCHERY_PALETTE[0].hex,
        secondaryColor: PET_HATCHERY_PALETTE[8].hex,
        accentColor: PET_HATCHERY_PALETTE[5].hex,
        design: PET_HATCHERY_DESIGNS[0].id
    };
    const hatcheryFrames = await renderPetHatcheryFrames({
        ownerId: progressionPet.userId,
        pets: inventory,
        eggs: hatcheryEggs,
        showcase: hatcheryShowcase,
        settings: hatcherySettings,
        incubator: { tier: "augmented", purchasedAt: 1, autoHatchEnabled: true },
        frameCount: 2,
        now: 1
    });
    assert.equal(hatcheryFrames.length, 2);
    assert.notDeepEqual(hatcheryFrames[0], hatcheryFrames[1],
        "the live hatchery must visibly animate glass and life-support lighting");
    const frameDifference = (left: Uint8ClampedArray, right: Uint8ClampedArray) => {
        let different = 0;
        for (let index = 0; index < left.length; index += 4) {
            if (left[index] !== right[index] || left[index + 1] !== right[index + 1] || left[index + 2] !== right[index + 2]) {
                different++;
            }
        }
        return different;
    };
    const frameRegionDifference = (
        left: Uint8ClampedArray,
        right: Uint8ClampedArray,
        x: number,
        y: number,
        width: number,
        height: number
    ) => {
        let different = 0;
        for (let py = y; py < y + height; py++) {
            for (let px = x; px < x + width; px++) {
                const offset = (py * 1280 + px) * 4;
                if (left[offset] !== right[offset]
                    || left[offset + 1] !== right[offset + 1]
                    || left[offset + 2] !== right[offset + 2]) different++;
            }
        }
        return different;
    };
    const themeShowcase = [inventory[0], ...Array.from({ length: PET_HATCHERY_SLOT_COUNT - 1 }, () => null)];
    const trophyBaseFrame = (await renderPetHatcheryFrames({
        ownerId: progressionPet.userId,
        pets: inventory,
        eggs: hatcheryEggs,
        showcase: themeShowcase,
        settings: hatcherySettings,
        incubator: { tier: "augmented", purchasedAt: 1, autoHatchEnabled: true },
        frameCount: 1,
        now: 1
    }))[0];
    for (const design of PET_HATCHERY_DESIGNS) {
        const designFrame = (await renderPetHatcheryFrames({
            ownerId: progressionPet.userId,
            pets: inventory,
            eggs: hatcheryEggs,
            showcase: themeShowcase,
            settings: { ...hatcherySettings, design: design.id },
            incubator: { tier: "augmented", purchasedAt: 1, autoHatchEnabled: true },
            frameCount: 1,
            now: 1
        }))[0];
        if (design.id !== hatcherySettings.design) {
            assert.ok(frameDifference(trophyBaseFrame, designFrame) > 25_000,
                `${design.name} must visibly change the trophy-room background`);
            assert.ok(frameRegionDifference(trophyBaseFrame, designFrame, 129, 140, 190, 126) > 1_000,
                `${design.name} must visibly change the individual glass-nest background`);
        }
    }
    for (const [field, color] of [
        ["primaryColor", "#ef4444"],
        ["secondaryColor", "#22c55e"],
        ["accentColor", "#f97316"]
    ] as const) {
        const changedFrame = (await renderPetHatcheryFrames({
            ownerId: progressionPet.userId,
            pets: inventory,
            eggs: hatcheryEggs,
            showcase: themeShowcase,
            settings: { ...hatcherySettings, [field]: color },
            incubator: { tier: "augmented", purchasedAt: 1, autoHatchEnabled: true },
            frameCount: 1,
            now: 1
        }))[0];
        assert.ok(frameDifference(trophyBaseFrame, changedFrame) > 25_000,
            `${field} must visibly recolor the live trophy room`);
        assert.ok(frameRegionDifference(trophyBaseFrame, changedFrame, 129, 140, 190, 126) > 1_000,
            `${field} must visibly recolor an actual nest chamber`);
    }
    assert.notEqual(
        getPetHatcheryAttachmentName(progressionPet.userId, { ...hatcherySettings, updatedAt: 1 }),
        getPetHatcheryAttachmentName(progressionPet.userId, { ...hatcherySettings, primaryColor: "#ef4444", updatedAt: 2 }),
        "the attachment name must invalidate Discord's cache after customization"
    );
    const hatcheryRender = await renderPetHatchery({
        ownerId: progressionPet.userId,
        pets: inventory,
        eggs: hatcheryEggs,
        showcase: hatcheryShowcase,
        settings: hatcherySettings,
        incubator: { tier: "augmented", purchasedAt: 1, autoHatchEnabled: true },
        frameCount: 2,
        now: 1
    });
    assert.equal(hatcheryRender.buffer.subarray(0, 3).toString(), "GIF");
    assert.ok(hatcheryRender.buffer.length < 8 * 1024 * 1024,
        "the live 20-nest hatchery must fit Discord's attachment limit");
    const changedEggRender = await renderPetHatchery({
        ownerId: progressionPet.userId,
        pets: inventory,
        eggs: hatcheryEggs.slice(1),
        showcase: hatcheryShowcase,
        settings: hatcherySettings,
        incubator: { tier: "augmented", purchasedAt: 1, autoHatchEnabled: true },
        frameCount: 2,
        now: 1
    });
    assert.notEqual(hatcheryRender.filename, changedEggRender.filename,
        "pet/egg content changes must receive a new Trophy Room attachment name");
    clearPetHatcheryRenderCache();
    const [firstTrophyRender, concurrentTrophyRender] = await Promise.all([
        renderPetHatchery({
            ownerId: progressionPet.userId,
            pets: inventory,
            eggs: hatcheryEggs,
            showcase: hatcheryShowcase,
            settings: hatcherySettings,
            incubator: { tier: "augmented", purchasedAt: 1, autoHatchEnabled: true },
            frameCount: 2,
            now: 1
        }),
        renderPetHatchery({
            ownerId: progressionPet.userId,
            pets: inventory,
            eggs: hatcheryEggs,
            showcase: hatcheryShowcase,
            settings: hatcherySettings,
            incubator: { tier: "augmented", purchasedAt: 1, autoHatchEnabled: true },
            frameCount: 2,
            now: 1
        })
    ]);
    const repeatedTrophyRender = await renderPetHatchery({
        ownerId: progressionPet.userId,
        pets: inventory,
        eggs: hatcheryEggs,
        showcase: hatcheryShowcase,
        settings: hatcherySettings,
        incubator: { tier: "augmented", purchasedAt: 1, autoHatchEnabled: true },
        frameCount: 2,
        now: 1
    });
    assert.equal(firstTrophyRender, concurrentTrophyRender);
    assert.equal(firstTrophyRender, repeatedTrophyRender);
    assert.ok(getPetHatcheryRenderCacheStats().hits >= 2);
    const customizeJson = JSON.stringify(
        buildPetHatcheryCustomizer(
            progressionPet.userId, hatcherySettings, firstTrophyRender.filename
        ).components.map(row => row.toJSON())
    );
    for (const control of ["hatchery_primary", "hatchery_secondary", "hatchery_accent", "hatchery_design", "hatchery_hex"]) {
        assert.match(customizeJson, new RegExp(control));
    }
    const trophyPayload = buildPetHatcheryTrophyRoom(
        progressionPet.userId,
        hatcheryShowcase,
        hatcherySettings,
        { tier: "augmented", purchasedAt: 1, autoHatchEnabled: true },
        firstTrophyRender.filename
    );
    assert.match(trophyPayload.embeds[0].toJSON().image!.url, /fnt-hatchery-/);
    assert.equal(trophyPayload.embeds[0].toJSON().image!.url,
        `attachment://${firstTrophyRender.filename}`);
    assert.equal(trophyPayload.embeds[0].toJSON().thumbnail?.url, getBrandLogoAttachmentUrl());
    assert.match(JSON.stringify(trophyPayload.components.map(row => row.toJSON())), /hatchery_customize/);
    assert.match(JSON.stringify(trophyPayload.components.map(row => row.toJSON())), /hatchery_display/);
    const slotsJson = JSON.stringify(
        buildPetHatcheryDisplaySlots(
            progressionPet.userId, hatcheryShowcase, hatcherySettings, firstTrophyRender.filename
        ).components.map(row => row.toJSON())
    );
    assert.match(slotsJson, /hatchery_slot/);
    assert.match(slotsJson, /hatchery_display_auto/);
    const displayPickerJson = JSON.stringify(
        buildPetHatcheryDisplayPetPicker(
            progressionPet.userId, inventory, 0, hatcheryShowcase[0], hatcherySettings,
            firstTrophyRender.filename, 0
        ).components.map(row => row.toJSON())
    );
    for (const control of ["hatchery_display_pet", "hatchery_display_next", "hatchery_display_clear_slot"]) {
        assert.match(displayPickerJson, new RegExp(control));
    }
    const frames = await renderPetCardFrames(commonPet, 1, 8);
    assert.notDeepEqual(frames[0], frames[1], "the elemental aura and ability must change between animation frames");
    const digitalSpecies = PET_SPECIES.find(species => species.theme === "digital" && species.rarity === "common")!;
    const digitalPet = createOwnedPet(commonPet.userId, digitalSpecies, 0);
    const digitalFrames = await renderPetCardFrames(digitalPet, 1, 8);
    const backgroundRegion = (frame: Uint8ClampedArray) => {
        const pixels: number[] = [];
        for (let y = 40; y < 120; y++) {
            for (let x = 25; x < 90; x++) {
                const offset = (y * 760 + x) * 4;
                pixels.push(frame[offset], frame[offset + 1], frame[offset + 2]);
            }
        }
        return pixels;
    };
    const originalTheme = digitalSpecies.theme;
    let withoutBinary: Uint8ClampedArray[];
    try {
        digitalSpecies.theme = undefined;
        withoutBinary = await renderPetCardFrames(digitalPet, 1, 8);
    } finally {
        digitalSpecies.theme = originalTheme;
    }
    assert.notDeepEqual(backgroundRegion(digitalFrames[0]), backgroundRegion(withoutBinary[0]), "digital species must show binary in the background");
    assert.notDeepEqual(backgroundRegion(digitalFrames[0]), backgroundRegion(digitalFrames[1]), "binary rows must move between frames");
    const digitalCard = await renderPetCard(digitalPet, 1);
    assert.equal(digitalCard.buffer.subarray(0, 3).toString(), "GIF");
    assert.ok(digitalCard.buffer.length < 8 * 1024 * 1024);
    const eliteGenes = { ...commonPet, mutationCount: 5 };
    const eliteFrames = await renderPetCardFrames(eliteGenes, 1, 2);
    assert.notDeepEqual(eliteFrames[0], frames[0], "exceptional genes should change the card presentation");
    const region = (frame: Uint8ClampedArray, x: number, y: number) => frame.slice((y * 760 + x) * 4, (y * 760 + x) * 4 + 4);
    assert.notDeepEqual(region(eliteFrames[0], 740, 100), region(eliteFrames[1], 740, 100), "the holographic background must animate");
    const highStats = { ...commonPet, stats: {
        attack: commonPet.stats.attack * 10, stamina: commonPet.stats.stamina * 10, speed: commonPet.stats.speed * 10,
        health: commonPet.stats.health * 10, armor: commonPet.stats.armor * 10
    } };
    const geneticFrames = await renderPetCardFrames(highStats, 1, 2);
    assert.notDeepEqual(region(geneticFrames[0], 740, 100), region(frames[0], 740, 100), "exceptional base genetics must receive the holographic background");
    const grown = await renderPetCardFrames(commonPet, PET_ELDER_AGE_MS, 1);
    assert.notDeepEqual(grown[0], frames[0], "growth stages must visibly change the card");
    const alternate = { ...commonPet, phenotype: { ...commonPet.phenotype, crest: "Halo", markings: "Stripes" } };
    const alternateFrames = await renderPetCardFrames(alternate, 1, 1);
    const baseline = { ...commonPet, phenotype: { ...commonPet.phenotype, crest: "Horns", markings: "Speckles" } };
    const baselineFrames = await renderPetCardFrames(baseline, 1, 1);
    assert.notDeepEqual(alternateFrames[0], baselineFrames[0], "inherited markings and crests must affect the artwork");
    const recordPet = {
        ...armoredPet,
        training: { ...armoredPet.training, battles: 8, wins: 6 }
    };
    const recordFrames = await renderPetCardFrames(recordPet, 1, 2);
    const armorPixel = (frame: Uint8ClampedArray, x: number, y: number) =>
        frame.slice((y * 760 + x) * 4, (y * 760 + x) * 4 + 4);
    assert.notDeepEqual(recordFrames[0], (await renderPetCardFrames({ ...armoredPet, training: { ...armoredPet.training, battles: 0, wins: 0 } }, 1, 1))[0],
        "a pet's win-loss record must be rendered on its card");
    const unarmoredFrames = await renderPetCardFrames(unarmoredPet, 1, 1);
    assert.notDeepEqual(armorPixel(recordFrames[0], 420, 370), armorPixel(unarmoredFrames[0], 420, 370),
        "armored plating must render a separate bonus stat bar");
    assert.deepEqual(getPetBattleRecord(recordPet), { battles: 8, wins: 6, losses: 2, winRate: 0.75 });
    const recordPanel = buildPetWorkspace(recordPet.userId, [recordPet], [], recordPet);
    const recordPanelJson = JSON.stringify(recordPanel.embeds[0].toJSON());
    assert.match(recordPanelJson, /6 wins.*2 losses/);
    assert.match(recordPanelJson, /Armored Plating/);
    const bossPet = createOwnedPet("402639384756879360", PET_SPECIES.find(species => species.bossPet)!, 0);
    assert.equal((await renderPetCardFrames(bossPet, PET_ELDER_AGE_MS, 1)).length, 1, "boss portrait pets must retain stage and crest effects");
    assert.ok(ordinaryCard.buffer.length < 8 * 1024 * 1024 && mythicCard.buffer.length < 8 * 1024 * 1024,
        "animated pet cards must fit within Discord's standard attachment limit");
    const battleWinner = { ...commonPet, id: "battle-winner", name: "Quantum Tide",
        generation: 6, training: { ...commonPet.training, battles: 8, wins: 8 } };
    const battleLoser = { ...commonPet, id: "battle-loser", name: "Fresh Fang",
        training: { ...commonPet.training, battles: 6, wins: 2 } };
    const victoryFrames = await renderPetBattleResultFrames(battleWinner, battleWinner, battleLoser, true, 1, 2);
    const defeatFrames = await renderPetBattleResultFrames(battleLoser, battleWinner, battleLoser, false, 1, 2);
    assert.notDeepEqual(victoryFrames[0], victoryFrames[1], "victory cards must animate");
    assert.notDeepEqual(defeatFrames[0], defeatFrames[1], "defeat cards must animate");
    assert.notDeepEqual(victoryFrames[0], defeatFrames[0], "winner and loser must receive distinct visuals");
    const victoryGif = await renderPetBattleResult("battle-test", battleWinner, battleWinner, battleLoser, true, 1);
    const defeatGif = await renderPetBattleResult("battle-test", battleLoser, battleWinner, battleLoser, false, 1);
    assert.match(victoryGif.filename, /victory\.gif$/);
    assert.match(defeatGif.filename, /defeat\.gif$/);
    assert.equal(victoryGif.buffer.subarray(0, 3).toString(), "GIF");
    assert.equal(defeatGif.buffer.subarray(0, 3).toString(), "GIF");
    assert.ok(victoryGif.buffer.length < 8 * 1024 * 1024 && defeatGif.buffer.length < 8 * 1024 * 1024);
    const winnerEmbed = buildPetBattleResultEmbed(
        battleWinner, battleWinner, battleLoser, true, commonPet.userId, "982100681471176735",
        ["Turn 1: damage dealt.", `${battleWinner.name} wins the duel.`], victoryGif.filename
    ).toJSON();
    const loserEmbed = buildPetBattleResultEmbed(
        battleLoser, battleWinner, battleLoser, false, commonPet.userId, "982100681471176735",
        ["Turn 1: damage dealt.", `${battleWinner.name} wins the duel.`], defeatGif.filename
    ).toJSON();
    assert.match(String(winnerEmbed.title), new RegExp(`${battleWinner.name} wins`));
    assert.match(String(loserEmbed.title), new RegExp(`${battleWinner.name} wins`));
    assert.ok((winnerEmbed.description?.match(new RegExp(battleWinner.name, "g")) || []).length >= 3,
        "the winner must be repeated clearly in the end announcement");
    assert.doesNotMatch(winnerEmbed.description!, /Owner activity and inherited genetics/i);
    assert.match(winnerEmbed.description!, /not raw owner chat or voice activity/i);
    assert.equal(winnerEmbed.image?.url, `attachment://${victoryGif.filename}`);
    assert.equal(loserEmbed.image?.url, `attachment://${defeatGif.filename}`);

    const parents = [{ ...commonPet, sex: "female" as const }, { ...commonPet, id: "other-parent", sex: "male" as const }] as const;
    const traitCount = new Set([...parents[0].traits, ...parents[1].traits]).size;
    const breedWithMutationRoll = (roll: number) => {
        let calls = 0;
        return breedPetGenetics(parents[0], parents[1], () => calls++ === 10 + traitCount ? roll : 0.5);
    };
    const unmutated = breedWithMutationRoll(0.16);
    for (const [roll, name, minimum, maximum] of [
        [0.1, "standard", 1.1, 1.22], [0.005, "overclock", 1.35, 1.6], [0.0005, "quantum", 2, 3]
    ] as const) {
        const genetics = breedWithMutationRoll(roll);
        assert.match(genetics.mutationLabel!, new RegExp(name));
        assert.equal(genetics.mutationCount, 1);
        assert.equal(genetics.mutationRecords?.length, 1, "every mutation must retain an ARK-style record");
        const mutationRecord = genetics.mutationRecords![0];
        assert.equal(mutationRecord.tier, name);
        assert.equal(mutationRecord.generation, 1);
        assert.ok(["attack", "stamina", "speed", "health", "armor"].includes(mutationRecord.stat));
        assert.ok(["maternal", "paternal"].includes(mutationRecord.side));
        assert.match(mutationRecord.color, /^#[0-9a-f]{6}$/i);
        assert.ok(genetics.phenotype.physicalAttributes?.length, "bred pets must retain physical gene pools");
        assert.ok(genetics.phenotype.physicalAttributes!.every(id => PET_PHYSICAL_ATTRIBUTES.some(attribute => attribute.id === id)));
        assert.ok(genetics.phenotype.physicalAttributes!.some(id =>
            !getPetPhysicalAttributes(parents[0]).includes(id) && !getPetPhysicalAttributes(parents[1]).includes(id)),
        "a stat mutation must be able to introduce a new physical gene");
        assert.deepEqual(genetics.mutationLineage, { maternal: "0", paternal: "1" });
        assert.ok(genetics.stats.speed >= Math.round(unmutated.stats.speed * minimum));
        assert.ok(genetics.stats.speed <= Math.round(unmutated.stats.speed * maximum));
        assert.ok(PET_MUTATION_MARKINGS.some(marking => marking === genetics.phenotype.markings));
        assert.ok(PET_MUTATION_CRESTS.some(crest => crest === genetics.phenotype.crest));
        assert.notEqual(genetics.phenotype.auraTint, unmutated.phenotype.auraTint, "a mutation must change a color region");
        const child = createBredPet(commonPet.userId, commonSpecies, genetics, parents[0].id, parents[1].id, 1, 0);
        assert.deepEqual(child.mutationRecords, genetics.mutationRecords,
            "mutation records must survive egg-to-pet hatching");
        const mutationProfile = getPetMutationProfile(child);
        assert.equal(mutationProfile.records.length, 1);
        assert.equal(mutationProfile.highestTier, name);
        assert.equal(mutationProfile.byStat[mutationRecord.stat], 1);
        assert.equal(getPetCardStyle(child).id, name === "quantum" ? "quantum-fracture" : "mutation-splice");
        const reveal = await renderPetMutationReveal(child, 1, 2);
        assert.equal(reveal.buffer.subarray(0, 3).toString(), "GIF");
        const revealPayload = buildPetMutationReveal(child, reveal.filename);
        assert.match(JSON.stringify(revealPayload.embeds[0].toJSON()), /Mutation Result/);
        assert.match(JSON.stringify(revealPayload.components.map(row => row.toJSON())), /mutation_reveal_continue/);
        assert.ok(getPetBattleStats(child, 1).speed > getPetBattleStats({ ...child, stats: unmutated.stats }, 1).speed);
        const next = breedPetGenetics({ ...child, sex: "female" }, { ...child, id: "other-child", sex: "male" }, () => 0.5);
        assert.equal(next.phenotype.markings, child.phenotype.markings);
        assert.equal(next.phenotype.crest, child.phenotype.crest);
        assert.equal(next.mutationRecords?.length, 1, "inherited mutation history must remain deduplicated across both parents");
    }
    assert.equal(unmutated.mutationCount, 0, "the mutation boundary must not mutate");
    const anatomyMother = { ...parents[0], phenotype: { ...parents[0].phenotype, physicalAttributes: ["armored_plating" as const] } };
    const anatomyFather = { ...parents[1], phenotype: { ...parents[1].phenotype, physicalAttributes: ["phantom_body" as const] } };
    const anatomyChild = breedPetGenetics(anatomyMother, anatomyFather, () => 0.5);
    assert.ok(anatomyChild.phenotype.physicalAttributes?.includes("armored_plating"));
    assert.ok(anatomyChild.phenotype.physicalAttributes?.includes("phantom_body"));
    const forecastParents = [
        { ...parents[0], hatchedAt: 0, bredAt: 0 },
        { ...parents[1], hatchedAt: 0, bredAt: 0 }
    ] as const;
    const forecast = forecastPetBreeding(forecastParents[0], forecastParents[1], 10 * PET_STAGE_MS);
    assert.equal(forecast.generation, 1);
    assert.equal(forecast.species.reduce((sum, item) => sum + item.chance, 0), 1);
    assert.equal(forecast.elements.reduce((sum, item) => sum + item.chance, 0), 1);
    assert.ok(forecast.abilities.some(item => item.chance > 0 && item.chance <= 1));
    assert.equal(forecast.mutation.anyChance, 0.16);
    assert.equal(forecast.mutation.standardChance, 0.15);
    assert.equal(forecast.mutation.overclockChance, 0.009);
    assert.equal(forecast.mutation.quantumChance, 0.001);
    assert.ok(forecast.mutation.twinChance > 0 && forecast.mutation.twinChance < forecast.mutation.anyChance);
    assert.equal(forecast.stats.length, 5);
    assert.ok(forecast.stats.every(item => item.low <= item.expected && item.expected <= item.high
        && item.high <= item.mutationCeiling));
    assert.ok(forecast.valuation.low <= forecast.valuation.expected && forecast.valuation.expected <= forecast.valuation.high);
    assert.throws(() => forecastPetBreeding(parents[0], { ...parents[1], sex: "female" }, 10 * PET_STAGE_MS), /female and one male/);
    const mixedMother = { ...parents[0], stats: { attack: 500, stamina: 30, speed: 500, health: 50, armor: 500 },
        mutationLineage: { maternal: "90071992547409930", paternal: "2" } };
    const mixedFather = { ...parents[1], stats: { attack: 20, stamina: 400, speed: 20, health: 400, armor: 20 },
        mutationLineage: { maternal: "3", paternal: "4" } };
    const stronger = breedPetGenetics(mixedMother, mixedFather, () => 0.5);
    assert.deepEqual(stronger.stats, { attack: 500, stamina: 400, speed: 500, health: 400, armor: 500 });
    assert.deepEqual(stronger.mutationLineage, { maternal: "90071992547409932", paternal: "7" });
    const weaker = breedPetGenetics(mixedMother, mixedFather, () => 0.6);
    assert.deepEqual(weaker.stats, { attack: 20, stamina: 30, speed: 20, health: 50, armor: 20 });
    let inheritanceRoll = 0;
    const mixed = breedPetGenetics(mixedMother, mixedFather, () => inheritanceRoll++ === 2 ? 0.55 : 0.5);
    assert.deepEqual(mixed.stats, { attack: 20, stamina: 400, speed: 500, health: 400, armor: 500 },
        "each stat must independently use the 55% higher-stat boundary");
    const reversed = breedPetGenetics(mixedFather, mixedMother, () => 0.5);
    assert.deepEqual(reversed.mutationLineage, stronger.mutationLineage, "maternal and paternal counters must not depend on selection order");
    const oldMother = { ...parents[0], mutationCount: 35, mutationLineage: undefined };
    const oldFather = { ...parents[1], mutationCount: 30, mutationLineage: undefined };
    const uncapped = breedPetGenetics(oldMother, oldFather, () => 0);
    assert.deepEqual(uncapped.mutationLineage, { maternal: "37", paternal: "30" }, "legacy totals and new mutations must remain uncapped");
    assert.throws(() => breedPetGenetics(parents[0], { ...parents[1], sex: "female" }), /female and one male/);
    const legacy = { id: "old-pet-without-sex" };
    assert.equal(getPetSex(legacy), getPetSex(legacy), "legacy sex must be stable");
    const standardStylePet = createOwnedPet(commonPet.userId, PET_SPECIES.find(species =>
        !species.theme && species.element === "Nature" && species.rarity === "common")!, 0);
    const elementalStylePet = createOwnedPet(commonPet.userId, PET_SPECIES.find(species =>
        species.element === "Arcane" && species.rarity === "common") || PET_SPECIES[0], 0);
    const biolumeStylePet = createOwnedPet(commonPet.userId, PET_SPECIES.find(species =>
        species.theme === "fantasy" && species.rarity === "common")!, 0);
    const holographicStylePet = createOwnedPet(commonPet.userId, PET_SPECIES.find(species =>
        species.rarity === "legendary")!, 0);
    const mutationStylePet = { ...commonPet, mutationCount: 3, mutationRecords: [] };
    const bloodlineStylePet = { ...commonPet, generation: 10, mutationCount: 0 };
    const quantumStylePet = {
        ...commonPet,
        mutationCount: 15,
        mutationRecords: [{
            id: "quantum-card-test",
            generation: 1,
            stat: "attack" as const,
            tier: "quantum" as const,
            multiplier: 2,
            side: "maternal" as const,
            twin: false,
            color: "#ff79d2",
            markings: PET_MUTATION_MARKINGS[0],
            crest: PET_MUTATION_CRESTS[0]
        }]
    };
    const titanStylePet = createOwnedPet(commonPet.userId, ULTRA_RARE_ELEMENTAL_BEASTS[0], 0);
    const cardStylePets = [
        standardStylePet,
        elementalStylePet,
        biolumeStylePet,
        holographicStylePet,
        mutationStylePet,
        bloodlineStylePet,
        quantumStylePet,
        titanStylePet,
        createOwnedPet(commonPet.userId, digitalSpecies, 0)
    ];
    const renderedCardStyles = new Set<string>();
    for (const pet of cardStylePets) {
        const style = getPetCardStyle(pet);
        assert.ok(PET_CARD_STYLES.some(item => item.id === style.id));
        renderedCardStyles.add(style.id);
        assert.equal((await renderPetCardFrames(pet, 1, 1)).length, 1,
            `${style.name} pet cards must render`);
    }
    assert.ok(renderedCardStyles.size >= 8, "the card system must expose at least eight distinct visual styles");
    const mutationAppearance = { ...commonPet, phenotype: { ...commonPet.phenotype, markings: PET_MUTATION_MARKINGS[0], crest: PET_MUTATION_CRESTS[0] } };
    const mutationFrames = await renderPetCardFrames(mutationAppearance, 1, 1);
    assert.notDeepEqual(mutationFrames[0], frames[0], "mutation-linked genes must alter the artwork");
    for (const species of [PET_SPECIES.find(item => item.sheet)!, PET_SPECIES.find(item => item.bossPet)!]) {
        const pet = createOwnedPet(commonPet.userId, species, 0);
        const baseline = await renderPetCardFrames(pet, 1, 1);
        const changed = await renderPetCardFrames({ ...pet, phenotype: { ...pet.phenotype,
            markings: PET_MUTATION_MARKINGS[7], crest: PET_MUTATION_CRESTS[5] } }, 1, 1);
        assert.notDeepEqual(changed[0], baseline[0], "mutation genes must show on sprite and boss artwork");
    }

    const directory = fs.mkdtempSync(path.join(os.tmpdir(), "titan-pets-"));
    const stores: PetStore[] = [];
    const openStore = (file: string): PetStore => {
        const store = new PetStore(file);
        stores.push(store);
        return store;
    };
    try {
        const file = path.join(directory, "pets.json");
        const store = openStore(file);
        const setSex = (pet: { id: string; sex?: "female" | "male" }, sex: "female" | "male") => {
            const db = new DatabaseSync(store.databasePath);
            try {
                db.prepare("UPDATE pets SET data = json_set(data, '$.sex', ?) WHERE id = ?").run(sex, pet.id);
                pet.sex = sex;
            } finally { db.close(); }
        };
        const userId = "402639384756879360";
        const themedUserId = "982100681471176736";
        const incubatorUserId = "982100681471176744";
        assert.deepEqual(store.incubator(incubatorUserId), {
            tier: "standard", purchasedAt: null, autoHatchEnabled: false
        });
        store.maybeDropEgg(incubatorUserId, () => 0, 10);
        store.maybeDropEgg(incubatorUserId, () => 0, 11);
        const incubatorUpgrade = store.upgradeIncubator(incubatorUserId, 12);
        assert.deepEqual(incubatorUpgrade, { tier: "augmented", purchasedAt: 12, autoHatchEnabled: true });
        const automaticHatches = store.autoHatchReadyEggs(incubatorUserId, () => 0.5, 13);
        assert.equal(automaticHatches.length, 2);
        assert.ok(automaticHatches.every(result => result.survived && result.pet));
        assert.equal(store.eggs(incubatorUserId).length, 0);
        assert.equal(store.list(incubatorUserId).length, 2);
        const firstFavorite = store.list(incubatorUserId)[0];
        const secondRecent = store.list(incubatorUserId)[1];
        assert.equal(store.toggleFavoritePet(incubatorUserId, firstFavorite.id, 12), true);
        assert.deepEqual(store.favoritePets(incubatorUserId).map(pet => pet.id), [firstFavorite.id]);
        store.select(incubatorUserId, firstFavorite.id);
        store.select(incubatorUserId, secondRecent.id);
        assert.deepEqual(store.recentPets(incubatorUserId, 2).slice(0, 2).map(pet => pet.id),
            [secondRecent.id, firstFavorite.id], "recent pets must preserve selection order");
        assert.throws(() => store.toggleFavoritePet(incubatorUserId, "missing-pet"), /not in your sanctuary/);
        const trophyInsert = store.addPetToHatcheryShowcase(incubatorUserId, firstFavorite.id, 11);
        assert.equal(trophyInsert.pets[trophyInsert.slot]?.id, firstFavorite.id);
        assert.equal(trophyInsert.replacedPetId, null);
        store.addPetToLoadout(incubatorUserId, 0, firstFavorite.id, 12);
        store.addPetToLoadout(incubatorUserId, 0, secondRecent.id, 13);
        assert.deepEqual(store.listPetLoadouts(incubatorUserId)[0].pets.map(pet => pet.id),
            [firstFavorite.id, secondRecent.id]);
        assert.throws(() => store.addPetToLoadout(incubatorUserId, 3, firstFavorite.id), /slot 1, 2 or 3/);
        const loadoutPayload = buildPetLoadoutPanel(firstFavorite, store.listPetLoadouts(incubatorUserId));
        assert.match(JSON.stringify(loadoutPayload.components.map(row => row.toJSON())), /loadout_apply:0/);
        store.applyPetLoadoutToHatcheryShowcase(incubatorUserId, 0, 14);
        store.clearPetLoadout(incubatorUserId, 0, 15);
        assert.equal(store.listPetLoadouts(incubatorUserId).find(item => item.slot === 0)?.pets.length, 0);
        store.resetHatcheryShowcase(incubatorUserId, 16);
        const automaticShowcase = store.hatcheryShowcase(incubatorUserId);
        assert.equal(automaticShowcase.length, PET_HATCHERY_SLOT_COUNT);
        assert.ok(automaticShowcase[0], "automatic hatchery display must select the strongest owned pet");
        const initialSettings = store.hatcherySettings(incubatorUserId);
        assert.equal(initialSettings.showcaseMode, "automatic");
        assert.throws(() => store.updateHatcherySettings(incubatorUserId, { primaryColor: "8b5cf6" }), /#RRGGBB/);
        const themedHatchery = store.updateHatcherySettings(incubatorUserId, {
            primaryColor: "#0EA5E9",
            secondaryColor: "#F472B6",
            accentColor: "#FACC15",
            design: "celestial-sanctum"
        }, 19);
        assert.equal(themedHatchery.primaryColor, "#0ea5e9");
        assert.equal(themedHatchery.design, "celestial-sanctum");
        assert.ok(store.hatcherySettingsHistory(incubatorUserId).length >= 1);
        const sameTickTheme = store.updateHatcherySettings(incubatorUserId, {
            secondaryColor: "#06b6d4"
        }, 19);
        assert.ok(sameTickTheme.updatedAt > themedHatchery.updatedAt,
            "same-tick theme changes must still receive unique cache and history revisions");
        const firstDisplayPet = store.list(incubatorUserId)[0];
        const secondDisplayPet = store.list(incubatorUserId)[1];
        const customShowcase = store.setHatcheryShowcasePet(incubatorUserId, 19, firstDisplayPet.id, 20);
        assert.equal(customShowcase[19]?.id, firstDisplayPet.id);
        assert.equal(store.hatcherySettings(incubatorUserId).showcaseMode, "custom");
        store.setHatcheryShowcasePet(incubatorUserId, 0, secondDisplayPet.id, 21);
        const movedShowcase = store.hatcheryShowcase(incubatorUserId);
        assert.equal(movedShowcase.filter(pet => pet?.id === secondDisplayPet.id).length, 1,
            "a pet must occupy only one display compartment");
        assert.equal(store.clearHatcheryShowcaseSlot(incubatorUserId, 19, 22)[19], null);
        assert.throws(() => store.setHatcheryShowcasePet(incubatorUserId, PET_HATCHERY_SLOT_COUNT, firstDisplayPet.id), /compartment/);
        assert.throws(() => store.setHatcheryShowcasePet(
            incubatorUserId, 0, "not-a-real-pet"
        ), /not in your sanctuary/);
        store.resetHatcheryShowcase(incubatorUserId, 23);
        assert.equal(store.hatcherySettings(incubatorUserId).showcaseMode, "automatic");
        assert.equal(store.toggleFavoritePet(incubatorUserId, firstFavorite.id, 24), false);
        assert.equal(store.favoritePets(incubatorUserId).length, 0);

        const collectionUserId = "982100681471176748";
        const chosenElements = new Set<string>();
        const collectionSpecies = [
            ...PET_SPECIES.filter(species => {
                if (chosenElements.has(species.element)) return false;
                chosenElements.add(species.element);
                return true;
            }),
            ...PET_SPECIES
        ].filter((species, index, all) => all.findIndex(item => item.id === species.id) === index).slice(0, 20);
        const collectionPets = collectionSpecies.map(species => createOwnedPet(collectionUserId, species, 25));
        const collectionDb = new DatabaseSync(store.databasePath);
        try {
            const insert = collectionDb.prepare(
                "INSERT INTO pets(id, user_id, data) VALUES (?, ?, ?) ON CONFLICT(id) DO NOTHING"
            );
            for (const pet of collectionPets) insert.run(pet.id, pet.userId, JSON.stringify(pet));
        } finally {
            collectionDb.close();
        }
        const firstCollectionSync = store.syncPetCollections(collectionUserId, 26);
        assert.ok(firstCollectionSync.progress.find(item => item.id === "elemental-convergence")?.complete);
        assert.ok(firstCollectionSync.progress.find(item => item.id === "living-vault")?.complete);
        assert.ok(firstCollectionSync.newlyUnlockedStyles.includes("elemental-sigil"));
        assert.ok(firstCollectionSync.newlyUnlockedStyles.includes("holographic"));
        assert.deepEqual(store.syncPetCollections(collectionUserId, 27).newlyUnlockedStyles, [],
            "collection rewards must be idempotent");
        assert.ok(store.petCardStyleUnlocks(collectionUserId).some(item => item.styleId === "elemental-sigil"));
        assert.throws(() => store.setPetCardCustomization(
            collectionUserId,
            collectionPets[0].id,
            { styleId: "titan-vault" }
        ), /locked/, "locked collection styles must remain unavailable");
        const styledCollectionPet = store.setPetCardCustomization(
            collectionUserId,
            collectionPets[0].id,
            { styleId: "elemental-sigil", effectId: "dna-pulse" }
        );
        assert.equal(getPetCardStyle(styledCollectionPet).id, "elemental-sigil");
        assert.equal(styledCollectionPet.cardEffectId, "dna-pulse");
        assert.equal(openStore(file).incubator(incubatorUserId).tier, "augmented",
            "the purchased incubator must survive reopening the SQLite store");
        const themedRestored = openStore(file);
        assert.equal(themedRestored.hatcherySettings(incubatorUserId).primaryColor, "#0ea5e9");
        assert.equal(themedRestored.hatcherySettingsHistory(incubatorUserId).length > 0, true);
        const paused = store.setIncubatorAutomation(incubatorUserId, false);
        assert.equal(paused.autoHatchEnabled, false);
        const pausedEgg = store.maybeDropEgg(incubatorUserId, () => 0, 14)!;
        assert.equal(store.autoHatchReadyEggs(incubatorUserId, () => 0.5, 15).length, 0);
        assert.equal(store.eggs(incubatorUserId).length, 1, "paused automation must leave eggs available for manual hatching or sale");
        const pauseSale = store.quoteEggSale(incubatorUserId, [pausedEgg.id]);
        assert.equal(pauseSale.value, getPetEggSaleValue(pausedEgg));
        const soldPauseEgg = store.sellEggs(incubatorUserId, [pausedEgg.id]);
        assert.equal(soldPauseEgg.value, pauseSale.value);
        assert.equal(store.eggs(incubatorUserId).length, 0);
        assert.throws(() => store.sellEggs(incubatorUserId, [pausedEgg.id]), /no longer/i,
            "stale egg sale selections must not double pay");
        const soldEggArchive = store.petAssetArchive(incubatorUserId)
            .find(entry => entry.action === "egg_sold" && entry.assetId === pausedEgg.id)!;
        assert.throws(() => store.restorePetAssetFromArchive(incubatorUserId, soldEggArchive.id), /sold/i,
            "sold archive assets must never restore without an owner balance correction");
        assert.throws(() => store.setIncubatorAutomation("982100681471176745", true), /Purchase/i);
        const resumed = store.setIncubatorAutomation(incubatorUserId, true);
        assert.equal(resumed.autoHatchEnabled, true);

        const failureUserId = "982100681471176746";
        store.upgradeIncubator(failureUserId, 16);
        store.maybeDropEgg(failureUserId, () => 0, 17);
        const automaticFailure = store.autoHatchReadyEggs(failureUserId, () => 0.99, 18);
        assert.equal(automaticFailure.length, 1);
        assert.equal(automaticFailure[0].survived, false, "automatic hatching must retain the normal 92% survival check");
        assert.equal(automaticFailure[0].retained, true, "failed automatic hatches must remain in the owner's incubator");
        assert.equal(store.eggs(failureUserId).length, 1);
        assert.equal(
            store.autoHatchReadyEggs(failureUserId, () => 0.5, 18 + PET_INCUBATOR_RETRY_INTERVAL_MS - 1).length,
            0,
            "automatic retries must wait for the protection interval"
        );
        const automaticRetry = store.autoHatchReadyEggs(failureUserId, () => 0.5, 18 + PET_INCUBATOR_RETRY_INTERVAL_MS);
        assert.equal(automaticRetry[0].survived, true);
        assert.equal(automaticRetry[0].retained, false);
        assert.equal(store.eggs(failureUserId).length, 0);
        assert.equal(store.list(failureUserId).length, 1);
        assert.ok(store.petAssetArchive(failureUserId).some(event =>
            event.action === "auto_hatch_retained" && event.assetId === automaticFailure[0].eggId));
        const recoverablePetArchive = store.petAssetArchive(failureUserId)
            .find(entry => entry.assetType === "pet" && entry.action === "auto_hatch_survived")!;
        const recoveryDb = new DatabaseSync(store.databasePath);
        try {
            recoveryDb.prepare("DELETE FROM pets WHERE id = ?").run(recoverablePetArchive.assetId);
        } finally {
            recoveryDb.close();
        }
        assert.equal(store.get(recoverablePetArchive.assetId), null);
        const restoredPet = store.restorePetAssetFromArchive(failureUserId, recoverablePetArchive.id);
        assert.equal(restoredPet.kind, "pet");
        if (restoredPet.kind === "pet") assert.equal(restoredPet.pet.id, recoverablePetArchive.assetId);
        assert.ok(store.petAssetArchive(failureUserId).some(entry => entry.action === "pet_restored"));

        const saleUserId = "982100681471176747";
        const saleEggs = [
            store.maybeDropEgg(saleUserId, () => 0, 20)!,
            store.maybeDropEgg(saleUserId, () => 0, 21)!,
            store.maybeDropEgg(saleUserId, () => 0, 22)!
        ];
        const selectedSale = store.quoteEggSale(saleUserId, [saleEggs[0].id, saleEggs[2].id]);
        assert.equal(selectedSale.value, getPetEggSaleValue(saleEggs[0]) + getPetEggSaleValue(saleEggs[2]));
        assert.throws(() => store.quoteEggSale(incubatorUserId, [saleEggs[0].id]), /no longer/i,
            "egg sales must never consume another user's eggs");
        const completedSale = store.sellEggs(saleUserId, selectedSale.eggIds);
        assert.equal(completedSale.value, selectedSale.value);
        assert.deepEqual(store.eggs(saleUserId).map(egg => egg.id), [saleEggs[1].id]);
        const picker = buildPetEggPicker([saleEggs[1]], store.incubator(saleUserId));
        const pickerJson = JSON.stringify(picker.components.map(row => row.toJSON()));
        assert.match(pickerJson, /egg_sale_select/);
        assert.match(pickerJson, /egg_sale_all/);
        assert.match(pickerJson, /incubator_upgrade/);
        assert.ok(store.petAssetArchive(saleUserId).some(event =>
            event.action === "egg_sold" && selectedSale.eggIds.includes(event.assetId)),
        "every egg sale must retain a recoverable archive record");
        assert.match(JSON.stringify(buildPetEggSaleConfirmation({ eggIds: [saleEggs[1].id], eggs: [saleEggs[1]], value: completedSale.value }).components.map(row => row.toJSON())), /egg_sale_confirm/);
        assert.match(JSON.stringify(buildPetIncubatorUpgradeConfirmation(PET_AUGMENTED_INCUBATOR_COST, 1).components.map(row => row.toJSON())), /incubator_upgrade_confirm/);

        const commonPool = PET_SPECIES.filter(species => species.rarity === "common");
        const digitalIndex = (commonPool.indexOf(digitalSpecies) + 0.5) / commonPool.length;
        const dropDigital = () => {
            const rolls = [0, 0.1, digitalIndex];
            return store.maybeDropEgg(themedUserId, () => rolls.shift()!, 0)!;
        };
        const ultraHatchUserId = "982100681471176741";
        const ultraBeast = ULTRA_RARE_ELEMENTAL_BEASTS[0];
        const ultraIndex = (PET_SPECIES.filter(species => species.rarity === "ultra-rare").indexOf(ultraBeast) + 0.5)
            / PET_SPECIES.filter(species => species.rarity === "ultra-rare").length;
        const ultraRolls = [0, 0.999, ultraIndex];
        const ultraEgg = store.maybeDropEgg(ultraHatchUserId, () => ultraRolls.shift()!, 0)!;
        assert.equal(ultraEgg.speciesId, ultraBeast.id);
        const protectedUltraFailure = store.hatch(ultraHatchUserId, ultraEgg.id, () => 0.99, 1);
        assert.equal(protectedUltraFailure.survived, false);
        assert.equal(protectedUltraFailure.retained, true, "ultra-rare manual hatch failures must not destroy the egg");
        assert.equal(store.eggs(ultraHatchUserId).length, 1);
        const ultraPet = store.hatch(ultraHatchUserId, ultraEgg.id, () => 0.5, 1).pet!;
        assert.equal(ultraPet.speciesId, ultraBeast.id);
        assert.equal(PET_SPECIES_BY_ID.get(ultraPet.speciesId)?.rarity, "ultra-rare");
        assert.equal(store.selected(ultraHatchUserId)?.id, ultraPet.id,
            "new ultra-rare Beasts must become visible and selected immediately");
        assert.ok(store.petAssetArchive(ultraHatchUserId).some(event => event.action === "manual_hatch_retained"));
        const ultraWorkspace = buildPetWorkspace(ultraHatchUserId, [ultraPet], [], ultraPet);
        const ultraWorkspaceEmbed = JSON.stringify(ultraWorkspace.embeds[0].toJSON());
        assert.match(ultraWorkspaceEmbed, /Ultra-Rare Vault/);
        assert.ok(ultraWorkspaceEmbed.includes(ultraPet.name));
        assert.match(JSON.stringify(ultraWorkspace.components.map(row => row.toJSON())), /inventory_ultra/);
        const digitalEgg = dropDigital();
        assert.equal(digitalEgg.speciesId, digitalSpecies.id);
        const eggRestored = openStore(file);
        assert.equal(eggRestored.eggs(themedUserId)[0].speciesId, digitalSpecies.id);
        const digitalChild = store.hatch(themedUserId, digitalEgg.id, () => 0.5, 1).pet!;
        const secondDigitalEgg = dropDigital();
        const secondDigitalChild = store.hatch(themedUserId, secondDigitalEgg.id, () => 0.5, 1).pet!;
        setSex(digitalChild, "female");
        setSex(secondDigitalChild, "female");
        assert.throws(() => store.breed(themedUserId, digitalChild.id, secondDigitalChild.id, () => 0.5, 4 * PET_STAGE_MS), /female and one male/);
        setSex(secondDigitalChild, "male");
        const bredDigitalEgg = store.breed(themedUserId, digitalChild.id, secondDigitalChild.id, () => 0.5, 4 * PET_STAGE_MS);
        assert.equal(bredDigitalEgg.speciesId, digitalSpecies.id);
        assert.deepEqual(openStore(file).eggs(themedUserId).find(egg => egg.id === bredDigitalEgg.id)!.genetics!.mutationLineage,
            bredDigitalEgg.genetics!.mutationLineage);
        const bredDigital = store.hatch(themedUserId, bredDigitalEgg.id, () => 0.5, 4 * PET_STAGE_MS + 1).pet!;
        assert.equal(PET_SPECIES_BY_ID.get(bredDigital.speciesId)?.theme, "digital");
        assert.equal(openStore(file).get(bredDigital.id)?.speciesId, digitalSpecies.id);
        assert.deepEqual(bredDigital.mutationLineage, bredDigitalEgg.genetics!.mutationLineage);
        assert.equal(getPetImprintProgress(bredDigital), 0);
        const panelPet = { ...bredDigital, hatchedAt: Date.now() };
        const petPanel = buildPetWorkspace(themedUserId, [panelPet], [], panelPet);
        assert.match(JSON.stringify(petPanel.embeds[0].toJSON()), /Maternal.*Paternal/);
        const actionMenu = buildPetActionMenu(panelPet, false, "pet-panel-exact.gif");
        assert.match(JSON.stringify(actionMenu.components.map(row => row.toJSON())), /imprint/,
            "imprint must remain reachable from the selected pet action menu");
        const birth = bredDigital.hatchedAt;
        assert.throws(() => store.imprint(themedUserId, digitalChild.id, birth), /Only bred pets/);
        assert.throws(() => store.imprint(userId, bredDigital.id, birth), /not in your sanctuary/);
        const imprinted = store.imprint(themedUserId, bredDigital.id, birth);
        assert.equal(getPetImprintProgress(imprinted), 20);
        assert.ok(getPetBattleStats(imprinted, birth).power > getPetBattleStats(bredDigital, birth).power);
        assert.throws(() => store.imprint(themedUserId, bredDigital.id, birth), /again/);
        assert.equal(openStore(file).get(bredDigital.id)?.imprint?.progress, 20);
        const newOwner = "982100681471176737";
        const imprintTrade = store.offerTrade("1491266115933048914", themedUserId, newOwner, bredDigital.id, 0, "", birth + 1);
        store.prepareTradeAcceptance(imprintTrade.id, newOwner, 0, birth + 2);
        store.completeTrade(imprintTrade.id, birth + 2);
        assert.throws(() => store.imprint(themedUserId, bredDigital.id, birth + PET_IMPRINT_INTERVAL_MS), /not in your sanctuary/);
        for (let i = 1; i < 5; i++) store.imprint(newOwner, bredDigital.id, birth + i * PET_IMPRINT_INTERVAL_MS);
        assert.equal(getPetImprintProgress(store.get(bredDigital.id)!), 100);
        assert.throws(() => store.imprint(newOwner, bredDigital.id, birth + 5 * PET_IMPRINT_INTERVAL_MS), /fully imprinted/);
        assert.throws(() => store.imprint(newOwner, bredDigital.id, birth + 3 * PET_STAGE_MS), /before adulthood/);
        const imprintParent = { ...store.get(bredDigital.id)!, sex: "female" as const };
        const otherParent = { ...secondDigitalChild, sex: "male" as const };
        const imprintedGenes = breedPetGenetics(imprintParent, otherParent, () => 0.5);
        const plainGenes = breedPetGenetics({ ...imprintParent, imprint: undefined }, otherParent, () => 0.5);
        assert.deepEqual(imprintedGenes.stats, plainGenes.stats, "imprinting must not be inherited");
        const voicePityUserId = "982100681471176738";
        for (let minute = 1; minute < PET_EGG_VOICE_GUARANTEE_MINUTES; minute++) {
            assert.equal(store.maybeDropActivityEgg(voicePityUserId, "voice", () => 0.99, minute), null);
        }
        const voiceProgressRestored = openStore(file);
        const guaranteedEgg = voiceProgressRestored.maybeDropActivityEgg(
            voicePityUserId, "voice", () => 0.99, PET_EGG_VOICE_GUARANTEE_MINUTES
        );
        assert.ok(guaranteedEgg, "voice participation must guarantee an egg by the persisted limit");
        assert.equal(
            voiceProgressRestored.maybeDropActivityEgg(
                voicePityUserId, "voice", () => 0.99, PET_EGG_VOICE_GUARANTEE_MINUTES + 1
            ),
            null,
            "a successful guaranteed drop must reset voice progress"
        );
        const xpBoostUserId = "982100681471176742";
        assert.equal(store.maybeDropActivityEgg(
            xpBoostUserId, "voice", () => PET_EGG_VOICE_XP_BOOST_CHANCE,
            1, PET_EGG_VOICE_XP_BOOST_THRESHOLD
        ), null, "the 11M XP chance boundary must remain deterministic");
        assert.ok(store.maybeDropActivityEgg(
            xpBoostUserId, "voice", () => PET_EGG_VOICE_XP_BOOST_CHANCE - 0.000001,
            2, PET_EGG_VOICE_XP_BOOST_THRESHOLD
        ), "an 11M XP account must receive the 7% voice roll");
        const maxBoostUserId = "982100681471176743";
        assert.ok(store.maybeDropActivityEgg(
            maxBoostUserId, "voice", () => PET_EGG_VOICE_XP_MAX_CHANCE - 0.000001,
            3, PET_EGG_VOICE_XP_MAX_THRESHOLD
        ), "a capstone account must receive the 30% voice roll");
        const capacityUserId = "982100681471176739";
        for (let index = 0; index < PET_EGG_INVENTORY_CAP; index++) {
            assert.ok(store.maybeDropEgg(capacityUserId, () => 0, index));
        }
        assert.equal(store.eggs(capacityUserId).length, PET_EGG_INVENTORY_CAP);
        assert.equal(
            store.maybeDropActivityEgg(capacityUserId, "voice", () => 0, PET_EGG_VOICE_GUARANTEE_MINUTES),
            null,
            "a full incubator must pause further drops"
        );
        assert.ok(
            store.maybeDropEgg("982100681471176740", () => 0, PET_EGG_INVENTORY_CAP),
            "the inventory cap must be per user rather than global"
        );
        assert.equal(store.maybeDropEgg(userId, () => PET_EGG_DROP_CHANCE), null, "the probability boundary must not award an egg");
        const ordinaryEgg = store.maybeDropEgg(userId, () => PET_EGG_DROP_CHANCE / 2, 100)!;
        const ordinary = store.hatch(userId, ordinaryEgg.id, () => 0.5, 200).pet!;
        assert.equal(getPetLevel(ordinary), 1);
        const rareEgg = store.maybeDropEgg(userId, () => 0, 300)!;
        const rareRolls = [0.5, 0.00005];
        const rare = store.hatch(userId, rareEgg.id, () => rareRolls.shift()!, 400).pet!;
        assert.equal(getPetLevel(rare), 100);
        assert.equal(rare.stats.attack, ordinary.stats.attack * 50);
        const trainedParent = { ...rare, sex: "male" as const, xp: rare.xp + 100_000_000, training: { ...rare.training, voiceXp: 100_000_000 } };
        const inherited = breedPetGenetics(trainedParent, { ...ordinary, sex: "female" }, () => 0.5);
        const untrainedInheritance = breedPetGenetics({ ...rare, sex: "male" }, { ...ordinary, sex: "female" }, () => 0.5);
        assert.deepEqual(inherited.stats, untrainedInheritance.stats, "training must not become heritable");
        assert.ok(inherited.stats.attack >= rare.stats.attack, "breeding can preserve and improve the strongest genetic stat");
        const beforeSmallVoiceTick = store.get(ordinary.id)!;
        store.awardPassiveXp(userId, 1, 1);
        const afterSmallVoiceTick = store.get(ordinary.id)!;
        assert.ok(afterSmallVoiceTick.xp > beforeSmallVoiceTick.xp, "small voice ticks must accumulate even for elders");
        assert.deepEqual(getPetBattleStats(afterSmallVoiceTick, 400), getPetBattleStats(beforeSmallVoiceTick, 400),
            "activity XP below a new level must not directly increase combat stats");
        assert.ok(getPetBattleStats({ ...afterSmallVoiceTick, xp: afterSmallVoiceTick.xp + 1_000_000 }, 400).power
            > getPetBattleStats(afterSmallVoiceTick, 400).power, "pet stat levels must increase combat stats");
        await flushJsonWrites();
        const growthRestored = openStore(file);
        assert.equal(growthRestored.get(ordinary.id)!.xp, afterSmallVoiceTick.xp);
        assert.deepEqual(growthRestored.get(rare.id)!.stats, rare.stats);
        assert.equal(getPetLevel(growthRestored.get(rare.id)!), 100);
        store.sell(userId, ordinary.id);
        store.sell(userId, rare.id);

        const egg = store.maybeDropEgg(userId, () => 0, 1_000)!;
        assert.ok(egg);
        const failed = store.hatch(userId, egg.id, () => 0.99, 2_000);
        assert.equal(failed.survived, false);
        assert.equal(store.list(userId).length, 0);

        const livingEgg = store.maybeDropEgg(userId, () => 0, 3_000)!;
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

        const secondEgg = store.maybeDropEgg(userId, () => 0, 5_000)!;
        const second = store.hatch(userId, secondEgg.id, () => 0, 6_000).pet!;
        assert.throws(() => store.breed(userId, first.id, second.id, () => 0, 7_000), /3 days/i);
        setSex(first, "female");
        setSex(second, "male");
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
        assert.equal(bred.xp, 0, "bred eggs must not receive wild starting levels");
        assert.equal(bred.lineage.parentOneId, first.id);
        assert.equal(bred.lineage.parentTwoId, second.id);
        assert.equal(bred.generation, 1);
        assert.ok(formatPetFamilyTree(bred).includes(first.name), "family tree must show the recorded parent");
        assert.equal(bred.lineage.ancestors?.length, 2);
        const secondGenerationGenetics = breedPetGenetics({ ...bred, sex: "female" }, { ...second, sex: "male" }, () => 0.4);
        const secondGeneration = createBredPet(userId, PET_SPECIES_BY_ID.get(bred.speciesId)!, secondGenerationGenetics, bred.id, second.id, 2);
        assert.ok(formatPetFamilyTree(secondGeneration).includes("Grandparents"), "second-generation pets must retain their grandparents");
        assert.ok(secondGenerationGenetics.ancestors?.some(ancestor => ancestor.id === first.id));

        const opponentId = "982100681471176735";
        const opponentEgg = store.maybeDropEgg(opponentId, () => 0, 3_000)!;
        const opponent = store.hatch(opponentId, opponentEgg.id, () => 0, 4_000).pet!;
        assert.throws(() => store.challenge("1491266115933048914", userId, first.id, userId), /itself/i);
        const battleAt = Date.now();
        const challenged = store.challenge("1491266115933048914", userId, first.id, opponentId, battleAt);
        assert.equal(challenged.status, "pending");
        const completed = store.acceptBattle(challenged.id, opponentId, () => 0.5, battleAt + 1_000);
        assert.equal(completed.status, "completed");
        assert.throws(() => store.acceptBattle(challenged.id, opponentId, () => 0.5, battleAt + 2_000), /stale or already resolved/i);
        assert.ok(completed.winnerUserId === userId || completed.winnerUserId === opponentId);
        assert.ok(completed.log.length >= 1);
        const firstRecord = getPetBattleRecord(store.get(first.id)!);
        const opponentRecord = getPetBattleRecord(store.get(opponent.id)!);
        assert.equal(firstRecord.battles + opponentRecord.battles, 2);
        assert.equal(firstRecord.wins + opponentRecord.wins, 1);
        assert.equal(firstRecord.losses + opponentRecord.losses, 1);
        assert.equal(store.listBattlesForPet(first.id).length, 1);
        assert.equal(store.listBattlesForPet(opponent.id).length, 1);
        assert.throws(() => store.challenge("1491266115933048914", userId, first.id, opponentId, battleAt + 1_001), /battle again/i);

        const rendered = await renderPetCard(first);
        assert.ok(rendered.filename.endsWith(".gif") || rendered.filename.endsWith(".png"));
        assert.ok(rendered.buffer.length > 10_000);
        const frames = await renderPetCardFrames(first, Date.now(), 2);
        assert.equal(frames.length, 2);

        await flushJsonWrites();
        const restored = openStore(file);
        assert.equal(restored.list(userId).length, 3);
        assert.equal(restored.eggs(userId).length, 0);
        assert.equal(restored.listBattles(userId)[0]?.status, "completed");
        assert.equal(restored.get(first.id) !== null, true);
        assert.deepEqual(getPetBattleRecord(restored.get(first.id)!), firstRecord, "pet battle records must survive persistence");
        assert.ok(getPetPhysicalAttributes(restored.get(first.id)!).length > 0, "physical genes must survive persistence");
        assert.equal(restored.get(bred.id)?.lineage.ancestors?.length, 2, "ancestry must survive persistence");

        const tradeBuyerId = "1517355213940457516";
        const sellable = restored.list(userId)[0];
        const offer = store.offerTrade("1491266115933048914", userId, tradeBuyerId, sellable.id, 125_000_000, "Elite lineage");
        const prepared = store.prepareTradeAcceptance(offer.id, tradeBuyerId, 125_000_000);
        assert.equal(prepared.price, 125_000_000);
        const completedTrade = store.completeTrade(prepared.id);
        assert.equal(completedTrade.status, "completed");
        assert.equal(store.get(sellable.id)?.userId, tradeBuyerId);
        assert.throws(() => store.completeTrade(prepared.id), /no longer available/i);

        let buyerBalance = 125_000_000;
        let sellerBalance = 0;
        assert.throws(() => settlePetTradePayment({
            debitBuyer: () => { buyerBalance -= 125_000_000; },
            creditSeller: () => { sellerBalance += 125_000_000; },
            completeTrade: () => { throw new Error("SQLite commit interrupted"); },
            refundBuyer: () => { buyerBalance += 125_000_000; },
            revokeSellerCredit: () => { sellerBalance -= 125_000_000; }
        }), /SQLite commit interrupted/);
        assert.equal(buyerBalance, 125_000_000, "buyer debit is compensated after a trade interruption");
        assert.equal(sellerBalance, 0, "seller credit is compensated after a trade interruption");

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
        for (const store of stores) store.close();
        fs.rmSync(directory, { recursive: true, force: true });
    }
}

function commonLegacyPet<T extends { id: string; userId: string; speciesId: string }>(pet: T): T {
    return { ...pet, id: `legacy-${pet.id}`, userId: pet.userId, speciesId: pet.speciesId };
}

void runPetTests().then(() => {
    console.log("Pet species, economy, growth, breeding and card tests passed");
}).catch(error => {
    console.error(error);
    process.exitCode = 1;
});
