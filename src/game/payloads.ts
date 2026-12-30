import { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, StringSelectMenuBuilder } from "discord.js";
import { getVendorSellPrice, ITEM_DEFS, type ItemDef } from "./catalog";
import { getBossPortraitUrl } from "./bossPortraits";
import { getBossBattlePhase } from "../raid/combat";
import { BOSS_TRAITS, RAID_APPROACHES, RAID_BOSS_ROSTER, RAID_MAPS, RAID_MAP_SHORT_LABELS, RAID_TACTICAL_OBJECTIVES, getBossCombatProfile, type RareExtractionRoute } from "../raid/domain";
import { CRAFT_RECIPES } from "./gearEconomy";

export const RAID_RESULT_ACTION_IDS = {
    inventory: "raid_result_inventory",
    history: "raid_result_history",
    bosses: "raid_result_bosses",
    mastery: "raid_result_mastery",
    supplies: "raid_result_supplies",
    bossIntel: "raid_boss_intel"
} as const;

export function buildBossRosterPayload(bossLeaderboard: Array<{ name: string; totalKills: number; bestStreak: number }>): string {
    const embed = new EmbedBuilder()
        .setColor(0xd97706)
        .setTitle("👑 Raid Boss Roster")
        .setDescription(`${RAID_BOSS_ROSTER.length} bosses • Home territories and threat ratings\nSelect a boss below for detailed intel.`)
        .addFields(
            {
                name: "Rotation Key",
                value: Object.values(RAID_MAPS).map(map => `${RAID_MAP_SHORT_LABELS[map.key]} = ${map.label}`).join("\n"),
                inline: false
            },
            {
                name: "Roster Summary",
                value: [
                    `Total Bosses: ${RAID_BOSS_ROSTER.length}`,
                    `Maps Covered: ${Object.keys(RAID_MAPS).length}`,
                    `Highest Threat: ${Math.max(...RAID_BOSS_ROSTER.map(boss => boss.ferocity)).toFixed(2)} ferocity`
                ].join("\n"),
                inline: false
            },
            {
                name: "Boss Leaderboard",
                value: bossLeaderboard.slice(0, 5).map((boss, index) => `#${index + 1} ${boss.name} • ${boss.totalKills} kills • Best streak ${boss.bestStreak}`).join("\n") || "No boss kills recorded.",
                inline: false
            }
        );

    const selector = new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
        new StringSelectMenuBuilder()
            .setCustomId(RAID_RESULT_ACTION_IDS.bossIntel)
            .setPlaceholder("Boss intel and personal progress")
            .addOptions(RAID_BOSS_ROSTER.map(boss => ({ label: boss.name, value: boss.name, description: `${boss.homeMapLabel} • ${boss.ferocity.toFixed(2)}x ferocity` })))
    );
    return JSON.stringify({ embed: embed.toJSON(), components: [selector.toJSON()] });
}

export const RAID_ENCOUNTER_IDS = {
    hiddenExit: "raid_route_hidden_exit",
    routeCache: "raid_route_cache",
    securePerimeter: "raid_branch_secure_perimeter",
    pushObjective: "raid_branch_push_objective",
    stayCourse: "raid_route_stay_course",
    surveySite: "raid_objective_survey",
    rescuePatrol: "raid_objective_rescue",
    attack: "raid_boss_attack",
    defend: "raid_boss_defend",
    heal: "raid_boss_heal",
    scan: "raid_boss_scan",
    extract: "raid_boss_extract"
} as const;

export const GEAR_UI_IDS = {
    repair: "gear_repair",
    insure: "gear_insure",
    craft: "gear_craft",
    upgrade: "gear_upgrade",
    dismantle: "gear_dismantle",
    loadout: "gear_loadout"
} as const;
export const GEAR_PICKER_PREFIX = "gear_pick:";
export const GEAR_ID_FALLBACK_PREFIX = "gear_id:";
export const GEAR_LOADOUT_PICKER_PREFIX = "gear_loadout_pick:";
export const GEAR_LOADOUT_CONTINUE_ID = "gear_loadout_continue";

export function buildGearPickerPayload(input: {
    action: keyof typeof GEAR_UI_IDS;
    inventory: Record<string, number>;
}): {
    embed: ReturnType<EmbedBuilder["toJSON"]>;
    components: Array<ReturnType<ActionRowBuilder<ButtonBuilder>["toJSON"]> | ReturnType<ActionRowBuilder<StringSelectMenuBuilder>["toJSON"]>>;
} {
    const actionLabel = input.action[0].toUpperCase() + input.action.slice(1);
    let candidates = Object.entries(input.inventory)
        .map(([id, quantity]) => ({ id, quantity: Math.max(0, Math.floor(Number(quantity) || 0)), item: ITEM_DEFS[id] }))
        .filter(entry => entry.quantity > 0 && entry.item);
    if (input.action === "upgrade" || input.action === "repair" || input.action === "insure") {
        candidates = candidates.filter(entry => entry.item?.kind === "weapon" || entry.item?.kind === "armor");
    } else if (input.action === "dismantle") {
        candidates = candidates.filter(entry => entry.item?.kind === "weapon" || entry.item?.kind === "armor");
    } else if (input.action === "craft") {
        candidates = CRAFT_RECIPES.map(recipe => ({
            id: recipe.outputId,
            quantity: Math.max(0, Math.floor(Number(input.inventory[recipe.outputId] || 0))),
            item: ITEM_DEFS[recipe.outputId]
        })).filter(entry => Boolean(entry.item));
    }

    candidates.sort((left, right) => left.item!.name.localeCompare(right.item!.name));
    const embed = new EmbedBuilder()
        .setColor(0x7c3aed)
        .setTitle(`Gear ${actionLabel} • Choose an Item`)
        .setDescription(candidates.length
            ? input.action === "craft"
                ? "Choose a recipe output by display name. Required materials are checked when you submit."
                : "Choose by display name from your owned inventory. The item ID is handled automatically."
            : "No owned item can use this action yet. Use the ID fallback only if you know the exact catalog item.")
        .addFields({
            name: "Stash Summary",
            value: candidates.length
                ? candidates.slice(0, 8).map(entry => `${entry.item!.name} ×${entry.quantity}`).join("\n")
                : input.action === "craft" ? "Recipe catalog unavailable." : "No eligible inventory entries."
        });
    const components: Array<ReturnType<ActionRowBuilder<ButtonBuilder>["toJSON"]> | ReturnType<ActionRowBuilder<StringSelectMenuBuilder>["toJSON"]>> = [];
    if (candidates.length) {
        const visible = candidates.slice(0, 25);
        components.push(new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
            new StringSelectMenuBuilder()
                .setCustomId(`${GEAR_PICKER_PREFIX}${input.action}`)
                .setPlaceholder(`Select owned ${input.action === "craft" ? "output" : "gear"}`)
                .addOptions(visible.map(entry => ({
                    label: entry.item!.name.slice(0, 100),
                    value: entry.id,
                    description: `${entry.item!.kind || "item"} • owned ×${entry.quantity}`.slice(0, 100)
                })))
        ).toJSON());
    }
    components.push(new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder().setCustomId(`${GEAR_ID_FALLBACK_PREFIX}${input.action}`)
            .setLabel("Enter Item ID Instead").setStyle(ButtonStyle.Secondary)
    ).toJSON());
    return { embed: embed.toJSON(), components };
}

export function buildGearLoadoutPickerPayload(input: {
    inventory: Record<string, number>;
    selectedWeaponId?: string | null;
    selectedArmorId?: string | null;
}) {
    const options = (kind: "weapon" | "armor") => Object.entries(input.inventory)
        .map(([id, quantity]) => ({ id, quantity: Math.max(0, Math.floor(Number(quantity) || 0)), item: ITEM_DEFS[id] }))
        .filter(entry => entry.quantity > 0 && entry.item?.kind === kind)
        .sort((left, right) => left.item!.name.localeCompare(right.item!.name))
        .slice(0, 25)
        .map(entry => ({
            label: entry.item!.name.slice(0, 100),
            value: entry.id,
            description: `Owned ×${entry.quantity}`.slice(0, 100),
            default: (kind === "weapon" ? input.selectedWeaponId : input.selectedArmorId) === entry.id
        }));
    const weaponOptions = options("weapon");
    const armorOptions = options("armor");
    const embed = new EmbedBuilder()
        .setColor(0x2563eb)
        .setTitle("Save Loadout • Select Owned Gear")
        .setDescription("Pick a weapon and armor by display name, then continue to name and save the loadout. Existing IDs remain available as an exact fallback in the final form.")
        .addFields(
            { name: "Owned Weapons", value: weaponOptions.length ? weaponOptions.slice(0, 5).map(option => option.label).join("\n") : "No owned weapons." },
            { name: "Owned Armor", value: armorOptions.length ? armorOptions.slice(0, 5).map(option => option.label).join("\n") : "No owned armor." }
        );
    const components: Array<ReturnType<ActionRowBuilder<ButtonBuilder>["toJSON"]> | ReturnType<ActionRowBuilder<StringSelectMenuBuilder>["toJSON"]>> = [];
    if (weaponOptions.length) components.push(new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
        new StringSelectMenuBuilder().setCustomId(`${GEAR_LOADOUT_PICKER_PREFIX}weapon`).setPlaceholder("Select owned weapon").addOptions(weaponOptions)
    ).toJSON());
    if (armorOptions.length) components.push(new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
        new StringSelectMenuBuilder().setCustomId(`${GEAR_LOADOUT_PICKER_PREFIX}armor`).setPlaceholder("Select owned armor").addOptions(armorOptions)
    ).toJSON());
    components.push(new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder().setCustomId(GEAR_LOADOUT_CONTINUE_ID).setLabel("Name & Save Loadout").setStyle(ButtonStyle.Primary)
    ).toJSON());
    return { embed: embed.toJSON(), components };
}

function kindLabel(kind?: ItemDef["kind"]): string {
    const key = String(kind || "resource");
    if (key === "weapon") return "Weapons";
    if (key === "armor") return "Armor";
    if (key === "crate") return "Crates";
    if (key === "consumable") return "Consumables";
    if (key === "intel") return "Intel";
    if (key === "module") return "Modules";
    if (key === "collectible") return "Collectibles";
    if (key === "key") return "Key Items";
    if (key === "token") return "Tokens";
    if (key === "achievement") return "Trophies";
    return "Resources";
}

function ferocityLabel(value: number | undefined): string {
    const ferocity = Math.max(0, Number(value || 0));
    if (ferocity >= 2) return "Cataclysmic";
    if (ferocity >= 1.7) return "Apex";
    if (ferocity >= 1.35) return "Brutal";
    if (ferocity >= 1) return "Elite";
    if (ferocity >= 0.75) return "Veteran";
    return "Standard";
}

function toPercent(current: number, max: number): number {
    if (max <= 0) return 0;
    return Math.max(0, Math.min(100, Math.round((current / max) * 100)));
}

function healthBar(currentRaw: number, maxRaw: number, width = 14): string {
    const max = Math.max(1, Math.floor(Number(maxRaw) || 0));
    const current = Math.max(0, Math.min(max, Math.floor(Number(currentRaw) || 0)));
    const fill = Math.max(0, Math.min(width, Math.round((current / max) * width)));
    const empty = Math.max(0, width - fill);
    return `[${"#".repeat(fill)}${"-".repeat(empty)}] ${current}/${max} (${toPercent(current, max)}%)`;
}

export function rarityBadge(rarityRaw?: string): string {
    const rarity = String(rarityRaw || "common").toLowerCase();
    if (rarity === "common") return "C";
    if (rarity === "uncommon") return "U";
    if (rarity === "rare") return "R";
    if (rarity === "epic") return "E";
    if (rarity === "legendary") return "L";
    if (rarity === "mythic") return "M";
    return "?";
}

export function getSellableInventoryOptions(input: {
    inventory: Record<string, number>;
    focusedRaw?: string;
}): Array<{ id: string; name: string; qty: number; unitPrice: number; rarity: string }> {
    const focused = (input.focusedRaw || "").trim().toLowerCase();
    return Object.entries(input.inventory)
        .map(([id, qty]) => ({ id, qty: Math.max(0, Math.floor(Number(qty) || 0)), def: ITEM_DEFS[id] }))
        .filter(entry => entry.qty > 0 && entry.def && entry.def.price > 0)
        .map(entry => ({
            id: entry.id,
            name: entry.def.name,
            qty: entry.qty,
            unitPrice: getVendorSellPrice(entry.id),
            rarity: entry.def.rarity || "common"
        }))
        .filter(entry => {
            if (!focused) return true;
            return `${entry.id} ${entry.name} ${entry.rarity}`.toLowerCase().includes(focused);
        })
        .sort((a, b) => b.unitPrice - a.unitPrice || b.qty - a.qty || a.name.localeCompare(b.name));
}

export function buildSellPickerPayload(input: {
    inventory: Record<string, number>;
    menuId: string;
}): string {
    const sellables = getSellableInventoryOptions({ inventory: input.inventory }).slice(0, 25);
    if (!sellables.length) {
        return "No sellable inventory found. Run /raid, /opencrate, or /shop first.";
    }

    const menu = new StringSelectMenuBuilder()
        .setCustomId(input.menuId)
        .setPlaceholder("Select an owned item to sell")
        .addOptions(
            sellables.map(entry => ({
                label: `${entry.name} x${entry.qty}`.slice(0, 100),
                value: entry.id,
                description: `[${rarityBadge(entry.rarity)}] Sell each for ${entry.unitPrice} FN Token$`.slice(0, 100)
            }))
        );

    const topPreview = sellables
        .slice(0, 6)
        .map(entry => `• [${rarityBadge(entry.rarity)}] ${entry.name} x${entry.qty} -> ${entry.unitPrice} FN Token$ each`)
        .join("\n");

    const embed = new EmbedBuilder()
        .setColor(0x0f766e)
        .setTitle("💼 Marketplace Sell Console")
        .setDescription("Choose an owned item below. After selection, click a quantity button to execute the sale.")
        .addFields(
            { name: "Top Sellable Inventory", value: topPreview || "No data", inline: false },
            { name: "Sell Rule", value: "Vendor payout is 60% of each item base value.", inline: false }
        );

    return JSON.stringify({
        embed: embed.toJSON(),
        components: [new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(menu).toJSON()]
    });
}

export function buildInventoryPayload(input: {
    inventory: Record<string, number>;
    wallet: number;
    gearDurability?: Record<string, number>;
    insuredGear?: Record<string, number>;
}): string {
    const entries = Object.entries(input.inventory)
        .map(([id, qty]) => ({ id, qty: Math.max(0, Math.floor(Number(qty) || 0)), def: ITEM_DEFS[id] }))
        .filter(entry => entry.qty > 0 && entry.def);

    if (!entries.length) {
        const emptyEmbed = new EmbedBuilder()
            .setColor(0x0f766e)
            .setTitle("🎒 Field Inventory")
            .setDescription("Your inventory is currently empty. Run raids, open crates, or buy items to build your loadout.")
            .addFields({ name: "Quick Actions", value: "• /raid\n• /opencrate\n• /shop", inline: false });
        return JSON.stringify({ embed: emptyEmbed.toJSON() });
    }

    const totalStacks = entries.length;
    const totalUnits = entries.reduce((sum, entry) => sum + entry.qty, 0);
    const liquidationValue = entries
        .filter(entry => entry.def.kind !== "achievement")
        .reduce((sum, entry) => sum + getVendorSellPrice(entry.id) * entry.qty, 0);
    const kindOrder: Array<NonNullable<ItemDef["kind"]>> = ["collectible", "achievement", "weapon", "armor", "crate", "consumable", "intel", "key", "module", "resource", "token"];
    const kindLabels: Record<string, string> = {
        collectible: "Collectibles",
        achievement: "Boss Hearts",
        weapon: "Weapons",
        armor: "Armor",
        crate: "Crates",
        consumable: "Consumables",
        resource: "Resources",
        token: "Tokens",
        intel: "Intel",
        key: "Key Items",
        module: "Modules"
    };

    const topByValue = entries
        .filter(entry => entry.def.kind !== "achievement")
        .sort((a, b) => {
            const aValue = a.qty * getVendorSellPrice(a.id);
            const bValue = b.qty * getVendorSellPrice(b.id);
            return bValue - aValue;
        })
        .slice(0, 8)
        .map(entry => {
            const unit = getVendorSellPrice(entry.id);
            return `• [${rarityBadge(entry.def.rarity)}] ${entry.def.name} x${entry.qty} -> ${(unit * entry.qty).toLocaleString()} FN Token$`;
        })
        .join("\n");

    const categoryFields = kindOrder
        .map(kind => {
            const items = entries
                .filter(entry => entry.def.kind === kind)
                .sort((a, b) => b.qty - a.qty || a.def.name.localeCompare(b.def.name))
                .slice(0, 6)
                .map(entry => `• [${rarityBadge(entry.def.rarity)}] ${entry.def.name} x${entry.qty}`)
                .join("\n");
            if (!items) return null;
            return { name: kindLabels[kind] || "Other", value: items, inline: true };
        })
        .filter((field): field is { name: string; value: string; inline: boolean } => Boolean(field));

    const embed = new EmbedBuilder()
        .setColor(0x0f766e)
        .setTitle("🎒 Field Inventory Console")
        .setDescription("Premium loadout and loot snapshot with real-time liquidation analytics.")
        .addFields(
            {
                name: "Inventory Snapshot",
                value: [
                    `Stacks: ${totalStacks}`,
                    `Units: ${totalUnits}`,
                    `Wallet: ${input.wallet.toLocaleString()} FN Token$`,
                    `Estimated Liquidation: ${liquidationValue.toLocaleString()} FN Token$`
                ].join("\n"),
                inline: false
            },
            {
                name: "Highest Value Holdings",
                value: topByValue || "No valuation data.",
                inline: false
            },
            {
                name: "Gear Condition",
                value: entries.filter(entry => entry.def.kind === "weapon" || entry.def.kind === "armor").slice(0, 8).map(entry => `${entry.def.name}: ${Math.max(0, Math.min(100, Math.floor(input.gearDurability?.[entry.id] ?? 100)))}%${input.insuredGear?.[entry.id] ? " • Insured" : ""}`).join("\n") || "No weapons or armor tracked.",
                inline: false
            },
            ...categoryFields.slice(0, 6),
            {
                name: "Next Actions",
                value: "• /sell\n• /opencrate\n• /useitem\n• /raidintel",
                inline: false
            }
        );

    const actionRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
            .setCustomId(RAID_RESULT_ACTION_IDS.inventory)
            .setLabel("View Inventory")
            .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
            .setCustomId(RAID_RESULT_ACTION_IDS.history)
            .setLabel("Raid History")
            .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
            .setCustomId(RAID_RESULT_ACTION_IDS.bosses)
            .setLabel("Boss Roster")
            .setStyle(ButtonStyle.Secondary)
    );

    return JSON.stringify({ embed: embed.toJSON(), components: [actionRow.toJSON()] });
}

export function buildShopPayload(input: {
    shopItemIds: string[];
    inventory: Record<string, number>;
    wallet: number;
}): string {
    const entries = input.shopItemIds
        .map(id => ({ id, def: ITEM_DEFS[id], owned: Math.max(0, Math.floor(Number(input.inventory[id] || 0))) }))
        .filter(entry => Boolean(entry.def));

    const topValue = entries
        .slice()
        .sort((a, b) => (b.def.price || 0) - (a.def.price || 0))
        .slice(0, 8)
        .map(entry => `• [${rarityBadge(entry.def.rarity)}] ${entry.def.name} (${entry.id}) • ${entry.def.price} FN Token$${entry.owned > 0 ? ` • Owned x${entry.owned}` : ""}`)
        .join("\n");

    const kinds: Array<NonNullable<ItemDef["kind"]>> = ["weapon", "armor", "crate", "consumable", "intel", "module", "resource", "token", "collectible"];
    const fields = kinds
        .map(kind => {
            const lines = entries
                .filter(entry => entry.def.kind === kind)
                .sort((a, b) => a.def.price - b.def.price || a.def.name.localeCompare(b.def.name))
                .slice(0, 6)
                .map(entry => `• [${rarityBadge(entry.def.rarity)}] ${entry.def.name} • ${entry.def.price}${entry.owned > 0 ? ` • x${entry.owned}` : ""}`)
                .join("\n");
            if (!lines) return null;
            return { name: kindLabel(kind), value: lines, inline: true };
        })
        .filter((field): field is { name: string; value: string; inline: boolean } => Boolean(field));

    const embed = new EmbedBuilder()
        .setColor(0x155e75)
        .setTitle("🛒 Titan Armory Exchange")
        .setDescription("Premium procurement board for weapons, armor, field consumables, and raid logistics.")
        .addFields(
            {
                name: "Account Snapshot",
                value: [
                    `Wallet: ${input.wallet.toLocaleString()} FN Token$`,
                    `Catalog Entries: ${entries.length}`,
                    `Owned Shop Items: ${entries.filter(entry => entry.owned > 0).length}`
                ].join("\n"),
                inline: false
            },
            {
                name: "Premium Catalog Highlights",
                value: topValue || "No shop data available.",
                inline: false
            },
            ...fields.slice(0, 6),
            {
                name: "Quick Actions",
                value: "• /buy\n• /inventory\n• /loadout\n• /raidintel",
                inline: false
            }
        );

    const economyRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder().setCustomId(GEAR_UI_IDS.repair).setLabel("Repair").setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId(GEAR_UI_IDS.insure).setLabel("Insure").setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId(GEAR_UI_IDS.craft).setLabel("Craft").setStyle(ButtonStyle.Success),
        new ButtonBuilder().setCustomId(GEAR_UI_IDS.upgrade).setLabel("Upgrade").setStyle(ButtonStyle.Danger),
        new ButtonBuilder().setCustomId(GEAR_UI_IDS.dismantle).setLabel("Dismantle").setStyle(ButtonStyle.Secondary)
    );
    const loadoutRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder().setCustomId(GEAR_UI_IDS.loadout).setLabel("Save Loadout").setStyle(ButtonStyle.Primary)
    );
    return JSON.stringify({ embed: embed.toJSON(), components: [economyRow.toJSON(), loadoutRow.toJSON()] });
}

export function buildTradeActionPayload(input: {
    title: string;
    color: number;
    description: string;
    summaryLines: string[];
    nextSteps?: string[];
}): string {
    const embed = new EmbedBuilder()
        .setColor(input.color)
        .setTitle(input.title)
        .setDescription(input.description)
        .addFields(
            { name: "Summary", value: input.summaryLines.join("\n"), inline: false },
            ...(input.nextSteps?.length ? [{ name: "Next Steps", value: input.nextSteps.join("\n"), inline: false }] : [])
        );

    return JSON.stringify({ embed: embed.toJSON() });
}

export function buildCrateOpenPayload(input: {
    crateId: string;
    contents: Array<{ id: string; qty: number }>;
    remaining: number;
    autoSelected: boolean;
}): string {
    const crateDef = ITEM_DEFS[input.crateId];
    const drops = input.contents.map(entry => ({ ...entry, def: ITEM_DEFS[entry.id] }));
    const grouped = ["mythic", "legendary", "epic", "rare", "uncommon", "common"]
        .map(rarity => {
            const lines = drops
                .filter(entry => String(entry.def?.rarity || "common") === rarity)
                .map(entry => `• ${entry.qty}x ${entry.def?.name || entry.id}`)
                .join("\n");
            if (!lines) return null;
            return { name: `${rarity.toUpperCase()} Drops`, value: lines, inline: true };
        })
        .filter((field): field is { name: string; value: string; inline: boolean } => Boolean(field));

    const headline = drops
        .slice()
        .sort((a, b) => (b.def?.price || 0) - (a.def?.price || 0))
        .slice(0, 3)
        .map(entry => `• [${rarityBadge(entry.def?.rarity)}] ${entry.def?.name || entry.id}`)
        .join("\n") || "• No premium drops";

    const embed = new EmbedBuilder()
        .setColor(0x7c3aed)
        .setTitle(`📦 ${crateDef?.name || input.crateId} Opened`)
        .setDescription(input.autoSelected
            ? "Auto-selected your best available crate and processed the opening sequence."
            : "Crate opening complete. Premium loot manifest confirmed.")
        .addFields(
            {
                name: "Crate Status",
                value: [
                    `Remaining: ${input.remaining}`,
                    `Drop Count: ${drops.length}`,
                    `Top Recoveries:`,
                    headline
                ].join("\n"),
                inline: false
            },
            ...grouped.slice(0, 6),
            {
                name: "Next Actions",
                value: "• /inventory\n• /useitem\n• /raid",
                inline: false
            }
        );

    return JSON.stringify({ embed: embed.toJSON() });
}

export function buildConsumableUsePayload(input: {
    itemId: string;
    quantity: number;
    resultText: string;
    autoSelected: boolean;
    adjustmentNote?: string;
}): string {
    const item = ITEM_DEFS[input.itemId];
    const notes = [
        input.autoSelected ? "Auto-selected your highest-priority usable item." : "Manual consumable activation confirmed.",
        input.adjustmentNote || null
    ].filter(Boolean) as string[];

    const embed = new EmbedBuilder()
        .setColor(0x2563eb)
        .setTitle(`🧪 ${item?.name || input.itemId} Activated`)
        .setDescription("Field consumable effect executed and persistence updated.")
        .addFields(
            {
                name: "Use Summary",
                value: [
                    `Item: ${item?.name || input.itemId}`,
                    `Quantity Used: ${input.quantity}`,
                    `Type: ${kindLabel(item?.kind)}`
                ].join("\n"),
                inline: false
            },
            {
                name: "Effect Resolution",
                value: input.resultText,
                inline: false
            },
            {
                name: "Operational Notes",
                value: notes.join("\n") || "No additional notes.",
                inline: false
            }
        );

    return JSON.stringify({ embed: embed.toJSON() });
}

export function buildRaidIntelPayload(input: {
    mapLabel: string;
    description: string;
    recommendedTension: string;
    planLines: string[];
    forecastLines: string[];
    conditionLines: string[];
    dailyLines: string[];
    loadoutLines: string[];
}): string {
    const compact = (lines: string[]) => lines.filter(Boolean).join("\n").slice(0, 1024);
    const forecast = input.forecastLines.map((line, index) => `**${["Low", "Medium", "High"][index] || `Route ${index + 1}`}:** ${line}`);
    const embed = new EmbedBuilder()
        .setColor(0x0ea5e9)
        .setTitle(`Raid Plan • ${input.mapLabel}`)
        .setDescription([
            input.description,
            `**Recommended:** ${input.recommendedTension}`,
            "Read left to right: Plan → Route forecast → Live condition → Your loadout."
        ].join("\n").slice(0, 4096))
        .addFields(
            { name: "1 • Mission Plan", value: compact(input.planLines), inline: false },
            { name: "2 • Route Forecast", value: compact(forecast), inline: false },
            { name: "3 • Current Condition", value: compact(input.conditionLines), inline: false },
            { name: "4 • Your Loadout", value: compact(input.loadoutLines), inline: false },
            { name: "5 • Daily Tactical Layer", value: compact(input.dailyLines), inline: false }
        )
        .setFooter({ text: "All values are preview information. Use /raid to enter the live route and decision flow." });
    return JSON.stringify({ embed: embed.toJSON() });
}

export function buildRaidResultPayload(input: {
    result: {
        success?: boolean;
        net?: number;
        loot?: Array<{ id: string; qty: number }>;
        rxpGain?: number;
        successChance?: number;
        mapLabel?: string;
        tension?: string;
        bossSpawned?: boolean;
        bossDefeated?: boolean;
        bossName?: string;
        bossTitle?: string;
        bossFerocity?: number;
        bossBonusXp?: number;
        bossKillChance?: number;
        pmcHpMax?: number;
        pmcHpRemaining?: number;
        bossHpMax?: number;
        bossHpRemaining?: number;
        bossHeartUnlockedName?: string;
        pmcTierUnlockedLabel?: string;
        pmcTierUnlockedBadge?: string;
        pmcPrestige?: number;
        pmcPrestigeLabel?: string;
        selectedWeaponName?: string;
        selectedArmorName?: string;
        approachLabel?: string;
        mapReputationGain?: number;
        mapReputationPoints?: number;
        mapReputationTier?: string;
        mapReputationTierUnlocked?: string;
        mapReputationProgressPct?: number;
        bossTraitLabels?: string[];
        bossCounteredTraits?: string[];
        bossPhaseNames?: string[];
        bossPhasesReached?: number;
        bossCurrentPhase?: string;
        bossCombatRewardMultiplier?: number;
        extractionRouteLabel?: string;
        branchDecisionLabel?: string;
        mapEventLabel?: string;
        mapEventDetails?: string;
        objectiveOutcome?: string;
        loadoutSetLabel?: string;
        newGearNames?: string[];
        sirGruSupportRole?: string;
        bossCurrentStreak?: number;
        bossBestStreak?: number;
        bossIntelLevel?: number;
        bossHeartUpgradeLevel?: number;
        bossAlternateFormUnlocked?: boolean;
        sirGruXpGained?: number;
        sirGruLevel?: number;
        sirGruLevelBefore?: number;
        sirGruMaxPerkUnlocked?: boolean;
        sirGruAbilities?: string[];
        sirGruTriggeredAbilities?: string[];
        tacticalBrief?: string;
        rareEncounter?: string;
        cooperativeChallenge?: string;
    };
    mapCfg: { key?: string; label: string; bossName: string; lootTier: string };
    fallbackTension: string;
    armyIconUrl: string;
}): string {
    const { result, mapCfg, fallbackTension, armyIconUrl } = input;
    const [tensionLabel, conditionLabel] = (result.tension || fallbackTension).split(" | ");
    const net = result.net || 0;
    const signedNet = `${net >= 0 ? "+" : ""}${net.toLocaleString()}`;
    const lootStacks = new Map<string, number>();
    for (const entry of result.loot || []) {
        if (entry.qty > 0) lootStacks.set(entry.id, (lootStacks.get(entry.id) || 0) + entry.qty);
    }

    const rarityOrder = ["common", "uncommon", "rare", "epic", "legendary", "mythic"];
    const lootEntries = Array.from(lootStacks, ([id, qty]) => ({ id, qty })).map(entry => ({
        ...entry,
        def: ITEM_DEFS[entry.id]
    })).sort((first, second) => rarityOrder.indexOf(second.def?.rarity || "common") - rarityOrder.indexOf(first.def?.rarity || "common") || getVendorSellPrice(second.id) * second.qty - getVendorSellPrice(first.id) * first.qty);
    const lootRows: string[] = [];
    let lootLength = 0;
    for (const entry of lootEntries.slice(0, 6)) {
        const line = `[${rarityBadge(entry.def?.rarity)}] ${entry.qty}x ${entry.def?.name || entry.id}`;
        if (lootLength + line.length + 1 > 500) break;
        lootRows.push(line);
        lootLength += line.length + 1;
    }
    if (lootRows.length < lootEntries.length) lootRows.push(`+${lootEntries.length - lootRows.length} more stacks in inventory`);

    const notableEvents = [
        result.bossHeartUnlockedName ? `Boss heart: ${result.bossHeartUnlockedName}` : null,
        result.pmcTierUnlockedLabel ? `${result.pmcTierUnlockedBadge || "🏅"} PMC tier: ${result.pmcTierUnlockedLabel}` : null,
        result.mapReputationTierUnlocked ? `Map rank: ${result.mapReputationTierUnlocked}` : null,
        result.sirGruLevel && result.sirGruLevelBefore && result.sirGruLevel > result.sirGruLevelBefore ? `Sir Gru reached level ${result.sirGruLevel}` : null
    ].filter(Boolean) as string[];

    const embed = new EmbedBuilder()
        .setColor(result.success ? 0x16a34a : 0xdc2626)
        .setTitle(result.success ? "✅ Raid Extraction Complete" : "❌ Raid Extraction Failed")
        .setDescription([
            `${result.mapLabel || mapCfg.label}`,
            `${tensionLabel || fallbackTension} • ${conditionLabel || "Standard"}`
        ].join("\n"))
        .setThumbnail(result.bossSpawned ? getBossPortraitUrl(result.bossName || mapCfg.bossName) || armyIconUrl : armyIconUrl)
        .addFields(
            {
                name: "1 • Mission Outcome",
                value: [
                    `${result.success ? "✅ EXTRACTED" : "❌ RAID FAILED"} • ${result.successChance || 0}% calculated chance`,
                    result.pmcPrestige ? `PMC Prestige ${result.pmcPrestige}` : null,
                    result.selectedWeaponName || result.selectedArmorName
                        ? `Loadout: ${[result.selectedWeaponName, result.selectedArmorName].filter(Boolean).join(" / ")}`
                        : null
                ].filter(Boolean).join("\n"),
                inline: false
            },
            {
                name: "2 • Path Taken",
                value: [
                    `Approach: ${result.approachLabel || "Balanced"}`,
                    `Decision: ${result.branchDecisionLabel || "Original route"}`,
                    result.extractionRouteLabel ? `Rare route: ${result.extractionRouteLabel}` : "Rare route: none",
                    result.objectiveOutcome ? `Objective: ${result.objectiveOutcome.slice(0, 180)}` : "Objective: none",
                    result.mapEventLabel ? `Map event: ${result.mapEventLabel}` : "Map event: none",
                    result.loadoutSetLabel ? `Loadout synergy: ${result.loadoutSetLabel}` : null
                ].filter(Boolean).join("\n"),
                inline: false
            },
            {
                name: "3 • Encounter",
                value: result.bossSpawned ? [
                    `${result.bossName || mapCfg.bossName} • ${result.bossDefeated ? "Defeated" : "Survived / disengaged"}`,
                    result.bossDefeated && result.bossBonusXp ? `Boss XP: +${result.bossBonusXp}` : null,
                    !result.bossDefeated && result.bossKillChance ? `Takedown chance: ${result.bossKillChance}%` : null,
                    result.bossCurrentPhase ? `Final phase: ${result.bossCurrentPhase}` : null,
                    result.bossPhasesReached ? `Phases reached: ${result.bossPhasesReached}/${result.bossPhaseNames?.length || "?"}` : null,
                    result.bossTraitLabels?.length ? `Traits: ${result.bossTraitLabels.slice(0, 3).join(" • ")}` : null,
                    result.bossCounteredTraits?.length ? `Countered: ${result.bossCounteredTraits.slice(0, 3).join(" • ")}` : null,
                    result.bossHpMax ? `Boss HP: ${result.bossHpRemaining ?? result.bossHpMax}/${result.bossHpMax}` : null,
                    result.pmcHpMax ? `PMC HP: ${result.pmcHpRemaining ?? result.pmcHpMax}/${result.pmcHpMax}` : null,
                    result.sirGruSupportRole ? `Sir Gru: ${result.sirGruSupportRole}` : null
                ].filter(Boolean).join("\n") : "No boss contact. The PMC followed the selected route and resolved extraction normally.",
                inline: false
            },
            {
                name: "4 • Rewards",
                value: [
                    `Net: ${signedNet} FN Token$`,
                    `Raid XP: +${result.rxpGain || 0}`,
                    result.mapReputationGain ? `Map REP: +${result.mapReputationGain}` : null,
                    `Loot: ${lootEntries.reduce((total, entry) => total + entry.qty, 0)} items • value ${lootEntries.reduce((total, entry) => total + getVendorSellPrice(entry.id) * entry.qty, 0).toLocaleString()} FN Token$`,
                    result.newGearNames?.length ? `New gear: ${result.newGearNames.slice(0, 3).join(", ")}` : null
                ].filter(Boolean).join("\n"),
                inline: true
            },
            {
                name: "5 • Recovered Loot",
                value: lootRows.join("\n") || "No loot secured",
                inline: false
            },
            ...(notableEvents.length ? [{
                name: "6 • Unlocks",
                value: notableEvents.slice(0, 3).join("\n").slice(0, 500),
                inline: false
            }] : []),
            ...(result.tacticalBrief || result.rareEncounter || result.cooperativeChallenge ? [{
                name: "7 • Tactical Details",
                value: [
                    result.tacticalBrief ? `Rotation: ${result.tacticalBrief}` : null,
                    result.rareEncounter ? `Rare contact: ${result.rareEncounter}` : null,
                    result.cooperativeChallenge ? `Squad challenge: ${result.cooperativeChallenge}` : null
                ].filter(Boolean).join("\n").slice(0, 950),
                inline: false
            }] : [])
        );

    const actionRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
            .setCustomId(RAID_RESULT_ACTION_IDS.inventory)
            .setLabel("View Inventory")
            .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
            .setCustomId(RAID_RESULT_ACTION_IDS.history)
            .setLabel("Raid History")
            .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
            .setCustomId(RAID_RESULT_ACTION_IDS.bosses)
            .setLabel("Boss Roster")
            .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
            .setCustomId(mapCfg.key ? `${RAID_RESULT_ACTION_IDS.mastery}:${mapCfg.key}` : RAID_RESULT_ACTION_IDS.mastery)
            .setLabel("Map Mastery")
            .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
            .setCustomId(RAID_RESULT_ACTION_IDS.supplies)
            .setLabel("Supplies")
            .setStyle(ButtonStyle.Secondary)
    );

    return JSON.stringify({
        embed: embed.toJSON(),
        components: [actionRow.toJSON()],
        bossPortraitName: result.bossSpawned ? result.bossName || mapCfg.bossName : undefined
    });
}

export function buildBossIntelPayload(input: {
    bossName: string;
    progress?: { encounters: number; kills: number; currentStreak: number; bestStreak: number; intelLevel: number; heartUpgradeLevel: number; alternateFormUnlocked: boolean };
}): string {
    const boss = RAID_BOSS_ROSTER.find(entry => entry.name === input.bossName);
    if (!boss) throw new Error("Unknown raid boss.");
    const profile = getBossCombatProfile(boss.name);
    const progress = input.progress;
    const traits = profile.traits.slice(0, 4).map(key => {
        const trait = BOSS_TRAITS[key];
        return `${trait.label}${trait.counterApproach ? ` • counter: ${RAID_APPROACHES[trait.counterApproach].label}` : ""}`;
    });
    const embed = new EmbedBuilder()
        .setColor(0xd97706)
        .setTitle(boss.name)
        .setImage(getBossPortraitUrl(boss.name))
        .setDescription(`${boss.homeMapLabel} • ${ferocityLabel(boss.ferocity)} ${boss.ferocity.toFixed(2)}x`)
        .addFields(
            { name: "Combat", value: [
                `Traits: ${traits.join("; ") || "Unknown"}`,
                `Phases: ${[...profile.phases].sort((first, second) => second.thresholdPct - first.thresholdPct).map(phase => `${phase.name} (${phase.thresholdPct}%)`).join(" → ")}`
            ].join("\n"), inline: false },
            { name: "Rewards", value: [
                `Raid XP: ${boss.bonusXpRange.join("–")} • Tokens: ${boss.tokenRewardRange.join("–")} • Rare drop ${Math.round(boss.rareDropChance * 100)}%`,
                `Gear: ${[...new Set([...boss.weaponDrops, ...boss.armorDrops])].slice(0, 3).map(id => ITEM_DEFS[id]?.name || id).join(", ") || "None listed"}`
            ].join("\n"), inline: true },
            { name: "Your Record", value: progress
                ? `${progress.kills}/${progress.encounters} kills • Best streak ${progress.bestStreak}\nHeart ${progress.heartUpgradeLevel}/3 • Intel ${progress.intelLevel}/5`
                : "No boss encounters yet.", inline: true }
        );
    return JSON.stringify({ embed: embed.toJSON() });
}

export function buildRareRouteDecisionPayload(input: {
    route: RareExtractionRoute;
    mapLabel: string;
    requiredItemName: string;
}): string {
    const embed = new EmbedBuilder()
        .setColor(0xf59e0b)
        .setTitle("Route Decision • Rare Exit Discovered")
        .setDescription(`${input.route.label} • ${input.mapLabel}\n${input.route.description}\nChoose the safer exit, the high-risk cache, or keep the original route.`.slice(0, 500))
        .addFields(
            { name: "Access", value: `[M] ${input.requiredItemName} • retained after use.`, inline: true },
            { name: "Choose Your Risk", value: [
                `SAFE EXIT → +${Math.round(input.route.safeSuccessBonus * 100)}% extract • -6% tokens`,
                `RISKY CACHE → -${Math.round(input.route.cacheSuccessPenalty * 100)}% extract • +${Math.round(input.route.cacheTokenBonus * 100)}% tokens • +${input.route.cacheBonusRolls} loot`,
                "CURRENT ROUTE → no route changes"
            ].join("\n"), inline: false }
        )
        .setFooter({ text: "20 seconds • timeout keeps the original route" });

    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder().setCustomId(RAID_ENCOUNTER_IDS.hiddenExit).setLabel("Take Hidden Exit").setStyle(ButtonStyle.Success),
        new ButtonBuilder().setCustomId(RAID_ENCOUNTER_IDS.routeCache).setLabel("Breach Cache").setStyle(ButtonStyle.Danger),
        new ButtonBuilder().setCustomId(RAID_ENCOUNTER_IDS.stayCourse).setLabel("Stay Course").setStyle(ButtonStyle.Secondary)
    );
    return JSON.stringify({ embed: embed.toJSON(), components: [row.toJSON()] });
}

export function buildBossBattlePayload(input: {
    bossName: string;
    bossTitle?: string;
    bossFerocity?: number;
    bossTraitLabels?: string[];
    bossCurrentPhase?: string;
    bossKillChance?: number;
    bossHpMax: number;
    pmcLevel?: number;
    pmcPrestige?: number;
    pmcHpMax: number;
    weaponName?: string;
    armorName?: string;
    turn: number;
    totalTurns: number;
    action?: "attack" | "defend" | "heal" | "scan";
    interactive?: boolean;
    bossHpCurrent: number;
    pmcHpCurrent: number;
    rage?: number;
    armorBreak?: number;
    specialAttack?: string;
    scanRevealed?: boolean;
    medPatchCount?: number;
    decisionDeadline?: number;
    phaseMechanic?: string;
    counteredTraits?: string[];
    battleLog?: string[];
    finished?: boolean;
}): string {
    const totalTurns = Math.max(1, Math.floor(input.totalTurns));
    const turn = Math.max(0, Math.min(totalTurns, Math.floor(input.turn)));
    const bossHp = Math.max(0, Math.min(input.bossHpMax, Math.floor(input.bossHpCurrent)));
    const pmcHp = Math.max(0, Math.min(input.pmcHpMax, Math.floor(input.pmcHpCurrent)));
    const phase = input.bossCurrentPhase || getBossBattlePhase(input.bossName, bossHp, input.bossHpMax).name;
    const finished = input.finished === true || turn >= totalTurns || bossHp <= 0 || pmcHp <= 0;
    const actionLabel = input.action === "defend" ? "Defend" : input.action === "heal" ? "Heal" : input.action === "scan" ? "Scan" : "Attack";
    const actionEffect = input.action === "defend"
        ? "Defending"
        : input.action === "heal"
            ? "Field treatment"
            : input.action === "scan"
                ? `Scanning ${phase}`
                : "Direct strike";
    const status = finished
        ? bossHp <= 0
            ? `${input.bossName} was neutralized. The PMC holds the field.`
            : pmcHp <= 0
                ? "PMC incapacitated. Combat ended."
                : `The PMC disengaged. ${input.bossName} remains active.`
        : turn === 0
            ? `${input.bossName} entered the combat zone.`
            : `Turn ${turn}: ${actionLabel}. ${actionEffect}.`;

    const embed = new EmbedBuilder()
        .setColor(finished ? (bossHp <= 0 ? 0x16a34a : 0xdc2626) : 0xef4444)
        .setTitle(`Boss Battle • ${finished ? "Complete" : `Turn ${turn + 1}/${totalTurns}`}`)
        .setDescription(`**${input.bossName}**${input.bossTitle ? ` • ${input.bossTitle}` : ""}\n${phase}`)
        .setImage(getBossPortraitUrl(input.bossName))
        .addFields(
            {
                name: `Boss • ${ferocityLabel(input.bossFerocity)} ${(input.bossFerocity || 1).toFixed(2)}x`,
                value: [
                    `HP ${healthBar(bossHp, input.bossHpMax, 16)}`,
                    `Takedown chance ${Math.max(0, Math.min(100, Math.floor(input.bossKillChance || 0)))}%`,
                    input.bossTraitLabels?.length ? `Traits: ${input.bossTraitLabels.slice(0, 2).join(" • ")}` : null,
                    input.phaseMechanic ? input.phaseMechanic.slice(0, 140) : null,
                    input.specialAttack ? `⚠ ${input.specialAttack.slice(0, 100)}` : null,
                    input.rage ? `Rage ${Math.round(input.rage)}%` : null,
                    input.armorBreak ? `Armor break ${Math.round(input.armorBreak)}%` : null,
                    input.counteredTraits?.length ? `Countered: ${input.counteredTraits.slice(0, 2).join(", ")}` : null
                ].filter(Boolean).join("\n"),
                inline: true
            },
            {
                name: `PMC • Lv ${(input.pmcLevel || 0).toLocaleString()} • P${input.pmcPrestige || 0}`,
                value: [
                    `HP ${healthBar(pmcHp, input.pmcHpMax, 16)}`,
                    input.weaponName || input.armorName ? `Loadout: ${[input.weaponName, input.armorName].filter(Boolean).join(" / ")}` : null,
                    input.medPatchCount !== undefined ? `Med patches: ${input.medPatchCount}` : null,
                    input.scanRevealed ? "Boss intel revealed" : null
                ].filter(Boolean).join("\n"),
                inline: true
            },
            { name: "Action", value: (input.battleLog?.[input.battleLog.length - 1] || `${actionLabel}: ${actionEffect}. ${status}`).slice(0, 240), inline: false },
            ...(!finished && input.decisionDeadline ? [{ name: "Decision", value: `<t:${Math.floor(input.decisionDeadline / 1000)}:R>`, inline: false }] : [])
        )
        .setFooter({ text: `${turn}/${totalTurns} turns` });
    const components = !finished && input.interactive !== false
        ? [new ActionRowBuilder<ButtonBuilder>().addComponents(
            new ButtonBuilder().setCustomId(RAID_ENCOUNTER_IDS.attack).setLabel("Attack").setStyle(ButtonStyle.Danger),
            new ButtonBuilder().setCustomId(RAID_ENCOUNTER_IDS.defend).setLabel("Defend").setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId(RAID_ENCOUNTER_IDS.heal).setLabel(input.medPatchCount === undefined ? "Heal" : `Heal (${Math.max(0, input.medPatchCount)})`).setStyle(ButtonStyle.Success).setDisabled(input.medPatchCount === 0 || pmcHp >= input.pmcHpMax),
            new ButtonBuilder().setCustomId(RAID_ENCOUNTER_IDS.scan).setLabel("Scan").setStyle(ButtonStyle.Primary),
            new ButtonBuilder().setCustomId(RAID_ENCOUNTER_IDS.extract).setLabel("Extract Now").setStyle(ButtonStyle.Secondary)
        ).toJSON()]
        : [];
    return JSON.stringify({ embed: embed.toJSON(), components });
}

export function buildRaidBranchDecisionPayload(input: { mapLabel: string; tension: string }): string {
    const embed = new EmbedBuilder()
        .setColor(0x0ea5e9)
        .setTitle("Route Decision • Choose Your Priority")
        .setDescription(`${input.mapLabel} • ${input.tension} tension\nEach route changes the same raid; nothing is skipped.`)
        .addFields({
            name: "What Changes",
            value: [
                "SAFE PERIMETER → +3% extraction / -4% tokens",
                "HIGH-RISK PUSH → -3% extraction / +6% tokens / +1 loot",
                ...RAID_TACTICAL_OBJECTIVES.map(objective => `${objective.label}: ${objective.description}`),
                `STAY COURSE → keep the original ${input.tension} plan`
            ].join("\n").slice(0, 900),
            inline: false
        })
        .setFooter({ text: "15 seconds • timeout keeps the current plan" });
    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder().setCustomId(RAID_ENCOUNTER_IDS.securePerimeter).setLabel("Secure Perimeter").setStyle(ButtonStyle.Success),
        new ButtonBuilder().setCustomId(RAID_ENCOUNTER_IDS.pushObjective).setLabel("Push Objective").setStyle(ButtonStyle.Danger),
        new ButtonBuilder().setCustomId(RAID_ENCOUNTER_IDS.surveySite).setLabel("Survey Site").setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId(RAID_ENCOUNTER_IDS.rescuePatrol).setLabel("Rescue Patrol").setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId(RAID_ENCOUNTER_IDS.stayCourse).setLabel("Stay Course").setStyle(ButtonStyle.Secondary)
    );
    return JSON.stringify({ embed: embed.toJSON(), components: [row.toJSON()] });
}