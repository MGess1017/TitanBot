import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
    addTokens,
    addInventoryItem,
    canAffordTokens,
    depositToBank,
    ensureUser,
    getBankTokens,
    getBossProgressEntry,
    getMapReputationEntry,
    getPmcBuffs,
    getPmcLevel,
    getPmcPrestigeTier,
    getSirGruLevelFromXp,
    getSirGruLevelXp,
    getSirGruRaidBonuses,
    getSirGruUnlockedAbilities,
    getTokens,
    awardSirGruRaidXp,
    rollSirGruRaidAssist,
    performPmcPrestige,
    SIR_GRU_FOLLOWER_ID,
    SIR_GRU_MAX_LEVEL,
    PMC_LEVEL_CAP,
    PMC_LEVEL_THRESHOLDS,
    PMC_PRESTIGE_CAP,
    PMC_PRESTIGE_LEVEL_REQUIREMENT,
    points,
    applyPmcMilestoneRewards,
    getPmcMasteryLevel,
    recordMapReputation,
    recordBossProgress,
    transferWalletTokens,
    withdrawFromBank,
    withDeferredPointsSave,
    getPointsSaveDiagnostics
} from "../utils";
import { getRaidRewards } from "../game/raid";
import { COLLECTIBLE_ITEM_IDS, getVendorSellPrice, ITEM_DEFS, SHOP_ITEMS, ULTRA_RARE_COLLECTIBLE_IDS } from "../game/catalog";
import { getRouteAccessItemDropChance } from "../raid/runtime";
import { getBossPortraitUrl } from "../game/bossPortraits";
import { buyItem, sellItem } from "../bot/economy/items";
import { CRAFT_RECIPES, craftItem, createAuctionListing, dismantleGear, getDynamicVendorPrice, calculateDynamicLootValue, getGearDurability, insureGear, placeAuctionBid, repairGear, resolveGearLoss, saveLoadout, upgradeGear } from "../game/gearEconomy";
import { buildBossBattlePayload, buildGearLoadoutPickerPayload, buildGearPickerPayload, buildRaidBranchDecisionPayload, buildRaidIntelPayload, buildRaidResultPayload, buildRareRouteDecisionPayload, buildShopPayload, GEAR_ID_FALLBACK_PREFIX, GEAR_LOADOUT_CONTINUE_ID, GEAR_PICKER_PREFIX, GEAR_UI_IDS, RAID_ENCOUNTER_IDS, RAID_RESULT_ACTION_IDS } from "../game/payloads";
import {
    BOSS_TRAITS,
    MAP_REPUTATION_TIERS,
    RAID_APPROACHES,
    RAID_BOSS_ROSTER,
    RAID_MAP_SHORT_LABELS,
    RAID_MAPS,
    RAID_WEAPON_DISCOVERY_TABLE,
    RAID_ARMOR_DISCOVERY_TABLE,
    RARE_EXTRACTION_ROUTES,
    calculateMapReputationGain,
    discoverRareExtractionRoute,
    getBossCombatModifiers,
    getBossCombatProfile,
    getBossWeaponDropWeight,
    getBossRotationTable,
    getMapReputationProgress,
    getRaidBranchModifiers,
    RAID_MAP_EVENTS,
    rollRaidMapEvent,
    mapProjection,
    resolveRaidApproach,
    rollBossSuccessRewards,
    shouldTriggerRaidDecision,
    RAID_APEX_WEAPON_DISCOVERY_TABLE
} from "../raid/domain";
const { readBotSource } = require("../../scripts/lib/bot-source") as { readBotSource: () => string };

function cloneUserState(userId: string) {
    const value = points[userId];
    return value ? JSON.parse(JSON.stringify(value)) : null;
}

function restoreUserState(userId: string, snapshot: unknown): void {
    if (snapshot) {
        points[userId] = snapshot as typeof points[string];
    } else {
        delete points[userId];
    }
}

function runEconomyAndRaidTests(): void {
    const priorNoSaveFlag = process.env.RUNTIME_TEST_NO_POINTS_SAVE;
    process.env.RUNTIME_TEST_NO_POINTS_SAVE = "1";

    const userA = "__test_runtime_user_a__";
    const userB = "__test_runtime_user_b__";
    const snapshotA = cloneUserState(userA);
    const snapshotB = cloneUserState(userB);

    try {
        ensureUser(userA);
        ensureUser(userB);

        points[userA].fnTokens = 0;
        points[userA].bankTokens = 0;
        points[userB].fnTokens = 0;
        points[userB].bankTokens = 0;

        addTokens(userA, 500);
        const afterDeposit = depositToBank(userA, 180);
        assert.equal(afterDeposit.wallet, 320);
        assert.equal(afterDeposit.bank, 180);

        const afterWithdraw = withdrawFromBank(userA, 50);
        assert.equal(afterWithdraw.wallet, 370);
        assert.equal(afterWithdraw.bank, 130);

        const transfer = transferWalletTokens(userA, userB, 120);
        assert.equal(transfer.moved, 120);
        assert.equal(transfer.fromWallet, 250);
        assert.equal(transfer.toWallet, 120);

        assert.equal(getTokens(userA), 250);
        assert.equal(getBankTokens(userA), 130);
        const walletBeforeInvalid = getTokens(userA);
        for (const invalid of [NaN, Infinity, -1, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
            assert.throws(() => addTokens(userA, invalid));
            assert.equal(getTokens(userA), walletBeforeInvalid);
        }
        assert.equal(canAffordTokens(userA, NaN), false);
        assert.equal(buyItem(userA, "field_ration", 1.5).error, "Quantity must be a positive whole number.");
        points[userA].fnTokens = Number.MAX_SAFE_INTEGER;
        assert.throws(() => addTokens(userA, 1));
        assert.equal(points[userA].fnTokens, Number.MAX_SAFE_INTEGER);
        points[userA].fnTokens = walletBeforeInvalid;
        points[userA].inventory.field_ration = 1;
        const inventoryBeforeSaleFailure = points[userA].inventory.field_ration;
        points[userA].fnTokens = Number.MAX_SAFE_INTEGER;
        assert.throws(() => sellItem(userA, "field_ration", 1));
        assert.equal(points[userA].inventory.field_ration, inventoryBeforeSaleFailure, "shop sale rolls inventory back on settlement failure");
        assert.equal(points[userA].fnTokens, Number.MAX_SAFE_INTEGER);
        points[userA].fnTokens = walletBeforeInvalid;

        assert.equal(PMC_LEVEL_CAP, 50000);
        assert.equal(PMC_LEVEL_THRESHOLDS.length, PMC_LEVEL_CAP);
        assert.equal(PMC_LEVEL_THRESHOLDS[PMC_PRESTIGE_LEVEL_REQUIREMENT - 1], 14677517320);
        assert.equal(PMC_LEVEL_THRESHOLDS[PMC_PRESTIGE_LEVEL_REQUIREMENT] - PMC_LEVEL_THRESHOLDS[PMC_PRESTIGE_LEVEL_REQUIREMENT - 1], 250025);
        assert.equal(PMC_LEVEL_THRESHOLDS[PMC_LEVEL_CAP - 1] - PMC_LEVEL_THRESHOLDS[PMC_LEVEL_CAP - 2], 1000000);
        assert.equal(getPmcLevel(PMC_LEVEL_THRESHOLDS[PMC_LEVEL_CAP - 1]), PMC_LEVEL_CAP);
        assert.equal(getPmcPrestigeTier(1).numeral, "I");
        assert.equal(getPmcPrestigeTier(PMC_PRESTIGE_CAP).numeral, "X");
        const veteranBuffs = getPmcBuffs(PMC_PRESTIGE_LEVEL_REQUIREMENT, 0);
        const prestigedBuffs = getPmcBuffs(PMC_PRESTIGE_LEVEL_REQUIREMENT, 5);
        assert.ok(prestigedBuffs.successBonus > veteranBuffs.successBonus);
        assert.ok(prestigedBuffs.tokenBonus > veteranBuffs.tokenBonus);
        assert.ok(prestigedBuffs.defenseBonus > veteranBuffs.defenseBonus);
        assert.ok(prestigedBuffs.xpBonus > veteranBuffs.xpBonus);

        delete (points[userB] as Partial<typeof points[string]>).pmcPrestige;
        delete (points[userB] as Partial<typeof points[string]>).followers;
        assert.equal(ensureUser(userB).pmcPrestige, 0);
        points[userB].pmcXP = PMC_LEVEL_THRESHOLDS[PMC_PRESTIGE_LEVEL_REQUIREMENT - 1];
        points[userB].rxp = 999;
        points[userB].inventory = { scrap: 17 };
        points[userB].fnTokens = 4321;
        points[userB].pmcBossKills = 8;
        points[userB].mapReputation = { plagued_cemetary: { points: 100, raids: 4, extracts: 3, bossEncounters: 2, bossKills: 1, lastRaidAt: 123 } };
        const prestigeResult = performPmcPrestige(userB);
        assert.equal(prestigeResult.prestige, 1);
        assert.equal(prestigeResult.tier?.numeral, "I");
        assert.equal(points[userB].pmcXP, 0);
        assert.equal(points[userB].rxp, 0);
        assert.deepEqual(points[userB].inventory, { scrap: 17 });
        assert.equal(points[userB].fnTokens, 4321);
        assert.equal(points[userB].pmcBossKills, 8);
        assert.equal(points[userB].mapReputation.plagued_cemetary.points, 100);
        assert.equal(points[userB].followers[SIR_GRU_FOLLOWER_ID].name, "Sir Gru");
        assert.equal(points[userB].followers[SIR_GRU_FOLLOWER_ID].level, 1);
        const firstFollowerRaid = awardSirGruRaidXp(points[userB], { success: true, bossSpawned: true, bossDefeated: true, tension: "high", mapDifficulty: "Cataclysmic" });
        assert.ok(firstFollowerRaid.xpGained < getSirGruLevelXp(3));
        assert.equal(points[userB].followers[SIR_GRU_FOLLOWER_ID].raids, 1);
        assert.equal(points[userB].followers[SIR_GRU_FOLLOWER_ID].bossAssists, 1);
        points[userB].followers[SIR_GRU_FOLLOWER_ID].xp = getSirGruLevelXp(SIR_GRU_MAX_LEVEL);
        const maxFollower = ensureUser(userB).followers[SIR_GRU_FOLLOWER_ID];
        assert.equal(maxFollower.level, SIR_GRU_MAX_LEVEL);
        assert.equal(getSirGruLevelFromXp(maxFollower.xp), SIR_GRU_MAX_LEVEL);
        assert.equal(getSirGruRaidBonuses(maxFollower).maxPerkActive, true);
        assert.deepEqual(getSirGruUnlockedAbilities(maxFollower).map(ability => ability.name), ["Scout Ahead", "Ammo Runner", "Guardian Intercept", "Boss Mark", "Cache Sniffer", "Gru's Last Stand"]);
        const maxAssist = rollSirGruRaidAssist(maxFollower, { bet: 1000, success: true, bossSpawned: true, random: () => 0 });
        assert.ok(maxAssist.successBonus > 0);
        assert.ok(maxAssist.tokenBonus > 0);
        assert.ok(maxAssist.bossKillBonus > 0);
        assert.ok(maxAssist.bonusLootRolls >= 2);
        assert.ok(maxAssist.triggeredAbilities.some(name => name.includes("Cache Sniffer")));
        const failedAssist = rollSirGruRaidAssist(maxFollower, { bet: 1000, success: false, bossSpawned: false, random: () => 1 });
        assert.ok(failedAssist.flatFailureMitigation >= 40);
        assert.ok(failedAssist.triggeredAbilities.some(name => name.includes("Guardian Intercept")));
        points[userA].pmcPrestige = 1;
        delete (points[userA] as Partial<typeof points[string]>).followers;
        assert.equal(ensureUser(userA).followers[SIR_GRU_FOLLOWER_ID].name, "Sir Gru");
        points[userB].pmcPrestige = PMC_PRESTIGE_CAP;
        points[userB].pmcXP = PMC_LEVEL_THRESHOLDS[PMC_PRESTIGE_LEVEL_REQUIREMENT - 1];
        assert.ok(performPmcPrestige(userB).error);

        const saveDiagBefore = getPointsSaveDiagnostics();
        const batched = withDeferredPointsSave(() => {
            addTokens(userA, 5);
            addInventoryItem(userA, "scrap", 1);
            return withDeferredPointsSave(() => {
                addTokens(userA, 5);
                return "ok";
            });
        });
        assert.equal(batched, "ok");
        assert.ok(getPointsSaveDiagnostics().deferredSaves >= saveDiagBefore.deferredSaves + 3);
        assert.equal(getPointsSaveDiagnostics().batchDepth, 0);
        assert.equal(getPointsSaveDiagnostics().batchDirty, false);

        const loot = getRaidRewards("found rare loot");
        const extract = getRaidRewards("extracted alive");
        const fail = getRaidRewards("ran out of ammo");
        assert.equal(loot.tokens, 24);
        assert.equal(extract.tokens, 14);
        assert.equal(fail.tokens, 0);

        assert.equal(resolveRaidApproach("unknown").key, "balanced");
        assert.equal(RAID_APPROACHES.balanced.successDelta, 0);
        assert.ok(RAID_APPROACHES.recon.successDelta > 0);
        assert.ok(RAID_APPROACHES.recon.tokenMultiplierDelta < 0);
        assert.ok(RAID_APPROACHES.assault.bossSpawnDelta > 0);
        assert.ok(RAID_APPROACHES.assault.bossKillDelta > 0);
        assert.ok(RAID_APPROACHES.scavenge.lootBonusRolls > 0);
        assert.ok(RAID_APPROACHES.scavenge.successDelta < 0);

        assert.equal(RARE_EXTRACTION_ROUTES.length, 4);
        assert.ok(RARE_EXTRACTION_ROUTES.every(route => route.baseDiscoveryChance < 0.05));
        for (const route of RARE_EXTRACTION_ROUTES) {
            assert.equal(ITEM_DEFS[route.requiredItemId]?.rarity, "mythic");
            assert.ok(!SHOP_ITEMS.includes(route.requiredItemId));
        }
        assert.equal(ITEM_DEFS.collector_titan_vault_core.rarity, "mythic");
        assert.equal(getVendorSellPrice("collector_titan_vault_core"), 55000000);
        assert.equal(getVendorSellPrice("collector_eclipse_vault_deed"), 55000000);
        assert.equal(getVendorSellPrice("collector_void_emperor_crown"), 55000000);
        assert.equal(getVendorSellPrice("collector_abyssal_world_key"), 55000000);
        assert.equal(getVendorSellPrice("collector_black_sun_heart"), 75000000);
        assert.equal(getVendorSellPrice("collector_eternity_contract"), 100000000);
        assert.equal(getVendorSellPrice("collector_starless_codex"), 55000000);
        assert.equal(getVendorSellPrice("collector_eternal_halo"), 100000000);
        for (const itemId of ULTRA_RARE_COLLECTIBLE_IDS) {
            assert.ok(getVendorSellPrice(itemId) > 50000000);
            assert.ok(!SHOP_ITEMS.includes(itemId));
            assert.ok(!CRAFT_RECIPES.some(recipe => recipe.outputId === itemId));
        }
        assert.equal(getVendorSellPrice("collector_ember_contract"), 25000);
        assert.ok(COLLECTIBLE_ITEM_IDS.includes("collector_bloodmoon_deed"));
        assert.ok(ULTRA_RARE_COLLECTIBLE_IDS.includes("collector_titan_vault_core"));
        assert.ok(ULTRA_RARE_COLLECTIBLE_IDS.includes("collector_eternity_contract"));
        for (const partId of ["rail_barrel", "plasma_focusing_lens", "reactor_edge_core", "nullburst_chamber", "eclipse_blade_fragment", "demoncore_shaft", "chaos_splinter"]) {
            assert.ok(ITEM_DEFS[partId], `${partId} should be defined`);
            assert.ok(!SHOP_ITEMS.includes(partId), `${partId} should be found in raid, not bought in shop`);
        }
        assert.ok(CRAFT_RECIPES.some(recipe => recipe.outputId === "plasma_carbine" && recipe.inputs.plasma_focusing_lens === 2));
        assert.ok(CRAFT_RECIPES.some(recipe => recipe.outputId === "chaos_staff" && recipe.inputs.chaos_splinter === 2));
        const scaledRaidWeaponIds = ["emberfall_carbine", "gravecoil_rifle", "voidspike_halberd", "bloodmoon_arbalest", "nullstorm_cannon", "abyssal_railgun", "black_sun_lance", "titanbreaker_maul"];
        for (const weaponId of scaledRaidWeaponIds) {
            assert.equal(ITEM_DEFS[weaponId].kind, "weapon");
            assert.ok(!SHOP_ITEMS.includes(weaponId), `${weaponId} should be found in raids, not bought in shop`);
            assert.ok(RAID_WEAPON_DISCOVERY_TABLE.some(entry => entry.id === weaponId), `${weaponId} should be in raid weapon discovery`);
        }
        assert.ok((ITEM_DEFS.emberfall_carbine.raidAttack || 0) < (ITEM_DEFS.voidspike_halberd.raidAttack || 0));
        assert.ok((ITEM_DEFS.voidspike_halberd.raidAttack || 0) < (ITEM_DEFS.nullstorm_cannon.raidAttack || 0));
        assert.ok((ITEM_DEFS.nullstorm_cannon.raidAttack || 0) < (ITEM_DEFS.titanbreaker_maul.raidAttack || 0));
        assert.ok(RAID_APEX_WEAPON_DISCOVERY_TABLE.some(entry => entry.id === "titanbreaker_maul"));
        assert.ok(getBossWeaponDropWeight("titanbreaker_maul", "Cataclysmic") > getBossWeaponDropWeight("titanbreaker_maul", "Beginner"));
        assert.ok(getBossWeaponDropWeight("titanbreaker_maul", "Cataclysmic") > getBossWeaponDropWeight("emberfall_carbine", "Cataclysmic"));
        const newHardMapKeys = ["obsidian_spire", "nullforge_depths", "bloodmoon_cathedral", "eclipse_bastion", "titanfall_crucible"] as const;
        for (const key of newHardMapKeys) {
            assert.ok(RAID_MAPS[key], `${key} should be registered`);
            assert.ok(RAID_MAPS[key].bossSpawnChance >= 0.39, `${key} should have high boss spawn`);
            assert.equal(RAID_MAPS[key].recommendedTension, "high");
        }
        assert.equal(getRouteAccessItemDropChance({ ultraRareBaseChance: 0.003, legendaryChanceBonus: 0.095, bossDefeated: true, success: true }), 0.0012);
        assert.equal(getRouteAccessItemDropChance({ ultraRareBaseChance: 0.003, legendaryChanceBonus: 0.095, bossDefeated: true, success: false }), 0);
        points[userA].inventory = { pulse_rifle: 1, repair_kit: 1, scrap: 30, rare_material: 4, servo_motor: 1, upgrade_core: 2, combat_stim: 2, power_cell: 2 };
        points[userA].fnTokens = 100000;
        assert.equal(getGearDurability(points[userA], "pulse_rifle"), 100);
        assert.equal(resolveGearLoss(points[userA], "pulse_rifle", true).recovered, false);
        assert.equal(getGearDurability(points[userA], "pulse_rifle"), 92);
        assert.equal(insureGear(points[userA], "pulse_rifle").error, undefined);
        assert.equal(resolveGearLoss(points[userA], "pulse_rifle", false, () => 0).recovered, true);
        points[userA].gearDurability.pulse_rifle = 40;
        assert.equal(repairGear(points[userA], "pulse_rifle").error, undefined);
        assert.equal(getGearDurability(points[userA], "pulse_rifle"), 100);
        const coresBeforeCraft = points[userA].inventory.upgrade_core || 0;
        assert.equal(craftItem(points[userA], CRAFT_RECIPES[0]).error, undefined);
        assert.equal((points[userA].inventory.upgrade_core || 0) > coresBeforeCraft, true);
        assert.equal(upgradeGear(points[userA], "pulse_rifle").error, undefined);
        assert.equal(dismantleGear(points[userA], "pulse_rifle").error, undefined);
        assert.match(saveLoadout(points[userA], "boss-kit", "pulse_rifle", "guardian_plate", "ammo_ap").error || "", /owned weapon/i);
        points[userA].inventory.pulse_rifle = 1;
        points[userA].inventory.guardian_plate = 1;
        assert.match(saveLoadout(points[userA], "boss-kit", "guardian_plate", "guardian_plate", "ammo_ap").error || "", /owned weapon/i);
        assert.match(saveLoadout(points[userA], "boss-kit", "pulse_rifle", "pulse_rifle", "ammo_ap").error || "", /owned armor/i);
        assert.equal(saveLoadout(points[userA], "boss-kit", "pulse_rifle", "guardian_plate", "ammo_ap").error, undefined);
        points[userA].vendorReputation = 2;
        assert.ok(getDynamicVendorPrice(points[userA], "pulse_rifle") < ITEM_DEFS.pulse_rifle.price);
        assert.ok(calculateDynamicLootValue("pulse_rifle", 0.2) > ITEM_DEFS.pulse_rifle.price);
        const listing = createAuctionListing(points[userA], userA, "pulse_rifle", 1, 100, Date.now() + 60_000);
        assert.ok(!("error" in listing));
        assert.equal(points[userA].inventory.pulse_rifle, 0);
        assert.equal(placeAuctionBid(listing as Exclude<typeof listing, { error: string }>, points[userB], userB, 120).error, undefined);
        points[userA].pmcXP = PMC_LEVEL_THRESHOLDS[999];
        assert.ok(applyPmcMilestoneRewards(userA).claimed.includes(1000));
        points[userA].pmcXP = PMC_LEVEL_THRESHOLDS[PMC_LEVEL_CAP - 1] + 2000000;
        assert.equal(getPmcMasteryLevel(points[userA].pmcXP), 2);
        assert.equal(applyPmcMilestoneRewards(userA).masteryLevel, 2);
        const shopPayload = JSON.parse(buildShopPayload({ shopItemIds: SHOP_ITEMS, inventory: points[userA].inventory, wallet: points[userA].fnTokens }));
        assert.deepEqual(shopPayload.components[0].components.map((component: { custom_id: string }) => component.custom_id), Object.values(GEAR_UI_IDS).slice(0, 5));
        assert.equal(shopPayload.components[1].components[0].custom_id, GEAR_UI_IDS.loadout);
        const upgradePicker = buildGearPickerPayload({
            action: "upgrade",
            inventory: { pulse_rifle: 1, repair_kit: 3, upgrade_core: 2 }
        });
        assert.equal(upgradePicker.components[0].components[0].custom_id, `${GEAR_PICKER_PREFIX}upgrade`);
        assert.equal(upgradePicker.components[0].components[0].options[0].label, ITEM_DEFS.pulse_rifle.name);
        assert.doesNotMatch(JSON.stringify(upgradePicker), /repair_kit/);
        assert.equal(upgradePicker.components[1].components[0].custom_id, `${GEAR_ID_FALLBACK_PREFIX}upgrade`);
        const loadoutPicker = buildGearLoadoutPickerPayload({
            inventory: { pulse_rifle: 1, field_vest: 1, repair_kit: 3 },
            selectedWeaponId: "pulse_rifle"
        });
        assert.match(JSON.stringify(loadoutPicker.components), /Select owned weapon/);
        assert.match(JSON.stringify(loadoutPicker.components), /Select owned armor/);
        assert.ok(loadoutPicker.components.some(row => row.components.some((component: { custom_id: string }) => component.custom_id === GEAR_LOADOUT_CONTINUE_ID)));
        const intel = JSON.parse(buildRaidIntelPayload({
            mapLabel: "Cemetery • Hard",
            description: "Focused route preview.",
            recommendedTension: "medium",
            planLines: ["Loot tier: Mid", "Boss spawn: 20%"],
            forecastLines: ["75% extract", "65% extract", "55% extract"],
            conditionLines: ["Fog: reduced visibility"],
            dailyLines: ["Objective: Secure relay"],
            loadoutLines: ["Reactor Blade / Voidscale Regalia"]
        }));
        assert.deepEqual(intel.embed.fields.map((field: { name: string }) => field.name), [
            "1 • Mission Plan", "2 • Route Forecast", "3 • Current Condition", "4 • Your Loadout", "5 • Daily Tactical Layer"
        ]);
        assert.equal(discoverRareExtractionRoute({ mapKey: "plagued_cemetary", tension: "high", reputationLevel: 4, inventory: {}, random: () => 0 }), null);
        const discoveredRoute = discoverRareExtractionRoute({ mapKey: "plagued_cemetary", tension: "high", reputationLevel: 4, inventory: { boneway_key: 1 }, random: () => 0 });
        assert.equal(discoveredRoute?.key, "catacomb_smuggler");
        assert.equal(discoverRareExtractionRoute({ mapKey: "plagued_cemetary", tension: "high", reputationLevel: 4, inventory: { boneway_key: 1 }, random: () => 0.081 }), null);
        const safeBranch = getRaidBranchModifiers(discoveredRoute, "hidden_exit");
        const cacheBranch = getRaidBranchModifiers(discoveredRoute, "route_cache");
        assert.ok(safeBranch.successDelta > 0);
        assert.ok(cacheBranch.successDelta < 0);
        assert.equal(cacheBranch.bonusLootRolls, 2);
        assert.ok(getRaidBranchModifiers(null, "secure_perimeter").successDelta > 0);
        assert.equal(getRaidBranchModifiers(null, "push_objective").bonusLootRolls, 1);
        recordBossProgress(userA, "The Grave Warden", true);
        const firstKillIntelLevel = getBossProgressEntry(userA, "The Grave Warden").intelLevel;
        recordBossProgress(userA, "The Grave Warden", false);
        recordBossProgress(userA, "The Grave Warden", true);
        assert.equal(getBossProgressEntry(userA, "The Grave Warden").kills, 2);
        assert.equal(getBossProgressEntry(userA, "The Grave Warden").currentStreak, 1);
        assert.equal(firstKillIntelLevel, 0);
        for (let i = 0; i < 8; i++) recordBossProgress(userA, "The Grave Warden", true);
        const veteranBoss = getBossProgressEntry(userA, "The Grave Warden");
        assert.equal(veteranBoss.heartUpgradeLevel, 3);
        assert.equal(veteranBoss.alternateFormUnlocked, true);
        assert.ok(veteranBoss.bestStreak >= veteranBoss.currentStreak);
        assert.ok(RAID_MAP_EVENTS.length >= 6);
        assert.notEqual(rollRaidMapEvent("warlords_warcamp", 0, () => 0)?.key, "map_lockdown");
        const eventRolls = [0.11, 0];
        assert.equal(rollRaidMapEvent("warlords_warcamp", 3, () => eventRolls.shift() ?? 1)?.key, "faction_invasion");
        assert.equal(shouldTriggerRaidDecision("low", () => 0.21), true);
        assert.equal(shouldTriggerRaidDecision("low", () => 0.22), false);
        assert.equal(shouldTriggerRaidDecision("high", () => 0.39), true);
        const routePayload = JSON.parse(buildRareRouteDecisionPayload({ route: discoveredRoute!, mapLabel: "FN Plagued Cemetery", requiredItemName: "Boneway Key" }));
        assert.equal(routePayload.components[0].components.length, 3);
        assert.deepEqual(routePayload.components[0].components.map((component: { custom_id: string }) => component.custom_id), [RAID_ENCOUNTER_IDS.hiddenExit, RAID_ENCOUNTER_IDS.routeCache, RAID_ENCOUNTER_IDS.stayCourse]);
        const branchPayload = JSON.parse(buildRaidBranchDecisionPayload({ mapLabel: "FN Plagued Cemetery", tension: "high" }));
        assert.deepEqual(branchPayload.components[0].components.map((component: { custom_id: string }) => component.custom_id), [RAID_ENCOUNTER_IDS.securePerimeter, RAID_ENCOUNTER_IDS.pushObjective, RAID_ENCOUNTER_IDS.surveySite, RAID_ENCOUNTER_IDS.rescuePatrol, RAID_ENCOUNTER_IDS.stayCourse]);
        const battleOpening = JSON.parse(buildBossBattlePayload({ bossName: "The Grave Warden", bossFerocity: 1.2, bossTraitLabels: ["Reactive Armor"], bossCurrentPhase: "Enraged", bossKillChance: 60, bossHpMax: 800, bossHpCurrent: 800, pmcLevel: 1200, pmcPrestige: 2, pmcHpMax: 600, pmcHpCurrent: 600, weaponName: "Pulse Rifle", armorName: "Guardian Plate", turn: 0, totalTurns: 3 }));
        const battleFinal = JSON.parse(buildBossBattlePayload({ bossName: "The Grave Warden", bossFerocity: 1.2, bossTraitLabels: ["Reactive Armor"], bossCurrentPhase: "Enraged", bossKillChance: 60, bossHpMax: 800, bossHpCurrent: 0, pmcLevel: 1200, pmcPrestige: 2, pmcHpMax: 600, pmcHpCurrent: 240, weaponName: "Pulse Rifle", armorName: "Guardian Plate", turn: 3, totalTurns: 3 }));
        assert.equal(battleOpening.components[0].components.length, 5);
        assert.equal(battleOpening.embed.fields[2].name, "Action");
        assert.match(battleOpening.embed.fields[2].value, /entered the combat zone/);
        assert.ok(battleOpening.embed.fields[0].value.includes("800/800"));
        assert.match(battleOpening.embed.description, /Enraged/);
        const battleAction = JSON.parse(buildBossBattlePayload({ bossName: "The Grave Warden", bossHpMax: 800, pmcHpMax: 600, turn: 1, totalTurns: 3, action: "scan", bossHpCurrent: 760, pmcHpCurrent: 600, rage: 20, armorBreak: 30, scanRevealed: true }));
        assert.ok(battleAction.embed.fields[0].value.includes("Armor break 30%"));
        assert.match(battleAction.embed.fields[1].value, /intel revealed/i);
        assert.ok(battleFinal.embed.fields[0].value.includes("0/800"));
        assert.ok(battleFinal.embed.fields[1].value.includes("240/600"));
        assert.ok(battleFinal.embed.fields[2].value.includes("neutralized"));

        delete (points[userA] as Partial<typeof points[string]>).mapReputation;
        assert.equal(getMapReputationEntry(userA, "plagued_cemetary").points, 0);
        const reputationRecord = recordMapReputation({
            userId: userA,
            mapKey: "plagued_cemetary",
            points: 35,
            success: true,
            bossSpawned: true,
            bossDefeated: true,
            timestamp: 12345
        });
        assert.equal(reputationRecord.beforePoints, 0);
        assert.deepEqual(reputationRecord.entry, { points: 35, raids: 1, extracts: 1, bossEncounters: 1, bossKills: 1, lastRaidAt: 12345 });

        assert.equal(getMapReputationProgress(0).tier.label, "Unproven");
        assert.equal(getMapReputationProgress(100).tier.label, "Pathfinder");
        assert.equal(getMapReputationProgress(300).tier.label, "Fixer");
        assert.equal(getMapReputationProgress(700).tier.label, "Vanguard");
        assert.equal(getMapReputationProgress(1400).tier.label, "Map Legend");
        assert.equal(getMapReputationProgress(1400).nextTier, null);
        assert.ok(MAP_REPUTATION_TIERS.every((tier, index) => index === 0 || tier.threshold > MAP_REPUTATION_TIERS[index - 1].threshold));
        assert.ok(calculateMapReputationGain({ mapDifficulty: "Cataclysmic", tension: "high", success: true, bossSpawned: true, bossDefeated: true })
            > calculateMapReputationGain({ mapDifficulty: "Beginner", tension: "low", success: false, bossSpawned: false, bossDefeated: false }));

        for (const boss of RAID_BOSS_ROSTER) {
            const profile = getBossCombatProfile(boss.name);
            assert.ok(profile.traits.length >= 1);
            assert.ok(profile.phases.length >= 2);
            assert.equal(profile.phases[0].thresholdPct, 100);
            assert.ok(profile.traits.every(key => Boolean(BOSS_TRAITS[key])));
        }
        const specialBosses = RAID_BOSS_ROSTER.filter(boss => ["Acid Wraith", "DogMeat", "Wizard Of Chaos", "Queen Of Doom"].includes(boss.name));
        assert.equal(specialBosses.length, 4);
        assert.ok(specialBosses.every(boss => boss.ferocity >= 1.48));
        const chaosBoss = specialBosses.find(boss => boss.name === "Wizard Of Chaos");
        assert.ok(chaosBoss && chaosBoss.ferocity >= 2.5 && chaosBoss.bonusXpRange[0] >= 1000 && chaosBoss.tokenRewardRange[0] >= 800);
        assert.ok((chaosBoss?.spawnWeight || 1) < 0.05);
        assert.ok(["Acid Wraith", "DogMeat", "Queen Of Doom"].every(name => (specialBosses.find(boss => boss.name === name)?.spawnWeight || 1) < 0.5));
        assert.equal(RAID_WEAPON_DISCOVERY_TABLE.filter(entry => ["acid_spitter", "caustic_reaper", "hellhound_carbine", "bloodfang_blade", "doom_scepter", "widow_arc", "chaos_staff", "reality_breaker", "eclipse_glaive", "demoncore_lance"].includes(entry.id)).length, 10);
        assert.equal(RAID_ARMOR_DISCOVERY_TABLE.filter(entry => ["acidbound_shell", "venomward_suit", "hellhide_harness", "doomplate_carapace", "crownfall_raiment", "chaos_mantle", "apocalypse_aegis", "eclipse_bulwark", "demoncore_mail", "wraithveil_hood"].includes(entry.id)).length, 10);
        assert.equal(ITEM_DEFS.chaos_staff.rarity, "mythic");
        assert.equal(ITEM_DEFS.chaos_mantle.rarity, "mythic");
        assert.ok((ITEM_DEFS.chaos_staff.raidAttack || 0) >= 0.15);
        assert.ok((ITEM_DEFS.chaos_mantle.raidDefense || 0) >= 0.17);
        for (const boss of RAID_BOSS_ROSTER) {
            const portrait = getBossPortraitUrl(boss.name);
            assert.ok(portrait?.startsWith("attachment://boss-"));
            assert.equal(portrait, getBossPortraitUrl(boss.name));
        }
        const assaultCounter = getBossCombatModifiers("The Grave Warden", "assault");
        const reconMatch = getBossCombatModifiers("The Grave Warden", "recon");
        assert.ok(assaultCounter.counterBonus > reconMatch.counterBonus);
        assert.ok(assaultCounter.killPenalty > 0);
        assert.ok(assaultCounter.rewardMultiplier > 1 && assaultCounter.rewardMultiplier <= 1.65);

        const originalRandom = Math.random;
        Math.random = () => 0.5;
        try {
            const baseBossReward = rollBossSuccessRewards({ bet: 1000, tension: "medium", mapDifficulty: "Mid", bossFerocity: 1, bonusXpRange: [20, 20], tokenRewardRange: [20, 20] });
            const phaseBossReward = rollBossSuccessRewards({ bet: 1000, tension: "medium", mapDifficulty: "Mid", bossFerocity: 1, bonusXpRange: [20, 20], tokenRewardRange: [20, 20], combatRewardMultiplier: 1.5 });
            assert.ok(phaseBossReward.bossBonusXp > baseBossReward.bossBonusXp);
            assert.ok(phaseBossReward.bossTokenBonus > baseBossReward.bossTokenBonus);
        } finally {
            Math.random = originalRandom;
        }

        const premiumRaidPayload = JSON.parse(buildRaidResultPayload({
            result: {
                success: true,
                bossSpawned: true,
                bossDefeated: true,
                bossName: "The Grave Warden",
                bossTraitLabels: ["Reactive Armor"],
                bossCounteredTraits: ["Reactive Armor"],
                bossPhaseNames: ["Contact", "Enraged"],
                bossPhasesReached: 2,
                bossCurrentPhase: "Enraged",
                bossCombatRewardMultiplier: 1.14,
                mapReputationGain: 29,
                mapReputationPoints: 100,
                mapReputationTier: "Pathfinder",
                mapReputationTierUnlocked: "Pathfinder",
                pmcPrestige: 3,
                pmcPrestigeLabel: "Vanguard",
                sirGruXpGained: 17,
                sirGruLevel: 4,
                sirGruLevelBefore: 3,
                sirGruAbilities: ["Scout Ahead"],
                sirGruTriggeredAbilities: ["Scout Ahead: safer route marked"],
                extractionRouteLabel: "Catacomb Smuggler Exit",
                branchDecisionLabel: "Breach Catacomb Smuggler Exit Cache"
            },
            mapCfg: { label: "FN Plagued Cemetery", bossName: "The Grave Warden", lootTier: "Low to Mid" },
            fallbackTension: "medium",
            armyIconUrl: "https://example.com/army.png"
        }));
        assert.ok(premiumRaidPayload.embed.fields.some((field: { name: string }) => field.name === "3 • Encounter"));
        assert.ok(!premiumRaidPayload.embed.fields.some((field: { name: string }) => field.name === "Follower Support"));
        assert.ok(premiumRaidPayload.embed.fields.find((field: { name: string }) => field.name === "1 • Mission Outcome")?.value.includes("PMC Prestige 3"));
        assert.ok(premiumRaidPayload.embed.fields.find((field: { name: string }) => field.name === "2 • Path Taken")?.value.includes("Catacomb Smuggler Exit"));
        assert.ok(premiumRaidPayload.embed.fields.find((field: { name: string }) => field.name === "6 • Unlocks")?.value.includes("Map rank: Pathfinder"));
        assert.ok(premiumRaidPayload.components[0].components.some((component: { custom_id: string }) => component.custom_id === RAID_RESULT_ACTION_IDS.mastery));
        const botSource = readBotSource();
        assert.match(botSource, /const totalTurns = Math\.max\(6, Math\.min\(8, phaseCount \+ 4\)\)/);
        assert.match(botSource, /withDeferredPointsSave\(\(\) => performRaidUnbatched\(/);
        const rotationA = getBossRotationTable(RAID_MAPS.sunken_village);
        const rotationB = getBossRotationTable(RAID_MAPS.sunken_village);
        assert.equal(rotationA, rotationB);

        for (const mapCfg of Object.values(RAID_MAPS)) {
            for (const itemId of [...mapCfg.successWeapons, ...mapCfg.failureWeapons, ...mapCfg.successArmor, ...mapCfg.failureArmor, mapCfg.bossKit.weaponId, mapCfg.bossKit.armorId]) {
                assert.ok(ITEM_DEFS[itemId], `${mapCfg.key} references unknown gear item ${itemId}`);
            }
            for (const item of [...mapCfg.bonusLootPool, ...mapCfg.crateDropTable, ...mapCfg.bossCrateDropTable]) {
                assert.ok(ITEM_DEFS[item.id], `${mapCfg.key} references unknown loot item ${item.id}`);
            }
            const table = getBossRotationTable(mapCfg);
            const totalShare = table.reduce((sum, entry) => sum + entry.sharePct, 0);
            assert.ok(totalShare >= 99.5 && totalShare <= 100.5);

            for (const tension of ["low", "medium", "high"] as const) {
                const projection = mapProjection(mapCfg, tension);
                assert.ok(projection.successPct >= 6 && projection.successPct <= 93);
                assert.ok(projection.tokenMultiplier >= 0.7);
                assert.ok(projection.xpBand[0] >= 1);
                assert.ok(projection.xpBand[1] >= projection.xpBand[0]);
            }
        }
        const compactBossRows = RAID_BOSS_ROSTER.map(boss => {
            const combatProfile = getBossCombatProfile(boss.name);
            const traitLine = combatProfile.traits.slice(0, 2).map(key => BOSS_TRAITS[key]?.label || key).join("/") || "standard";
            const phaseLine = combatProfile.phases.slice(0, 3).map(phase => phase.name).join(" > ") || "Contact";
            const threat = boss.ferocity >= 2 ? "CAT" : boss.ferocity >= 1.7 ? "APX" : boss.ferocity >= 1.35 ? "BRT" : boss.ferocity >= 1 ? "ELT" : "VET";
            return `${RAID_MAP_SHORT_LABELS[boss.homeMapKey]} ${boss.name} (${threat} ${boss.ferocity.toFixed(2)}) | Rare ${(boss.rareDropChance * 100).toFixed(0)}% | ${traitLine} | ${phaseLine}`;
        });
        const bossChunks: string[] = [];
        for (let index = 0; index < compactBossRows.length; index += 7) bossChunks.push(compactBossRows.slice(index, index + 7).join("\n"));
        assert.ok(bossChunks.every(chunk => chunk.length <= 1024));
        assert.ok(bossChunks.join("\n").length < 4200);
    } finally {
        restoreUserState(userA, snapshotA);
        restoreUserState(userB, snapshotB);
        if (typeof priorNoSaveFlag === "string") process.env.RUNTIME_TEST_NO_POINTS_SAVE = priorNoSaveFlag;
        else delete process.env.RUNTIME_TEST_NO_POINTS_SAVE;
    }
}

runEconomyAndRaidTests();
console.log("economy + raid tests passed");
