"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.handlePetInteraction = handlePetInteraction;
const discord_js_1 = require("discord.js");
const petPanel_1 = require("../../features/petPanel");
const pets_1 = require("../../game/pets");
const petCard_1 = require("../../features/petCard");
const hatcheryCard_1 = require("../../features/hatcheryCard");
const pets_2 = require("../core/pets");
const audit_1 = require("../core/audit");
const rateLimit_1 = require("../../runtime/rateLimit");
const config_1 = require("../core/config");
const utils_1 = require("../../utils");
const staffDesk_1 = require("../staff/staffDesk");
const breedingSelections = new Map();
const breedingPages = new Map();
const inventoryViews = new Map();
const eggSaleSelections = new Map();
const hatcheryDisplayViews = new Map();
const compareSelections = new Map();
async function hatcheryAttachment(userId) {
    const store = (0, pets_2.getPetStore)();
    const rendered = await (0, hatcheryCard_1.renderPetHatchery)({
        ownerId: userId,
        pets: store.list(userId),
        eggs: store.eggs(userId),
        showcase: store.hatcheryShowcase(userId),
        settings: store.hatcherySettings(userId),
        incubator: store.incubator(userId)
    });
    return {
        attachment: new discord_js_1.AttachmentBuilder(rendered.buffer, { name: rendered.filename }),
        filename: rendered.filename
    };
}
async function workspace(userId) {
    const store = (0, pets_2.getPetStore)();
    const selected = store.selected(userId);
    const view = inventoryViews.get(userId) || petPanel_1.DEFAULT_PET_INVENTORY_VIEW;
    const pets = (view.collection === "favorites")
        ? store.favoritePets(userId)
        : view.collection === "recent"
            ? store.recentPets(userId)
            : store.list(userId);
    const collection = store.syncPetCollections(userId);
    const rendered = selected ? await (0, petCard_1.renderPetCard)(selected) : null;
    const payload = (0, petPanel_1.buildPetWorkspace)(userId, pets, store.eggs(userId), selected, view, store.incubator(userId), store.hatcherySettings(userId), collection.progress, rendered?.filename);
    if (!rendered)
        return payload;
    return {
        ...payload,
        files: [new discord_js_1.AttachmentBuilder(rendered.buffer, { name: rendered.filename })],
        attachments: []
    };
}
async function petActionWorkspace(userId) {
    const store = (0, pets_2.getPetStore)();
    const selected = store.selected(userId);
    if (!selected)
        throw new Error("Select a pet first.");
    const rendered = await (0, petCard_1.renderPetCard)(selected);
    return {
        ...(0, petPanel_1.buildPetActionMenu)(selected, store.favoritePetIds(userId).includes(selected.id), rendered.filename),
        files: [new discord_js_1.AttachmentBuilder(rendered.buffer, { name: rendered.filename })],
        attachments: []
    };
}
async function petCardStyleWorkspace(userId, petId) {
    const store = (0, pets_2.getPetStore)();
    const pet = store.get(petId);
    if (!pet || pet.userId !== userId)
        throw new Error("That pet is not in your sanctuary.");
    const rendered = await (0, petCard_1.renderPetCard)(pet);
    return {
        ...(0, petPanel_1.buildPetCardStylePanel)(pet, store.availablePetCardStyleIds(userId), rendered.filename),
        files: [new discord_js_1.AttachmentBuilder(rendered.buffer, { name: rendered.filename })],
        attachments: []
    };
}
async function comparePickerWorkspace(userId) {
    const store = (0, pets_2.getPetStore)();
    const state = compareSelections.get(userId);
    if (!state)
        throw new Error("Choose a first pet to compare again.");
    const first = store.get(state.firstId);
    if (!first || first.userId !== userId)
        throw new Error("The first comparison pet is no longer available.");
    const rendered = await (0, petCard_1.renderPetCard)(first);
    return {
        ...(0, petPanel_1.buildPetComparePicker)(store.list(userId), first, state.page),
        files: [new discord_js_1.AttachmentBuilder(rendered.buffer, { name: rendered.filename })],
        attachments: []
    };
}
async function petComparisonWorkspace(userId, firstId, secondId) {
    const store = (0, pets_2.getPetStore)();
    const first = store.get(firstId);
    const second = store.get(secondId);
    if (!first || !second || first.userId !== userId || second.userId !== userId) {
        throw new Error("Both comparison pets must be in your sanctuary.");
    }
    const [firstRender, secondRender] = await Promise.all([
        (0, petCard_1.renderPetCard)(first),
        (0, petCard_1.renderPetCard)(second)
    ]);
    return {
        ...(0, petPanel_1.buildPetComparison)(first, second, firstRender.filename, secondRender.filename),
        files: [
            new discord_js_1.AttachmentBuilder(firstRender.buffer, { name: firstRender.filename }),
            new discord_js_1.AttachmentBuilder(secondRender.buffer, { name: secondRender.filename })
        ],
        attachments: []
    };
}
async function petLoadoutWorkspace(userId) {
    const store = (0, pets_2.getPetStore)();
    const selected = store.selected(userId);
    if (!selected)
        throw new Error("Select a pet before managing loadouts.");
    const rendered = await (0, petCard_1.renderPetCard)(selected);
    return {
        ...(0, petPanel_1.buildPetLoadoutPanel)(selected, store.listPetLoadouts(userId)),
        files: [new discord_js_1.AttachmentBuilder(rendered.buffer, { name: rendered.filename })],
        attachments: []
    };
}
async function hatcheryCustomizerWorkspace(userId) {
    const rendered = await hatcheryAttachment(userId);
    const payload = (0, petPanel_1.buildPetHatcheryCustomizer)(userId, (0, pets_2.getPetStore)().hatcherySettings(userId), rendered.filename);
    return {
        ...payload,
        files: [rendered.attachment],
        attachments: []
    };
}
async function hatcheryTrophyRoomWorkspace(userId) {
    const store = (0, pets_2.getPetStore)();
    const rendered = await hatcheryAttachment(userId);
    const payload = (0, petPanel_1.buildPetHatcheryTrophyRoom)(userId, store.hatcheryShowcase(userId), store.hatcherySettings(userId), store.incubator(userId), rendered.filename);
    return {
        ...payload,
        files: [rendered.attachment],
        attachments: []
    };
}
async function hatcheryDisplayWorkspace(userId) {
    const store = (0, pets_2.getPetStore)();
    const rendered = await hatcheryAttachment(userId);
    const payload = (0, petPanel_1.buildPetHatcheryDisplaySlots)(userId, store.hatcheryShowcase(userId), store.hatcherySettings(userId), rendered.filename);
    return {
        ...payload,
        files: [rendered.attachment],
        attachments: []
    };
}
async function hatcheryDisplayPetWorkspace(userId, slot, page) {
    const store = (0, pets_2.getPetStore)();
    const showcase = store.hatcheryShowcase(userId);
    const rendered = await hatcheryAttachment(userId);
    const payload = (0, petPanel_1.buildPetHatcheryDisplayPetPicker)(userId, store.list(userId), slot, showcase[slot] || null, store.hatcherySettings(userId), rendered.filename, page);
    return {
        ...payload,
        files: [rendered.attachment],
        attachments: []
    };
}
function resultEmbed(title, description, success = true) {
    return new discord_js_1.EmbedBuilder().setColor(success ? 0x22c55e : 0xef4444)
        .setTitle(title).setDescription(description).setTimestamp();
}
function hasPetRecoveryAccess(interaction) {
    return Boolean(config_1.OWNER_PANEL_USER_IDS.includes(interaction.user.id)
        || ("member" in interaction && (0, staffDesk_1.isStaffMember)(interaction.member)));
}
function breedingStatus(pet, now = Date.now()) {
    if ((0, pets_1.canBreedPet)(pet, now))
        return "Ready";
    const readyAt = Math.max(pet.hatchedAt + pets_1.PET_BREED_AGE_MS, pet.bredAt + 2 * pets_1.PET_STAGE_MS);
    return `Ready <t:${Math.floor(readyAt / 1000)}:R>`;
}
function battleChallengeModal(pet) {
    return new discord_js_1.ModalBuilder().setCustomId(`${petPanel_1.PET_PANEL_PREFIX}battle_submit:${pet.id}`).setTitle(`Challenge with ${pet.name}`.slice(0, 45))
        .addComponents(new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.TextInputBuilder().setCustomId("target_id").setLabel("Opponent Discord user ID")
        .setStyle(discord_js_1.TextInputStyle.Short).setRequired(true).setMinLength(17).setMaxLength(21)));
}
function hatcheryHexModal(settings) {
    return new discord_js_1.ModalBuilder().setCustomId(`${petPanel_1.PET_PANEL_PREFIX}hatchery_hex_submit`)
        .setTitle("FN Hatchery Hex Colors")
        .addComponents(new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.TextInputBuilder().setCustomId("primary_hex").setLabel("Primary glow #RRGGBB")
        .setStyle(discord_js_1.TextInputStyle.Short).setRequired(true).setMinLength(7).setMaxLength(7)
        .setValue(settings.primaryColor.toUpperCase())), new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.TextInputBuilder().setCustomId("secondary_hex").setLabel("Glass / secondary #RRGGBB")
        .setStyle(discord_js_1.TextInputStyle.Short).setRequired(true).setMinLength(7).setMaxLength(7)
        .setValue(settings.secondaryColor.toUpperCase())), new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.TextInputBuilder().setCustomId("accent_hex").setLabel("Signals / accents #RRGGBB")
        .setStyle(discord_js_1.TextInputStyle.Short).setRequired(true).setMinLength(7).setMaxLength(7)
        .setValue(settings.accentColor.toUpperCase())));
}
function petTradeModal(pet) {
    return new discord_js_1.ModalBuilder().setCustomId(`${petPanel_1.PET_PANEL_PREFIX}trade_submit:${pet.id}`).setTitle(`Trade ${pet.name}`.slice(0, 45))
        .addComponents(new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.TextInputBuilder().setCustomId("buyer_id").setLabel("Buyer Discord user ID")
        .setStyle(discord_js_1.TextInputStyle.Short).setRequired(true).setMinLength(17).setMaxLength(21)), new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.TextInputBuilder().setCustomId("price").setLabel("Asking price in FN Token$ (0 = gift)")
        .setStyle(discord_js_1.TextInputStyle.Short).setRequired(true).setMinLength(1).setMaxLength(13)), new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.TextInputBuilder().setCustomId("notes").setLabel("Trade note")
        .setStyle(discord_js_1.TextInputStyle.Short).setRequired(false).setMaxLength(300)));
}
async function handlePetInteraction(interaction) {
    if (!(interaction.isButton() || interaction.isStringSelectMenu() || interaction.isModalSubmit()))
        return false;
    if (!interaction.customId.startsWith(petPanel_1.PET_PANEL_PREFIX))
        return false;
    const [, rawAction, rawId, secondId] = interaction.customId.split(":");
    const userId = interaction.user.id;
    const store = (0, pets_2.getPetStore)();
    const initiatedFromActionMenu = rawAction === "pet_more_select" && interaction.isStringSelectMenu();
    let action = rawAction;
    let id = rawId;
    if (initiatedFromActionMenu) {
        action = interaction.values[0];
        id = store.selected(userId)?.id || "";
    }
    const petActionTrigger = interaction.isButton() || initiatedFromActionMenu;
    try {
        (0, rateLimit_1.rejectIfRateLimited)(userId, config_1.COMMAND_RATE_LIMIT_WINDOW_MS);
        if (action === "recovery_select" && interaction.isStringSelectMenu()) {
            if (!hasPetRecoveryAccess(interaction))
                throw new Error("Only authorized staff can restore pet archive assets.");
            const entry = store.petAssetArchiveEntry(id, interaction.values[0]);
            if (!entry)
                throw new Error("That protected archive record is no longer available.");
            await interaction.update((0, petPanel_1.buildPetRecoveryConfirmation)(entry));
            return true;
        }
        if (action === "recovery_cancel" && interaction.isButton()) {
            if (!hasPetRecoveryAccess(interaction))
                throw new Error("Only authorized staff can open pet recovery records.");
            await interaction.update((0, petPanel_1.buildPetRecoveryCenter)(id, store.petAssetArchive(id, 25)));
            return true;
        }
        if (action === "recovery_confirm" && interaction.isButton()) {
            if (!hasPetRecoveryAccess(interaction) || !secondId) {
                throw new Error("Only authorized staff can restore pet archive assets.");
            }
            const restored = store.restorePetAssetFromArchive(id, secondId);
            (0, audit_1.appendAuditEvent)("pet_asset_restored", {
                actorId: userId,
                userId: id,
                archiveId: secondId,
                assetType: restored.kind,
                assetId: restored.kind === "pet" ? restored.pet.id : restored.egg.id
            });
            const speciesId = restored.kind === "pet" ? restored.pet.speciesId : restored.egg.speciesId;
            await interaction.update({
                embeds: [resultEmbed("🛟 Protected asset restored", `${restored.kind === "pet" ? "Pet" : "Egg"} **${pets_1.PET_SPECIES_BY_ID.get(speciesId)?.name || speciesId}** was restored for <@${id}> after duplicate, ownership, sold-history and capacity checks passed.`)],
                components: [new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.ButtonBuilder().setCustomId(`${petPanel_1.PET_PANEL_PREFIX}recovery_cancel:${id}`)
                        .setLabel("Back to Recovery Center").setStyle(discord_js_1.ButtonStyle.Secondary))]
            });
            return true;
        }
        if (action === "mutation_reveal_continue" && interaction.isButton()) {
            const pet = store.get(id);
            if (!pet || pet.userId !== userId)
                throw new Error("That mutation reveal is no longer available.");
            store.markMutationRevealSeen(userId, pet.id);
            store.select(userId, pet.id);
            (0, audit_1.appendAuditEvent)("pet_mutation_reveal_viewed", {
                userId, petId: pet.id, mutationCount: pet.mutationCount
            });
            await interaction.update(await workspace(userId));
            return true;
        }
        if (action === "pet_more" && interaction.isButton()) {
            await interaction.update(await petActionWorkspace(userId));
            return true;
        }
        if (action === "favorite" && initiatedFromActionMenu) {
            const pet = store.get(id);
            if (!pet || pet.userId !== userId)
                throw new Error("That pet is not in your sanctuary.");
            const favorite = store.toggleFavoritePet(userId, pet.id);
            await interaction.update(await workspace(userId));
            (0, audit_1.appendAuditEvent)(favorite ? "pet_favorite_added" : "pet_favorite_removed", {
                userId, petId: pet.id, favorite
            });
            return true;
        }
        if (action === "card_style" && initiatedFromActionMenu) {
            await interaction.update(await petCardStyleWorkspace(userId, id));
            return true;
        }
        if (action === "card_style_select" && interaction.isStringSelectMenu()) {
            const pet = store.setPetCardCustomization(userId, id, {
                styleId: interaction.values[0]
            });
            (0, audit_1.appendAuditEvent)("pet_card_style_changed", {
                userId, petId: pet.id, styleId: pet.cardStyleId || "automatic"
            });
            await interaction.update(await petCardStyleWorkspace(userId, pet.id));
            return true;
        }
        if (action === "card_effect_select" && interaction.isStringSelectMenu()) {
            const pet = store.setPetCardCustomization(userId, id, {
                effectId: interaction.values[0]
            });
            (0, audit_1.appendAuditEvent)("pet_card_effect_changed", {
                userId, petId: pet.id, effectId: pet.cardEffectId || "adaptive"
            });
            await interaction.update(await petCardStyleWorkspace(userId, pet.id));
            return true;
        }
        if (action === "card_style_auto" && interaction.isButton()) {
            const pet = store.setPetCardCustomization(userId, id, { styleId: "automatic" });
            (0, audit_1.appendAuditEvent)("pet_card_style_changed", {
                userId, petId: pet.id, styleId: "automatic"
            });
            await interaction.update(await petCardStyleWorkspace(userId, pet.id));
            return true;
        }
        if (action === "compare" && initiatedFromActionMenu) {
            const pet = store.get(id);
            if (!pet || pet.userId !== userId)
                throw new Error("That pet is not in your sanctuary.");
            compareSelections.set(userId, { firstId: pet.id, page: 0 });
            await interaction.update(await comparePickerWorkspace(userId));
            return true;
        }
        if (action === "compare_again" && interaction.isButton()) {
            const pet = store.get(id) || store.selected(userId);
            if (!pet || pet.userId !== userId)
                throw new Error("That pet is not in your sanctuary.");
            compareSelections.set(userId, { firstId: pet.id, page: 0 });
            await interaction.update(await comparePickerWorkspace(userId));
            return true;
        }
        if ((action === "compare_first" || action === "compare_prev"
            || action === "compare_next" || action === "compare_last") && interaction.isButton()) {
            const state = compareSelections.get(userId);
            if (!state)
                throw new Error("Choose a first pet to compare again.");
            const lastPage = Math.max(0, Math.ceil(Math.max(0, store.list(userId).length - 1) / petPanel_1.PET_INVENTORY_PAGE_SIZE) - 1);
            state.page = action === "compare_first" ? 0
                : action === "compare_last" ? lastPage
                    : action === "compare_prev" ? Math.max(0, state.page - 1)
                        : Math.min(lastPage, state.page + 1);
            compareSelections.set(userId, state);
            await interaction.update(await comparePickerWorkspace(userId));
            return true;
        }
        if (action === "compare_select" && interaction.isStringSelectMenu()) {
            const state = compareSelections.get(userId);
            if (!state)
                throw new Error("Choose a first pet to compare again.");
            await interaction.update(await petComparisonWorkspace(userId, state.firstId, interaction.values[0]));
            return true;
        }
        if (action === "trophy_add" && initiatedFromActionMenu) {
            const pet = store.get(id);
            if (!pet || pet.userId !== userId)
                throw new Error("That pet is not in your sanctuary.");
            const result = store.addPetToHatcheryShowcase(userId, pet.id);
            (0, audit_1.appendAuditEvent)("pet_trophy_added", {
                userId, petId: pet.id, slot: result.slot, replacedPetId: result.replacedPetId
            });
            await interaction.update(await hatcheryTrophyRoomWorkspace(userId));
            return true;
        }
        if ((action === "loadout_1" || action === "loadout_2" || action === "loadout_3")
            && initiatedFromActionMenu) {
            const slot = Number(action.slice(-1)) - 1;
            const pet = store.get(id);
            if (!pet || pet.userId !== userId)
                throw new Error("That pet is not in your sanctuary.");
            store.addPetToLoadout(userId, slot, pet.id);
            (0, audit_1.appendAuditEvent)("pet_loadout_added", { userId, petId: pet.id, slot });
            await interaction.update(await petLoadoutWorkspace(userId));
            return true;
        }
        if (action === "loadouts" && initiatedFromActionMenu) {
            await interaction.update(await petLoadoutWorkspace(userId));
            return true;
        }
        if ((action === "loadout_add" || action === "loadout_clear" || action === "loadout_apply")
            && interaction.isButton()) {
            const slot = Number(id);
            if (action === "loadout_clear") {
                store.clearPetLoadout(userId, slot);
                (0, audit_1.appendAuditEvent)("pet_loadout_cleared", { userId, slot });
                await interaction.update(await petLoadoutWorkspace(userId));
                return true;
            }
            if (action === "loadout_apply") {
                store.applyPetLoadoutToHatcheryShowcase(userId, slot);
                (0, audit_1.appendAuditEvent)("pet_loadout_applied", { userId, slot });
                await interaction.update(await hatcheryTrophyRoomWorkspace(userId));
                return true;
            }
            const selected = store.selected(userId);
            if (!selected)
                throw new Error("Select a pet to add to the loadout.");
            store.addPetToLoadout(userId, slot, selected.id);
            (0, audit_1.appendAuditEvent)("pet_loadout_added", { userId, petId: selected.id, slot });
            await interaction.update(await petLoadoutWorkspace(userId));
            return true;
        }
        if (action === "hatchery_trophy" && interaction.isButton()) {
            await interaction.update(await hatcheryTrophyRoomWorkspace(userId));
            return true;
        }
        if (action === "hatchery_customize" && interaction.isButton()) {
            await interaction.update(await hatcheryCustomizerWorkspace(userId));
            return true;
        }
        if (action === "hatchery_back" && interaction.isButton()) {
            hatcheryDisplayViews.delete(userId);
            await interaction.update(await workspace(userId));
            return true;
        }
        if ((action === "hatchery_primary" || action === "hatchery_secondary" || action === "hatchery_accent")
            && interaction.isStringSelectMenu()) {
            const key = action === "hatchery_primary" ? "primaryColor"
                : action === "hatchery_secondary" ? "secondaryColor" : "accentColor";
            store.updateHatcherySettings(userId, { [key]: interaction.values[0] });
            await interaction.update(await hatcheryCustomizerWorkspace(userId));
            return true;
        }
        if (action === "hatchery_design" && interaction.isStringSelectMenu()) {
            store.updateHatcherySettings(userId, { design: interaction.values[0] });
            await interaction.update(await hatcheryCustomizerWorkspace(userId));
            return true;
        }
        if (action === "hatchery_hex" && interaction.isButton()) {
            await interaction.showModal(hatcheryHexModal(store.hatcherySettings(userId)));
            return true;
        }
        if (action === "hatchery_hex_submit" && interaction.isModalSubmit()) {
            store.updateHatcherySettings(userId, {
                primaryColor: interaction.fields.getTextInputValue("primary_hex").trim(),
                secondaryColor: interaction.fields.getTextInputValue("secondary_hex").trim(),
                accentColor: interaction.fields.getTextInputValue("accent_hex").trim()
            });
            const payload = await hatcheryCustomizerWorkspace(userId);
            if (interaction.isFromMessage())
                await interaction.update(payload);
            else
                await interaction.reply({ ...payload, flags: discord_js_1.MessageFlags.Ephemeral });
            return true;
        }
        if (action === "hatchery_theme_reset" && interaction.isButton()) {
            store.resetHatcherySettings(userId);
            await interaction.update(await hatcheryCustomizerWorkspace(userId));
            return true;
        }
        if (action === "hatchery_display" && interaction.isButton()) {
            await interaction.update(await hatcheryDisplayWorkspace(userId));
            return true;
        }
        if (action === "hatchery_display_auto" && interaction.isButton()) {
            store.resetHatcheryShowcase(userId);
            await interaction.update(await workspace(userId));
            return true;
        }
        if (action === "hatchery_slot" && interaction.isStringSelectMenu()) {
            const slot = Number(interaction.values[0]);
            if (!Number.isInteger(slot) || slot < 0 || slot >= pets_1.PET_HATCHERY_SLOT_COUNT) {
                throw new Error("Choose a valid hatchery compartment.");
            }
            hatcheryDisplayViews.set(userId, { slot, page: 0 });
            await interaction.update(await hatcheryDisplayPetWorkspace(userId, slot, 0));
            return true;
        }
        if ((action === "hatchery_display_first" || action === "hatchery_display_prev"
            || action === "hatchery_display_next" || action === "hatchery_display_last") && interaction.isButton()) {
            const view = hatcheryDisplayViews.get(userId);
            if (!view)
                throw new Error("Choose a hatchery compartment again.");
            const lastPage = Math.max(0, Math.ceil(store.list(userId).length / petPanel_1.PET_INVENTORY_PAGE_SIZE) - 1);
            const page = action === "hatchery_display_first" ? 0
                : action === "hatchery_display_last" ? lastPage
                    : action === "hatchery_display_prev" ? Math.max(0, view.page - 1)
                        : Math.min(lastPage, view.page + 1);
            view.page = page;
            hatcheryDisplayViews.set(userId, view);
            await interaction.update(await hatcheryDisplayPetWorkspace(userId, view.slot, page));
            return true;
        }
        if ((action === "inventory_all" || action === "inventory_favorites" || action === "inventory_recent")
            && interaction.isButton()) {
            const view = inventoryViews.get(userId) || { ...petPanel_1.DEFAULT_PET_INVENTORY_VIEW };
            view.collection = action === "inventory_favorites" ? "favorites"
                : action === "inventory_recent" ? "recent" : "all";
            view.page = 0;
            view.sort = action === "inventory_recent" ? "recent" : "name";
            inventoryViews.set(userId, view);
            await interaction.update(await workspace(userId));
            return true;
        }
        if ((action === "tab_card" || action === "tab_collection") && interaction.isButton()) {
            const view = inventoryViews.get(userId) || { ...petPanel_1.DEFAULT_PET_INVENTORY_VIEW };
            view.tab = action === "tab_collection" ? "collection" : "card";
            view.collection = "all";
            view.page = 0;
            inventoryViews.set(userId, view);
            await interaction.update(await workspace(userId));
            return true;
        }
        if (action === "hatchery_display_pet" && interaction.isStringSelectMenu()) {
            const view = hatcheryDisplayViews.get(userId);
            if (!view)
                throw new Error("Choose a hatchery compartment again.");
            store.setHatcheryShowcasePet(userId, view.slot, interaction.values[0]);
            hatcheryDisplayViews.delete(userId);
            await interaction.update(await workspace(userId));
            return true;
        }
        if (action === "hatchery_display_clear_slot" && interaction.isButton()) {
            const view = hatcheryDisplayViews.get(userId);
            if (!view)
                throw new Error("Choose a hatchery compartment again.");
            store.clearHatcheryShowcaseSlot(userId, view.slot);
            hatcheryDisplayViews.delete(userId);
            await interaction.update(await workspace(userId));
            return true;
        }
        if ((action === "inventory_first" || action === "inventory_prev" || action === "inventory_next"
            || action === "inventory_last" || action === "inventory_clear" || action === "inventory_ultra") && interaction.isButton()) {
            const view = inventoryViews.get(userId) || { ...petPanel_1.DEFAULT_PET_INVENTORY_VIEW };
            if (action === "inventory_ultra") {
                inventoryViews.set(userId, { ...petPanel_1.DEFAULT_PET_INVENTORY_VIEW, rarity: "ultra-rare", sort: "rarity" });
            }
            else if (action === "inventory_clear")
                inventoryViews.delete(userId);
            else {
                const destination = action === "inventory_first" ? "first"
                    : action === "inventory_last" ? "last"
                        : action === "inventory_prev" ? "previous" : "next";
                inventoryViews.set(userId, (0, petPanel_1.movePetInventoryPage)(store.list(userId), view, destination));
            }
            await interaction.update(await workspace(userId));
            return true;
        }
        if (action === "inventory_filter" && interaction.isButton()) {
            const view = inventoryViews.get(userId) || petPanel_1.DEFAULT_PET_INVENTORY_VIEW;
            await interaction.showModal(new discord_js_1.ModalBuilder().setCustomId(`${petPanel_1.PET_PANEL_PREFIX}inventory_filter_submit`)
                .setTitle("Search and sort pets").addComponents(new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.TextInputBuilder().setCustomId("query").setLabel("Pet or species name").setStyle(discord_js_1.TextInputStyle.Short)
                .setRequired(false).setMaxLength(100).setValue(view.query)), new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.TextInputBuilder().setCustomId("rarity").setLabel("Rarity (leave blank for all)").setStyle(discord_js_1.TextInputStyle.Short)
                .setRequired(false).setMaxLength(20).setValue(view.rarity)), new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.TextInputBuilder().setCustomId("sort").setLabel("Sort: name, rarity, level, power, genetics, recent").setStyle(discord_js_1.TextInputStyle.Short)
                .setRequired(false).setMaxLength(20).setValue(view.sort))));
            return true;
        }
        if (action === "inventory_filter_submit" && interaction.isModalSubmit()) {
            const query = interaction.fields.getTextInputValue("query").trim();
            const rarity = interaction.fields.getTextInputValue("rarity").trim().toLowerCase();
            const sort = interaction.fields.getTextInputValue("sort").trim().toLowerCase() || "name";
            if (rarity && !pets_1.PET_RARITIES.some(item => item === rarity))
                throw new Error("Enter a valid pet rarity or leave it blank.");
            if (!["name", "rarity", "level", "power", "genetics", "recent"].includes(sort))
                throw new Error("Sort must be name, rarity, level, power, genetics, or recent.");
            const current = inventoryViews.get(userId) || petPanel_1.DEFAULT_PET_INVENTORY_VIEW;
            inventoryViews.set(userId, { ...current, page: 0, query, rarity, sort });
            const payload = await workspace(userId);
            if (interaction.isFromMessage())
                await interaction.update(payload);
            else
                await interaction.reply({ ...payload, flags: discord_js_1.MessageFlags.Ephemeral });
            return true;
        }
        if (action === "select" && interaction.isStringSelectMenu()) {
            store.select(userId, interaction.values[0]);
            await interaction.update(await workspace(userId));
            return true;
        }
        if (action === "refresh" && petActionTrigger) {
            const pet = store.get(id);
            if (!pet || pet.userId !== userId)
                throw new Error("That pet is not in your sanctuary.");
            store.select(userId, pet.id);
            await interaction.update(await workspace(userId));
            return true;
        }
        if (action === "imprint" && petActionTrigger) {
            const pet = store.imprint(userId, id);
            (0, audit_1.appendAuditEvent)("pet_imprinted", { userId, petId: pet.id, progress: (0, pets_1.getPetImprintProgress)(pet) });
            await interaction.update(await workspace(userId));
            return true;
        }
        if (action === "eggs" && interaction.isButton()) {
            const eggs = store.eggs(userId);
            await interaction.update((0, petPanel_1.buildPetEggPicker)(eggs, store.incubator(userId)));
            return true;
        }
        if (action === "incubator_close" && interaction.isButton()) {
            eggSaleSelections.delete(userId);
            await interaction.update(await workspace(userId));
            return true;
        }
        if (action === "incubator_upgrade" && interaction.isButton()) {
            if (store.incubator(userId).tier === "augmented")
                throw new Error("Your incubator is already augmented.");
            await interaction.update((0, petPanel_1.buildPetIncubatorUpgradeConfirmation)((0, utils_1.getTokens)(userId), store.eggs(userId).length));
            return true;
        }
        if (action === "incubator_upgrade_cancel" && interaction.isButton()) {
            await interaction.update((0, petPanel_1.buildPetEggPicker)(store.eggs(userId), store.incubator(userId)));
            return true;
        }
        if (action === "incubator_upgrade_confirm" && interaction.isButton()) {
            const purchase = (0, pets_2.purchaseAugmentedIncubator)(userId);
            const survivors = purchase.hatched.filter(result => result.pet).length;
            const failed = purchase.hatched.length - survivors;
            await interaction.update({
                embeds: [resultEmbed("⚙️ Augmented Incubator unlocked", `You spent **${purchase.cost.toLocaleString("en-US")} FN Token$**. Auto-hatching is now enabled.\n`
                        + `Processed waiting eggs: **${purchase.hatched.length}** • Pets hatched: **${survivors}** • Failed eggs: **${failed}**\n`
                        + `Wallet remaining: **${purchase.wallet.toLocaleString("en-US")} FN Token$**.`)],
                components: [new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.ButtonBuilder().setCustomId(`${petPanel_1.PET_PANEL_PREFIX}incubator_close`)
                        .setLabel("Open Pet Sanctuary").setStyle(discord_js_1.ButtonStyle.Success))],
                files: [],
                attachments: []
            });
            return true;
        }
        if (action === "incubator_auto_toggle" && interaction.isButton()) {
            const incubator = store.incubator(userId);
            const enabled = !incubator.autoHatchEnabled;
            (0, pets_2.setPetIncubatorAutomation)(userId, enabled);
            await interaction.update(await workspace(userId));
            return true;
        }
        if (action === "egg_sale_select" && interaction.isStringSelectMenu()) {
            const quote = store.quoteEggSale(userId, interaction.values);
            eggSaleSelections.set(userId, [...quote.eggIds]);
            await interaction.update((0, petPanel_1.buildPetEggSaleConfirmation)(quote));
            return true;
        }
        if (action === "egg_sale_all" && interaction.isButton()) {
            const quote = store.quoteEggSale(userId, store.eggs(userId).map(egg => egg.id));
            eggSaleSelections.set(userId, [...quote.eggIds]);
            await interaction.update((0, petPanel_1.buildPetEggSaleConfirmation)(quote));
            return true;
        }
        if (action === "egg_sale_cancel" && interaction.isButton()) {
            eggSaleSelections.delete(userId);
            await interaction.update((0, petPanel_1.buildPetEggPicker)(store.eggs(userId), store.incubator(userId)));
            return true;
        }
        if (action === "egg_sale_confirm" && interaction.isButton()) {
            const selectedEggIds = eggSaleSelections.get(userId);
            eggSaleSelections.delete(userId);
            if (!selectedEggIds?.length)
                throw new Error("The egg sale selection expired. Choose the eggs again.");
            const sale = (0, pets_2.sellPetEggsForTokens)(userId, selectedEggIds);
            await interaction.update({
                embeds: [resultEmbed("💰 Eggs sold", `Sold **${sale.eggs.length}** egg${sale.eggs.length === 1 ? "" : "s"} for **${sale.value.toLocaleString("en-US")} FN Token$**.\nWallet: **${(0, utils_1.getTokens)(userId).toLocaleString("en-US")} FN Token$**.`)],
                components: [new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.ButtonBuilder().setCustomId(`${petPanel_1.PET_PANEL_PREFIX}incubator_close`)
                        .setLabel("Open Pet Sanctuary").setStyle(discord_js_1.ButtonStyle.Success))]
            });
            return true;
        }
        if (action === "hatch" && interaction.isStringSelectMenu()) {
            const result = store.hatch(userId, interaction.values[0]);
            const species = pets_1.PET_SPECIES_BY_ID.get(result.speciesId);
            (0, audit_1.appendAuditEvent)(result.survived
                ? "pet_hatched"
                : result.retained ? "pet_egg_retained" : "pet_egg_died", {
                userId, eggId: interaction.values[0], speciesId: result.speciesId,
                petId: result.pet?.id || null, retained: result.retained
            });
            if (!result.pet) {
                if (result.retained) {
                    await interaction.update({
                        embeds: [resultEmbed("🛡️ The egg was protected", `The ${species.name} egg did not hatch this time, but it remains safely in your incubator. You can retry it without losing the egg.`, false)],
                        components: [new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.ButtonBuilder().setCustomId(`${petPanel_1.PET_PANEL_PREFIX}eggs`)
                                .setLabel("Return to Incubator").setStyle(discord_js_1.ButtonStyle.Primary))]
                    });
                    return true;
                }
                await interaction.update({
                    embeds: [resultEmbed("🥀 The egg did not hatch", `The ${species.name} egg became inert. Its essence can no longer be recovered.`, false)],
                    components: []
                });
                return true;
            }
            if (result.pet.mutationRecords?.length) {
                const rendered = await (0, petCard_1.renderPetMutationReveal)(result.pet);
                await interaction.update({
                    ...(0, petPanel_1.buildPetMutationReveal)(result.pet, rendered.filename),
                    files: [new discord_js_1.AttachmentBuilder(rendered.buffer, { name: rendered.filename })],
                    attachments: []
                });
                return true;
            }
            const rendered = await (0, petCard_1.renderPetCard)(result.pet);
            await interaction.update({
                embeds: [resultEmbed("✨ A pet hatched!", `**${result.pet.name}** joined your sanctuary as a **${(0, pets_1.getPetSex)(result.pet)} ${species.rarity} ${species.element}** companion.${(0, pets_1.getPetLevel)(result.pet) > 1 ? `\nExceptional wild genetics: **Level ${(0, pets_1.getPetLevel)(result.pet)}**!` : ""}`)],
                components: [new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.ButtonBuilder().setCustomId(`${petPanel_1.PET_PANEL_PREFIX}refresh:${result.pet.id}`).setLabel("Open Pet Sanctuary").setStyle(discord_js_1.ButtonStyle.Success))],
                files: [new discord_js_1.AttachmentBuilder(rendered.buffer, { name: rendered.filename })],
                attachments: []
            });
            return true;
        }
        if ((action === "breed" || action === "breed_selected" || action === "breed_restart") && petActionTrigger) {
            if (initiatedFromActionMenu || action === "breed_selected") {
                const pet = action === "breed_selected" ? store.selected(userId) : store.get(id);
                if (!pet || pet.userId !== userId)
                    throw new Error("That pet is not in your sanctuary.");
                if (!(0, pets_1.canBreedPet)(pet))
                    throw new Error(`${pet.name} is not ready. ${breedingStatus(pet)}.`);
                breedingSelections.set(userId, pet.id);
                breedingPages.set(userId, 0);
                await interaction.update((0, petPanel_1.buildPetBreedingPicker)(store.list(userId).filter(item => item.id !== pet.id && (0, pets_1.getPetSex)(item) !== (0, pets_1.getPetSex)(pet)), pet));
                return true;
            }
            breedingSelections.delete(userId);
            breedingPages.set(userId, 0);
            await interaction.update((0, petPanel_1.buildPetBreedingPicker)(store.list(userId), null));
            return true;
        }
        if ((action === "breed_prev" || action === "breed_next") && interaction.isButton()) {
            const firstId = breedingSelections.get(userId);
            const first = firstId ? store.get(firstId) : null;
            if (firstId && (!first || first.userId !== userId))
                throw new Error("The first parent is no longer available.");
            const pets = store.list(userId).filter(pet => pet.id !== firstId && (!first || (0, pets_1.getPetSex)(pet) !== (0, pets_1.getPetSex)(first)));
            const lastPage = Math.max(0, Math.ceil(pets.length / 25) - 1);
            const page = Math.max(0, Math.min(lastPage, Math.min(breedingPages.get(userId) || 0, lastPage) + (action === "breed_prev" ? -1 : 1)));
            breedingPages.set(userId, page);
            await interaction.update((0, petPanel_1.buildPetBreedingPicker)(pets, first, page));
            return true;
        }
        if (action === "battle" && petActionTrigger) {
            const pet = store.selected(userId);
            if (!pet)
                throw new Error("Select a pet before issuing a challenge.");
            await interaction.showModal(battleChallengeModal(pet));
            return true;
        }
        if (action === "trade" && petActionTrigger) {
            const pet = store.get(id);
            if (!pet || pet.userId !== userId)
                throw new Error("That pet is not yours to trade.");
            await interaction.showModal(petTradeModal(pet));
            return true;
        }
        if (action === "trade_submit" && interaction.isModalSubmit()) {
            if (!interaction.guild)
                throw new Error("Pet trades are server-only.");
            const pet = store.get(id);
            if (!pet || pet.userId !== userId)
                throw new Error("That pet is not yours to trade.");
            const buyerId = interaction.fields.getTextInputValue("buyer_id").trim();
            const priceRaw = interaction.fields.getTextInputValue("price").trim();
            if (!/^\d{17,21}$/.test(buyerId))
                throw new Error("Enter a valid buyer Discord user ID.");
            if (!/^\d+$/.test(priceRaw))
                throw new Error("Enter a whole-token asking price, or 0 for a gift.");
            const buyer = await interaction.guild.members.fetch(buyerId).catch(() => null);
            if (!buyer)
                throw new Error("That buyer is not currently in this server.");
            const offer = store.offerTrade(interaction.guild.id, userId, buyerId, pet.id, Number(priceRaw), interaction.fields.getTextInputValue("notes"));
            await buyer.send({
                embeds: [new discord_js_1.EmbedBuilder().setColor(0xf59e0b).setTitle("🤝 Pet Trade Offer")
                        .setDescription([
                        `<@${userId}> is offering **${pet.name}**.`,
                        `Asking price: **${offer.price.toLocaleString()} FN Token$**`,
                        `Current valuation: **${(0, pets_1.getPetValuation)(pet).toLocaleString()} FN Token$**`,
                        offer.notes ? `Note: ${offer.notes}` : ""
                    ].filter(Boolean).join("\n"))],
                components: [new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.ButtonBuilder().setCustomId(`${petPanel_1.PET_PANEL_PREFIX}trade_accept:${offer.id}`)
                        .setLabel(`Accept ${offer.price ? `${offer.price.toLocaleString()} Token$` : "Gift"}`).setStyle(discord_js_1.ButtonStyle.Success), new discord_js_1.ButtonBuilder().setCustomId(`${petPanel_1.PET_PANEL_PREFIX}trade_decline:${offer.id}`).setLabel("Decline").setStyle(discord_js_1.ButtonStyle.Danger))],
                allowedMentions: { parse: [] }
            }).catch(() => {
                store.declineTrade(offer.id, userId);
                throw new Error("The buyer has DMs closed. The trade was cancelled.");
            });
            (0, audit_1.appendAuditEvent)("pet_trade_offered", {
                tradeId: offer.id, sellerId: userId, buyerId, petId: pet.id, price: offer.price
            });
            await interaction.reply({
                content: `Pet trade sent to <@${buyerId}>. It expires in 30 minutes.`,
                flags: discord_js_1.MessageFlags.Ephemeral, allowedMentions: { parse: [] }
            });
            return true;
        }
        if ((action === "trade_accept" || action === "trade_decline") && interaction.isButton()) {
            const trade = action === "trade_accept" ? (0, pets_2.acceptPetTrade)(id, userId) : store.declineTrade(id, userId);
            if (action === "trade_accept") {
                const pet = store.get(trade.petId);
                await interaction.update({
                    embeds: [resultEmbed("Trade completed", `**${pet.name}** moved to your sanctuary for **${trade.price.toLocaleString()} FN Token$**.`)],
                    components: []
                });
                const seller = await interaction.client.users.fetch(trade.sellerId).catch(() => null);
                if (seller)
                    await seller.send({
                        content: `<@${trade.buyerId}> accepted your pet trade. You received **${trade.price.toLocaleString()} FN Token$**.`,
                        allowedMentions: { parse: [] }
                    }).catch(() => undefined);
            }
            else {
                await interaction.update({ content: "Pet trade declined.", embeds: [], components: [] });
            }
            return true;
        }
        if (action === "battle_submit" && interaction.isModalSubmit()) {
            if (!interaction.guild)
                throw new Error("Pet battles are available only inside a server.");
            const challenger = store.get(id);
            const targetId = interaction.fields.getTextInputValue("target_id").trim();
            if (!challenger || challenger.userId !== userId)
                throw new Error("That challenger pet is unavailable.");
            if (!/^\d{17,21}$/.test(targetId))
                throw new Error("Enter a valid Discord user ID.");
            const member = await interaction.guild.members.fetch(targetId).catch(() => null);
            if (!member)
                throw new Error("That opponent is not currently in this server.");
            const battle = store.challenge(interaction.guild.id, userId, challenger.id, targetId);
            const opponent = store.get(battle.defenderPetId);
            await member.send({
                embeds: [new discord_js_1.EmbedBuilder()
                        .setColor(0xef4444)
                        .setTitle("⚔️ Pet Battle Challenge")
                        .setDescription(`<@${userId}> challenges **${opponent?.name || "your selected pet"}** with **${challenger.name}**.\nAccept within 15 minutes.`)],
                components: [new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.ButtonBuilder().setCustomId(`${petPanel_1.PET_PANEL_PREFIX}battle_accept:${battle.id}`).setLabel("Accept Battle").setStyle(discord_js_1.ButtonStyle.Success), new discord_js_1.ButtonBuilder().setCustomId(`${petPanel_1.PET_PANEL_PREFIX}battle_decline:${battle.id}`).setLabel("Decline").setStyle(discord_js_1.ButtonStyle.Danger))],
                allowedMentions: { parse: [] }
            }).catch(async () => {
                store.declineBattle(battle.id, targetId);
                throw new Error("The opponent has DMs closed, so the challenge could not be delivered.");
            });
            (0, audit_1.appendAuditEvent)("pet_battle_challenged", {
                battleId: battle.id, guildId: battle.guildId, challengerId: userId,
                defenderId: targetId, challengerPetId: challenger.id, defenderPetId: battle.defenderPetId
            });
            await interaction.reply({ content: `Battle challenge sent to <@${targetId}>. It expires in 15 minutes.`, flags: discord_js_1.MessageFlags.Ephemeral, allowedMentions: { parse: [] } });
            return true;
        }
        if ((action === "battle_accept" || action === "battle_decline") && interaction.isButton()) {
            const battle = action === "battle_accept"
                ? store.acceptBattle(id, userId)
                : store.declineBattle(id, userId);
            (0, audit_1.appendAuditEvent)(action === "battle_accept" ? "pet_battle_completed" : "pet_battle_declined", {
                battleId: battle.id, challengerId: battle.challengerId, defenderId: battle.defenderId,
                winnerUserId: battle.winnerUserId, winnerPetId: battle.winnerPetId
            });
            if (action === "battle_decline") {
                const challenger = await interaction.client.users.fetch(battle.challengerId).catch(() => null);
                if (challenger) {
                    await challenger.send({
                        content: `<@${userId}> declined your pet battle challenge.`,
                        allowedMentions: { parse: [] }
                    }).catch(() => undefined);
                }
                await interaction.update({ content: "Challenge declined.", embeds: [], components: [] });
                return true;
            }
            const defenderPet = store.get(battle.defenderPetId);
            const challengerPet = store.get(battle.challengerPetId);
            const winnerPet = battle.winnerPetId === defenderPet.id ? defenderPet : challengerPet;
            const loserPet = winnerPet === defenderPet ? challengerPet : defenderPet;
            const defenderWon = winnerPet === defenderPet;
            const loserUserId = battle.winnerUserId === battle.challengerId ? battle.defenderId : battle.challengerId;
            const [defenderResult, challengerResult] = await Promise.all([
                (0, petCard_1.renderPetBattleResult)(battle.id, defenderPet, winnerPet, loserPet, defenderWon),
                (0, petCard_1.renderPetBattleResult)(battle.id, challengerPet, winnerPet, loserPet, !defenderWon)
            ]);
            await interaction.update({
                embeds: [(0, petPanel_1.buildPetBattleResultEmbed)(defenderPet, winnerPet, loserPet, defenderWon, battle.winnerUserId, loserUserId, battle.log, defenderResult.filename)],
                components: [],
                files: [new discord_js_1.AttachmentBuilder(defenderResult.buffer, { name: defenderResult.filename })],
                attachments: []
            });
            const challenger = await interaction.client.users.fetch(battle.challengerId).catch(() => null);
            if (challenger) {
                await challenger.send({
                    embeds: [(0, petPanel_1.buildPetBattleResultEmbed)(challengerPet, winnerPet, loserPet, !defenderWon, battle.winnerUserId, loserUserId, battle.log, challengerResult.filename)],
                    files: [new discord_js_1.AttachmentBuilder(challengerResult.buffer, { name: challengerResult.filename })],
                    allowedMentions: { parse: [] }
                }).catch(error => {
                    console.warn("[pets] Battle result GIF could not be delivered to the challenger:", error);
                    return null;
                });
            }
            else {
                console.warn(`[pets] Challenger ${battle.challengerId} could not be fetched for battle ${battle.id}.`);
            }
            return true;
        }
        if (action === "history" && petActionTrigger) {
            const pet = id ? store.get(id) : store.selected(userId);
            if (pet && pet.userId !== userId)
                throw new Error("That pet is not in your sanctuary.");
            const history = store.listBattles(userId).slice(0, 12);
            const petHistory = pet ? store.listBattlesForPet(pet.id).slice(0, 12) : [];
            const record = pet ? (0, pets_1.getPetBattleRecord)(pet) : null;
            const trades = store.listPetTrades(userId).slice(0, 12);
            const recovery = store.petAssetArchive(userId, 6);
            const payload = {
                embeds: [new discord_js_1.EmbedBuilder().setColor(0x3b82f6).setTitle("⚔️ Pet Battle History")
                        .setDescription(pet && record
                        ? `**${pet.name} record:** ${record.wins}W-${record.losses}L (${record.battles} battles, ${Math.round(record.winRate * 100)}% win rate)`
                        : "Select a pet to view its personal battle record.")
                        .addFields({
                        name: pet ? `${pet.name.slice(0, 200)} • Battles` : "Pet Battles",
                        value: petHistory.length ? petHistory.map(battle => `${battle.status === "completed" ? (battle.winnerPetId === pet?.id ? "🏆 Victory" : "💔 Defeat") : battle.status.toUpperCase()} — <t:${Math.floor(battle.createdAt / 1000)}:R> — <@${battle.challengerId === userId ? battle.defenderId : battle.challengerId}>`).join("\n").slice(0, 1024) : "No battles recorded for this pet.",
                        inline: false
                    }, {
                        name: "Owner Battle History",
                        value: history.length ? history.map(battle => `${battle.status === "completed" ? (battle.winnerUserId === userId ? "🏆 Victory" : "💔 Defeat") : battle.status.toUpperCase()} — <t:${Math.floor(battle.createdAt / 1000)}:R> — <@${battle.challengerId === userId ? battle.defenderId : battle.challengerId}>`).join("\n").slice(0, 1024) : "No owner battles yet.",
                        inline: false
                    }, {
                        name: "Pet Trade History",
                        value: trades.length ? trades.map(trade => `${trade.status.toUpperCase()} — ${trade.price.toLocaleString()} FN Token$ — <@${trade.sellerId === userId ? trade.buyerId : trade.sellerId}> — <t:${Math.floor(trade.createdAt / 1000)}:R>`).join("\n").slice(0, 1024) : "No pet trades yet.",
                        inline: false
                    }, {
                        name: "Protected Recovery Archive",
                        value: recovery.length ? recovery.map(entry => {
                            const species = pets_1.PET_SPECIES_BY_ID.get(entry.data.speciesId);
                            return `${entry.action.toUpperCase()} — ${species?.name || entry.data.speciesId} — <t:${Math.floor(entry.createdAt / 1000)}:R>`;
                        }).join("\n").slice(0, 1024) : "No protected lifecycle records yet.",
                        inline: false
                    })],
                components: [(0, petPanel_1.buildPetGalleryTabs)("history")],
                allowedMentions: { parse: [] }
            };
            await interaction.update(payload);
            return true;
        }
        if (action === "breed_first" && interaction.isStringSelectMenu()) {
            const pet = store.get(interaction.values[0]);
            if (!pet || pet.userId !== userId)
                throw new Error("Choose one of your pets.");
            if (!(0, pets_1.canBreedPet)(pet))
                throw new Error(`${pet.name} is not ready. ${breedingStatus(pet)}.`);
            breedingSelections.set(userId, pet.id);
            breedingPages.set(userId, 0);
            await interaction.update((0, petPanel_1.buildPetBreedingPicker)(store.list(userId).filter(item => item.id !== pet.id && (0, pets_1.getPetSex)(item) !== (0, pets_1.getPetSex)(pet)), pet));
            return true;
        }
        if (action === "breed_second" && interaction.isStringSelectMenu()) {
            const firstId = breedingSelections.get(userId);
            if (!firstId)
                throw new Error("Select the first parent again.");
            const first = store.get(firstId);
            const second = store.get(interaction.values[0]);
            if (!first || first.userId !== userId || !second || second.userId !== userId || first.id === second.id)
                throw new Error("Choose two of your own pets.");
            if (!(0, pets_1.canBreedPet)(first) || !(0, pets_1.canBreedPet)(second))
                throw new Error(`Parents must be mature and rested. ${first.name}: ${breedingStatus(first)}; ${second.name}: ${breedingStatus(second)}.`);
            if ((0, pets_1.getPetSex)(first) === (0, pets_1.getPetSex)(second))
                throw new Error("Breeding requires one female and one male pet.");
            const statLine = (pet) => Object.entries(pet.stats).map(([name, value]) => `${name}: ${value}`).join(" • ");
            const geneLine = (pet) => (0, pets_1.getPetPhysicalAttributeDefinitions)(pet).map(attribute => attribute.name).join(", ") || "None";
            const forecast = (0, pets_1.forecastPetBreeding)(first, second);
            const percent = (value) => `${(value * 100).toFixed(value >= 0.1 ? 1 : 2)}%`;
            await interaction.update({
                embeds: [new discord_js_1.EmbedBuilder().setColor(0xec4899).setTitle("Breeding Preview")
                        .setDescription(`**${first.name}** (${(0, pets_1.getPetSex)(first)}) × **${second.name}** (${(0, pets_1.getPetSex)(second)})\nEach genetic stat and physical attribute has its own inheritance chance. Mutations can affect stats, colors and anatomy; imprinting and training are not inherited.`)
                        .addFields({ name: first.name.slice(0, 256), value: statLine(first).slice(0, 1024) }, { name: second.name.slice(0, 256), value: statLine(second).slice(0, 1024) }, { name: "Parent Physical Genes", value: `${first.name}: ${geneLine(first)}\n${second.name}: ${geneLine(second)}`.slice(0, 1024) }, {
                        name: "Offspring Forecast",
                        value: [
                            `Generation: **${forecast.generation}**`,
                            `Species: ${forecast.species.map(item => `${item.name} ${percent(item.chance)}`).join(" • ")}`,
                            `Element: ${forecast.elements.map(item => `${item.element} ${percent(item.chance)}`).join(" • ")}`,
                            `Mutation: **${percent(forecast.mutation.anyChance)}** • Twin: **${percent(forecast.mutation.twinChance)}**`,
                            `Expected value: **${forecast.valuation.low.toLocaleString()}–${forecast.valuation.high.toLocaleString()} FN Token$** (mid ${forecast.valuation.expected.toLocaleString()})`
                        ].join("\n"),
                        inline: false
                    }, {
                        name: "Expected Stats",
                        value: forecast.stats.map(item => `${item.stat.toUpperCase()}: **${item.expected}** (${item.low}-${item.high}; mutation ceiling ${item.mutationCeiling})`).join("\n"),
                        inline: false
                    }, {
                        name: "Ability & Gene Odds",
                        value: [
                            ...forecast.abilities.slice(0, 4).map(item => `${item.name}: ${percent(item.chance)}`),
                            "",
                            ...forecast.physicalGenes.slice(0, 8).map(item => `${item.name}: ${percent(item.chance)}`)
                        ].join("\n").slice(0, 1024),
                        inline: false
                    })],
                components: [new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.ButtonBuilder().setCustomId(`${petPanel_1.PET_PANEL_PREFIX}breed_confirm:${first.id}:${second.id}`).setLabel("Confirm Breeding").setStyle(discord_js_1.ButtonStyle.Success), new discord_js_1.ButtonBuilder().setCustomId(`${petPanel_1.PET_PANEL_PREFIX}breed`).setLabel("Choose Again").setStyle(discord_js_1.ButtonStyle.Secondary))]
            });
            return true;
        }
        if (action === "breed_confirm" && interaction.isButton()) {
            const firstId = breedingSelections.get(userId);
            if (!firstId || firstId !== id || !secondId)
                throw new Error("This breeding preview is stale. Choose the parents again.");
            const egg = store.breed(userId, firstId, secondId);
            breedingSelections.delete(userId);
            breedingPages.delete(userId);
            (0, audit_1.appendAuditEvent)("pet_bred", { userId, firstPetId: firstId, secondPetId: secondId, eggId: egg.id });
            await interaction.update({
                embeds: [resultEmbed("💞 Breeding complete", `A new **${pets_1.PET_SPECIES_BY_ID.get(egg.speciesId).rarity}** egg was added to your incubator.`)],
                components: []
            });
            return true;
        }
        if (action === "sell" && petActionTrigger) {
            const pet = store.get(id);
            if (!pet || pet.userId !== userId)
                throw new Error("That pet is not in your sanctuary.");
            store.select(userId, pet.id);
            const rendered = await (0, petCard_1.renderPetCard)(pet);
            await interaction.update({
                ...(0, petPanel_1.buildPetSalePreview)(pet, rendered.filename),
                files: [new discord_js_1.AttachmentBuilder(rendered.buffer, { name: rendered.filename })],
                attachments: []
            });
            return true;
        }
        if (action === "sell_cancel" && interaction.isButton()) {
            const pet = store.get(id);
            if (!pet || pet.userId !== userId)
                throw new Error("That pet is no longer in your sanctuary.");
            store.select(userId, pet.id);
            await interaction.update(await workspace(userId));
            return true;
        }
        if (action === "sell_confirm" && interaction.isButton()) {
            const sale = (0, pets_2.sellPetForTokens)(userId, id);
            await interaction.update({
                embeds: [resultEmbed("Pet sold", `You received **${sale.value.toLocaleString()} FN Token$**.`)],
                components: []
            });
            return true;
        }
        if (action === "rename" && petActionTrigger) {
            const pet = store.get(id);
            if (!pet || pet.userId !== userId)
                throw new Error("That pet is not in your sanctuary.");
            await interaction.showModal(new discord_js_1.ModalBuilder().setCustomId(`${petPanel_1.PET_PANEL_PREFIX}rename_submit:${pet.id}`)
                .setTitle(`Rename ${pet.name}`.slice(0, 45))
                .addComponents(new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.TextInputBuilder().setCustomId("name").setLabel("Pet name")
                .setStyle(discord_js_1.TextInputStyle.Short).setRequired(true).setMinLength(2).setMaxLength(24).setValue(pet.name))));
            return true;
        }
        if (action === "rename_submit" && interaction.isModalSubmit()) {
            const pet = store.rename(userId, id, interaction.fields.getTextInputValue("name"));
            (0, audit_1.appendAuditEvent)("pet_renamed", { userId, petId: pet.id, name: pet.name });
            await interaction.reply({ ...await workspace(userId), flags: discord_js_1.MessageFlags.Ephemeral });
            return true;
        }
    }
    catch (error) {
        const content = `⚠️ ${error instanceof Error ? error.message : "The pet action failed."}`;
        if (interaction.replied || interaction.deferred)
            await interaction.followUp({ content, flags: discord_js_1.MessageFlags.Ephemeral });
        else
            await interaction.reply({ content, flags: discord_js_1.MessageFlags.Ephemeral });
        return true;
    }
    return false;
}
