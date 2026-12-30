import {
    ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, StringSelectMenuBuilder
} from "discord.js";
import {
    PET_AUGMENTED_INCUBATOR_COST, PET_BREED_AGE_MS, PET_HATCHERY_DESIGNS, PET_HATCHERY_PALETTE,
    PET_HATCHERY_SLOT_COUNT, PET_CARD_EFFECTS, PET_CARD_STYLES, PET_RARITIES, PET_SPECIES_BY_ID, PET_STAGE_MS,
    canBreedPet, defaultPetHatcherySettings, getPetAbility,
    comparePets, getPetBattleRecord, getPetBattleStats, getPetCardStyle, getPetEggSaleValue, getPetImprintProgress,
    getPetLevel, getPetMutationProfile, getPetTrainingSummary,
    getPetPhysicalAttributeDefinitions, getPetRarityAccent, getPetSex, getPetStage, getPetValuation,
    type OwnedPet, type PetBattleStats, type PetCardStyleId, type PetEgg, type PetEggSaleQuote, type PetCollectionProgress,
    type PetAssetArchiveEntry, type PetHatcherySettings, type PetIncubatorState
} from "../game/pets";
import { getB3arBrandMark, getBrandLogoAttachmentUrl } from "../bot/ui/brand";

export const PET_PANEL_PREFIX = "pet:";
export type PetCollectionMode = "all" | "favorites" | "recent";
export type PetInventoryView = {
    page: number;
    query: string;
    rarity: string;
    sort: string;
    collection?: PetCollectionMode;
    tab?: "card" | "collection";
};
export const DEFAULT_PET_INVENTORY_VIEW: PetInventoryView = {
    page: 0, query: "", rarity: "", sort: "name", collection: "all", tab: "card"
};
export const PET_INVENTORY_PAGE_SIZE = 12;
export const DEFAULT_PET_INCUBATOR: PetIncubatorState = {
    tier: "standard", purchasedAt: null, autoHatchEnabled: false
};

export function filterPetInventory(pets: OwnedPet[], view: PetInventoryView): OwnedPet[] {
    const query = view.query.toLowerCase();
    const originalOrder = new Map(pets.map((pet, index) => [pet.id, index]));
    return pets.filter(pet => {
        const species = PET_SPECIES_BY_ID.get(pet.speciesId);
        return Boolean(species && (!view.rarity || species.rarity === view.rarity)
            && (!query || `${pet.name} ${species.name}`.toLowerCase().includes(query)));
    }).sort((a, b) => {
        if (view.sort === "level") return getPetLevel(b) - getPetLevel(a) || a.name.localeCompare(b.name);
        if (view.sort === "power") return getPetBattleStats(b).power - getPetBattleStats(a).power || a.name.localeCompare(b.name);
        if (view.sort === "genetics") return b.mutationCount - a.mutationCount || b.generation - a.generation || a.name.localeCompare(b.name);
        if (view.sort === "recent") return (originalOrder.get(a.id) || 0) - (originalOrder.get(b.id) || 0);
        if (view.sort === "rarity") return PET_RARITIES.indexOf(PET_SPECIES_BY_ID.get(b.speciesId)!.rarity)
            - PET_RARITIES.indexOf(PET_SPECIES_BY_ID.get(a.speciesId)!.rarity) || a.name.localeCompare(b.name);
        return a.name.localeCompare(b.name);
    });
}

export function movePetInventoryPage(
    pets: OwnedPet[],
    view: PetInventoryView,
    destination: "first" | "previous" | "next" | "last"
): PetInventoryView {
    const lastPage = Math.max(0, Math.ceil(filterPetInventory(pets, view).length / PET_INVENTORY_PAGE_SIZE) - 1);
    const requestedPage = Number.isFinite(view.page) ? Math.floor(view.page) : 0;
    const currentPage = Math.max(0, Math.min(lastPage, requestedPage));
    const page = destination === "first" ? 0
        : destination === "last" ? lastPage
            : destination === "previous" ? Math.max(0, currentPage - 1)
                : Math.min(lastPage, currentPage + 1);
    return { ...view, page };
}

export function buildPetGalleryTabs(active: "card" | "collection" | "trophy" | "breeding" | "history") {
    return new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}tab_card`).setLabel("Pet Card")
            .setStyle(active === "card" ? ButtonStyle.Primary : ButtonStyle.Secondary).setDisabled(active === "card"),
        new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}tab_collection`).setLabel("Collection")
            .setStyle(active === "collection" ? ButtonStyle.Primary : ButtonStyle.Secondary).setDisabled(active === "collection"),
        new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}hatchery_trophy`).setLabel("Trophy Room")
            .setEmoji("🏆").setStyle(active === "trophy" ? ButtonStyle.Primary : ButtonStyle.Success),
        new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}breed`).setLabel("Breeding Lab")
            .setEmoji("🧬").setStyle(active === "breeding" ? ButtonStyle.Primary : ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}history`).setLabel("History")
            .setEmoji("📜").setStyle(active === "history" ? ButtonStyle.Primary : ButtonStyle.Secondary)
    );
}

export function buildPetBreedingPicker(pets: OwnedPet[], first: OwnedPet | null, requestedPage = 0) {
    const pageCount = Math.max(1, Math.ceil(pets.length / 25));
    const page = Math.max(0, Math.min(requestedPage, pageCount - 1));
    const breedingStatus = (pet: OwnedPet, now = Date.now()) => {
        if (canBreedPet(pet, now)) return "Ready";
        const readyAt = Math.max(pet.hatchedAt + PET_BREED_AGE_MS, pet.bredAt + 2 * PET_STAGE_MS);
        return `Ready <t:${Math.floor(readyAt / 1000)}:R>`;
    };
    return {
        embeds: [new EmbedBuilder().setColor(0xdc2626)
            .setTitle(first ? "Choose the second parent" : "Choose the first parent")
            .setDescription(first
                ? `First parent: **${first.name}** (${getPetSex(first)}). ${pets.length ? "Choose an opposite-sex, mature, rested pet." : "No opposite-sex partners are available."}\nPage ${page + 1}/${pageCount}`
                : `Breeding requires one female and one male, both at least 3 days old and rested for 2 days. Offspring inherit genetic stats, not training, imprinting or levels.\nPage ${page + 1}/${pageCount}`)],
        components: [
            buildPetGalleryTabs("breeding"),
            ...(pets.length ? [new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
                new StringSelectMenuBuilder()
                    .setCustomId(`${PET_PANEL_PREFIX}${first ? "breed_second" : "breed_first"}`)
                    .setPlaceholder(first ? "Select second parent" : "Select first parent")
                    .addOptions(pets.slice(page * 25, (page + 1) * 25).map(pet => {
                        const species = PET_SPECIES_BY_ID.get(pet.speciesId)!;
                        return {
                            label: `${pet.name} • Lv ${getPetLevel(pet)}`.slice(0, 100),
                            description: `${species.name} • ${getPetSex(pet)} • ${breedingStatus(pet) === "Ready" ? "Ready" : "Not ready"} • ${species.rarity}`.slice(0, 100),
                            value: pet.id,
                            ...(first?.id === pet.id ? { default: true } : {})
                        };
                    }))
            )] : []),
            new ActionRowBuilder<ButtonBuilder>().addComponents(
                new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}breed_prev`)
                    .setLabel("Previous").setStyle(ButtonStyle.Secondary).setDisabled(page === 0),
                new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}breed_next`)
                    .setLabel("Next").setStyle(ButtonStyle.Secondary).setDisabled(page + 1 >= pageCount),
                new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}breed_restart`)
                    .setLabel("Choose Again").setStyle(ButtonStyle.Secondary)
            )
        ],
        allowedMentions: { parse: [] as const }
    };
}

export function formatPetFamilyTree(pet: OwnedPet): string {
    const parents = [pet.lineage.parentOneId, pet.lineage.parentTwoId].filter((id): id is string => Boolean(id));
    if (!parents.length) return "Wild-born; no recorded parents.";
    const ancestors = new Map((pet.lineage.ancestors || []).map(ancestor => [ancestor.id, ancestor]));
    const visited = new Set<string>();
    let current = parents;
    const lines: string[] = [];
    for (let generation = 1; current.length && generation <= 3; generation++) {
        const next: string[] = [];
        const names: string[] = [];
        for (const id of current) {
            if (visited.has(id)) continue;
            visited.add(id);
            const ancestor = ancestors.get(id);
            names.push(ancestor ? `${ancestor.name} (${PET_SPECIES_BY_ID.get(ancestor.speciesId)?.name || ancestor.speciesId})` : `Unknown ancestor ${id}`);
            if (ancestor) next.push(...ancestor.parentIds);
        }
        if (names.length) lines.push(`${generation === 1 ? "Parents" : generation === 2 ? "Grandparents" : "Great-grandparents"}: ${names.join(", ")}`);
        current = next;
    }
    return lines.join("\n").slice(0, 1024);
}

export function buildPetBattleResultEmbed(
    recipientPet: OwnedPet,
    winnerPet: OwnedPet,
    loserPet: OwnedPet,
    won: boolean,
    winnerUserId: string,
    loserUserId: string,
    log: string[],
    filename: string
): EmbedBuilder {
    const description = [
        `**🏆 WINNER: ${winnerPet.name}** (<@${winnerUserId}>)`,
        `**Runner-up:** ${loserPet.name} (<@${loserUserId}>)`,
        `Your pet: **${recipientPet.name}** — ${won ? "VICTORY" : "DEFEAT"}`,
        "",
        `**Final result:** ${winnerPet.name} defeated ${loserPet.name}.`,
        "Combat used inherited stats, level, physical genes, elemental ability and bloodline depth—not raw owner chat or voice activity.",
        "",
        log.slice(-6).join("\n")
    ].join("\n").slice(0, 4096);
    return new EmbedBuilder()
        .setColor(won ? 0x22c55e : 0xef4444)
        .setTitle(won ? `🏆 Victory — ${winnerPet.name} wins` : `🩹 Defeat — ${winnerPet.name} wins`)
        .setDescription(description)
        .setImage(`attachment://${filename}`)
        .setFooter({ text: `${winnerPet.name}: +500 pet XP • ${loserPet.name}: +150 pet XP • Battle records saved` })
        .setTimestamp();
}

export function buildPetWorkspace(
    _userId: string,
    pets: OwnedPet[],
    eggs: PetEgg[],
    selected: OwnedPet | null,
    view: PetInventoryView = DEFAULT_PET_INVENTORY_VIEW,
    incubator: PetIncubatorState = DEFAULT_PET_INCUBATOR,
    _hatchery: PetHatcherySettings = defaultPetHatcherySettings(),
    collectionProgress: PetCollectionProgress[] = [],
    imageFilename?: string
) {
    const filtered = filterPetInventory(pets, view);
    const pageCount = Math.max(1, Math.ceil(filtered.length / PET_INVENTORY_PAGE_SIZE));
    const requestedPage = Number.isFinite(view.page) ? Math.floor(view.page) : 0;
    const page = Math.max(0, Math.min(requestedPage, pageCount - 1));
    const pagePets = filtered.slice(page * PET_INVENTORY_PAGE_SIZE, (page + 1) * PET_INVENTORY_PAGE_SIZE);
    const firstVisible = filtered.length ? page * PET_INVENTORY_PAGE_SIZE + 1 : 0;
    const lastVisible = Math.min(filtered.length, (page + 1) * PET_INVENTORY_PAGE_SIZE);
    const selectedSpecies = selected ? PET_SPECIES_BY_ID.get(selected.speciesId) : null;
    const selectedStats = selected ? getPetBattleStats(selected) : null;
    const selectedRecord = selected ? getPetBattleRecord(selected) : null;
    const selectedTraining = selected ? getPetTrainingSummary(selected) : null;
    const selectedPhysical = selected ? getPetPhysicalAttributeDefinitions(selected) : [];
    const selectedMutation = selected ? getPetMutationProfile(selected) : null;
    const selectedCardStyle = selected ? getPetCardStyle(selected) : null;
    const ultraRarePets = pets.filter(pet => PET_SPECIES_BY_ID.get(pet.speciesId)?.rarity === "ultra-rare");
    const collectionMode = view.collection || "all";
    const activeTab = view.tab || "card";
    const embed = new EmbedBuilder()
        .setColor(selectedSpecies ? Number.parseInt(getPetRarityAccent(selectedSpecies.rarity).slice(1), 16) : 0x8b5cf6)
        .setTitle(activeTab === "collection"
            ? `${getB3arBrandMark()} 🗂️ Pet Collection`
            : collectionMode === "all"
            ? selected ? `${getB3arBrandMark()} 🐾 ${selected.name}` : `${getB3arBrandMark()} 🐾 FNT Pet Sanctuary`
            : `${collectionMode === "favorites" ? "⭐ Favorite Pets" : "🕘 Recently Selected Pets"} • ${selected?.name || "No selection"}`)
        .setDescription(selected && selectedSpecies
            ? `${selectedSpecies.name} • **${selectedSpecies.rarity.toUpperCase()}** • ${selectedSpecies.element}\n${selectedSpecies.description}\n\nYour pets gain XP and stats from messages and eligible voice time at every age. Breeding passes genetics, not training.`
            : "Hatch wild eggs, raise fantasy companions, breed descendants, and build a valuable battle-card collection.")
        .addFields(
            {
                name: "Sanctuary",
                value: `Pets in view: **${pets.length.toLocaleString()}**\nUnhatched eggs: **${eggs.length}**\nIncubator: **${incubator.tier === "augmented" ? `Augmented • Auto-hatch ${incubator.autoHatchEnabled ? "ON" : "PAUSED"}` : "Standard"}**\nView: **${collectionMode}** • Showing **${firstVisible}-${lastVisible} of ${filtered.length}** • Page **${page + 1}/${pageCount}**`,
                inline: true
            },
            { name: "Selected Card", value: selected && selectedRecord
                ? `${getPetStage(selected).toUpperCase()} • ${getPetSex(selected)} • Level ${getPetLevel(selected)}\nPower ${selectedStats!.power} • Record ${selectedRecord.wins}W-${selectedRecord.losses}L\nTraining streak **${selectedTraining!.streak}d** • Win rate **${selectedTraining!.battleWinRate}%**\nCard: **${selectedCardStyle!.name}**`
                : "No pet selected", inline: true },
            {
                name: `Active Pet Roster • Page ${page + 1}/${pageCount}`,
                value: pagePets.length
                    ? pagePets.map(pet => {
                        const species = PET_SPECIES_BY_ID.get(pet.speciesId)!;
                        return `${pet.id === selected?.id ? "▶️" : "▫️"} **${pet.name}** — Lv ${getPetLevel(pet)} • ${species.rarity}`;
                    }).join("\n").slice(0, 1024)
                    : "No pets match the current search or rarity filter.",
                inline: false
            },
            { name: "Combat Stats", value: selectedStats
                ? `⚔️ Attack **${selectedStats.attack}** • ⚡ Stamina **${selectedStats.stamina}**\n🏃 Speed **${selectedStats.speed}** • ❤️ Health **${selectedStats.health}**\n🛡️ Armor **${selectedStats.armor}**`
                    + `\n🧬 Bloodline power **+${Math.round((selectedStats.bloodlineMultiplier - 1) * 100)}%** • Generation **${selected!.generation}**`
                : "Select a pet", inline: false },
            { name: "Physical Gene Pool", value: selectedPhysical.length
                ? selectedPhysical.map(attribute => `**${attribute.name}** — ${attribute.description}`).join("\n").slice(0, 1024)
                : "No physical genes recorded yet.", inline: false },
            { name: "Battle Record", value: selectedRecord
                ? `**${selectedRecord.wins} wins • ${selectedRecord.losses} losses** across ${selectedRecord.battles} battles\nWin rate: **${Math.round(selectedRecord.winRate * 100)}%**${selectedStats!.physicalBonus.armor > 0 ? `\nNatural plating bonus: **+${selectedStats!.physicalBonus.armor} armor**` : ""}`
                : "Select a pet", inline: false },
            { name: "Special Ability", value: selected
                ? `**${getPetAbility(selected.abilityId).name}** — ${getPetAbility(selected.abilityId).description}\nTraits: ${selected.traits.join(", ") || "None"}`
                : "No ability", inline: false },
            { name: "Market", value: selected
                ? `Estimated value: **${getPetValuation(selected).toLocaleString()} FN Token$**\n${selected.mutationCount ? `Mutations: **${selected.mutationCount}** (${selected.mutationLabel || "Stacked lineage"})` : "No mutations yet"}`
                : "Hatch or raise a pet to view its valuation.", inline: false },
            {
                name: "Mutation Stack",
                value: selected && selectedMutation
                    ? `Maternal **${selectedMutation.maternal}** • Paternal **${selectedMutation.paternal}** • Total **${selectedMutation.total}**\n${(Object.entries(selectedMutation.byStat)
                        .filter(([, count]) => count > 0)
                        .map(([stat, count]) => `${stat.toUpperCase()} ×${count}`)
                        .join(" • ") || "No stat-specific records on legacy pets")}\n${selectedMutation.records.length
                            ? selectedMutation.records.slice(-4).map(record =>
                                `#${record.id.slice(0, 5).toUpperCase()} • G${record.generation} • ${record.tier.toUpperCase()} ${record.stat} ×${record.multiplier.toFixed(2)}${record.twin ? " • Twin" : ""}`
                            ).join("\n")
                            : "New mutations will record stat, tier, lineage side, generation, color and twin status."}`
                    : "Select a pet",
                inline: false
            },
            ...(collectionProgress.length ? [{
                name: activeTab === "collection" ? "Collection Sets" : "Collection Progress",
                value: collectionProgress.map(item =>
                    `${item.complete ? "✅" : "▫️"} **${item.name}** — ${item.current}/${item.target} • ${item.rewardStyle}`
                ).join("\n").slice(0, 1024),
                inline: false
            }] : []),
            {
                name: "Ultra-Rare Vault",
                value: ultraRarePets.length
                    ? `${ultraRarePets.slice(0, 12).map(pet => {
                        const species = PET_SPECIES_BY_ID.get(pet.speciesId)!;
                        return `🛡️ **${pet.name}** — ${species.name} — ${getPetLevel(pet)}`;
                    }).join("\n")}${ultraRarePets.length > 12 ? `\n+${ultraRarePets.length - 12} more` : ""}`
                    : "No ultra-rare Beast species recorded yet.",
                inline: false
            },
            { name: "Breeding & Imprint", value: selected
                ? `${selected.mutationLineage ? `Maternal: **${selected.mutationLineage.maternal.slice(0, 100)}** • Paternal: **${selected.mutationLineage.paternal.slice(0, 100)}**` : selected.mutationCount ? `Legacy mutations: **${selected.mutationCount}** (parental split unknown)` : "No recorded mutations"}\nImprint: **${getPetImprintProgress(selected)}%** (up to +20% combat stats)${!(selected.generation >= 1) ? " • bred pets only" : Date.now() - selected.hatchedAt >= PET_BREED_AGE_MS ? " • adulthood reached" : selected.imprint && getPetImprintProgress(selected) < 100 && Date.now() < selected.imprint.nextAt ? ` • Next <t:${Math.floor(selected.imprint.nextAt / 1000)}:R>` : " • imprint before adulthood"}`
                : "Select a pet", inline: false },
            { name: "Family Tree", value: selected ? formatPetFamilyTree(selected) : "Select a pet", inline: false }
        )
        .setThumbnail(getBrandLogoAttachmentUrl())
        .setFooter({ text: "B3AR Pet Sanctuary • Individual player card • Trophy Room displays the live 20-nest showcase" });
    if (imageFilename) embed.setImage(`attachment://${imageFilename}`);
    const components: ActionRowBuilder<ButtonBuilder | StringSelectMenuBuilder>[] = [];
    components.push(buildPetGalleryTabs(activeTab));
    if (filtered.length) {
        components.push(new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
            new StringSelectMenuBuilder().setCustomId(`${PET_PANEL_PREFIX}select`)
                .setPlaceholder(`Select a pet on page ${page + 1}/${pageCount}`)
                .addOptions(pagePets.map(pet => {
                    const species = PET_SPECIES_BY_ID.get(pet.speciesId)!;
                    return {
                        label: `${pet.name} • Lv ${getPetLevel(pet)}`.slice(0, 100),
                        description: `${species.rarity} • ${getPetSex(pet)} • ${getPetStage(pet)} • ${species.element}`.slice(0, 100),
                        value: pet.id,
                        default: selected?.id === pet.id
                    };
                }))
        ));
    }
    components.push(new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}inventory_first`).setLabel("First").setStyle(ButtonStyle.Secondary).setDisabled(page === 0),
        new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}inventory_prev`).setLabel("Previous").setStyle(ButtonStyle.Secondary).setDisabled(page === 0),
        new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}inventory_page`).setLabel(`Page ${page + 1}/${pageCount}`).setStyle(ButtonStyle.Primary).setDisabled(true),
        new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}inventory_next`).setLabel("Next").setStyle(ButtonStyle.Secondary).setDisabled(page + 1 >= pageCount),
        new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}inventory_last`).setLabel("Last").setStyle(ButtonStyle.Secondary).setDisabled(page + 1 >= pageCount)
    ));
    components.push(new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}inventory_filter`).setLabel("Search & Sort").setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}inventory_all`).setLabel("All Pets")
            .setStyle(collectionMode === "all" ? ButtonStyle.Success : ButtonStyle.Secondary).setDisabled(collectionMode === "all"),
        new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}inventory_favorites`).setLabel("Favorites")
            .setStyle(collectionMode === "favorites" ? ButtonStyle.Success : ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}inventory_recent`).setLabel("Recent")
            .setStyle(collectionMode === "recent" ? ButtonStyle.Success : ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}inventory_ultra`).setLabel("Ultra-Rare")
            .setStyle(ButtonStyle.Success).setDisabled(!ultraRarePets.length)
    ));
    components.push(new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}eggs`).setLabel(`Hatch Eggs (${eggs.length})`).setEmoji("🥚").setStyle(ButtonStyle.Primary).setDisabled(!eggs.length),
        incubator.tier === "augmented"
            ? new ButtonBuilder()
                .setCustomId(`${PET_PANEL_PREFIX}incubator_auto_toggle`)
                .setLabel(`Auto-Hatch: ${incubator.autoHatchEnabled ? "On" : "Paused"}`)
                .setStyle(incubator.autoHatchEnabled ? ButtonStyle.Success : ButtonStyle.Secondary)
            : new ButtonBuilder()
                .setCustomId(`${PET_PANEL_PREFIX}incubator_upgrade`)
                .setLabel("Augment Incubator").setEmoji("⚙️").setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}breed_selected`).setLabel("Breeding Lab").setEmoji("🧬").setStyle(ButtonStyle.Success).setDisabled(pets.length < 2),
        new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}battle`).setLabel("Battle").setEmoji("⚔️").setStyle(ButtonStyle.Primary).setDisabled(!selected),
        new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}pet_more`).setLabel("Pet Actions").setEmoji("⚙️").setStyle(ButtonStyle.Secondary).setDisabled(!selected)
    ));
    return { embeds: [embed], components, allowedMentions: { parse: [] as const } };
}

export function buildPetActionMenu(pet: OwnedPet, isFavorite: boolean, imageFilename: string) {
    const species = PET_SPECIES_BY_ID.get(pet.speciesId)!;
    return {
        embeds: [new EmbedBuilder()
            .setColor(Number.parseInt(getPetRarityAccent(species.rarity).slice(1), 16))
            .setTitle(`${getB3arBrandMark()} ⚙️ Actions for ${pet.name}`)
            .setDescription([
                `${species.name} • ${species.rarity.toUpperCase()} • Level ${getPetLevel(pet)}`,
                `Power **${getPetBattleStats(pet).power}** • Favorite: **${isFavorite ? "YES" : "NO"}**`,
                "Choose an action below. Destructive actions still require their own preview and confirmation."
            ].join("\n"))
            .setThumbnail(getBrandLogoAttachmentUrl())
            .setImage(`attachment://${imageFilename}`)],
        components: [
            new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
                new StringSelectMenuBuilder().setCustomId(`${PET_PANEL_PREFIX}pet_more_select`)
                    .setPlaceholder(`Choose an action for ${pet.name}`)
                    .addOptions([
                        { label: isFavorite ? "Remove Favorite" : "Favorite Pet", value: "favorite", description: "Toggle this pet in Favorites" },
                        { label: "Trade Pet", value: "trade", description: "Send a private pet trade offer" },
                        { label: "Sell Pet", value: "sell", description: "Open the verified pet sale preview" },
                        { label: "Rename Pet", value: "rename", description: "Change this pet's display name" },
                        { label: "Imprint Pet", value: "imprint", description: "Care for a bred baby or juvenile" },
                        { label: "Card Style & Effect", value: "card_style", description: "Equip an unlocked visual card style or effect" },
                        { label: "Breed from This Pet", value: "breed", description: "Open the breeding lab with this pet selected first" },
                        { label: "Compare Pet", value: "compare", description: "Compare against another owned pet" },
                        { label: "Add to Trophy Room", value: "trophy_add", description: "Place this pet in the next available or weakest nest" },
                        { label: "Add to Loadout 1", value: "loadout_1", description: "Save into the first five-pet lineup" },
                        { label: "Add to Loadout 2", value: "loadout_2", description: "Save into the second five-pet lineup" },
                        { label: "Add to Loadout 3", value: "loadout_3", description: "Save into the third five-pet lineup" },
                        { label: "Manage Loadouts", value: "loadouts", description: "View, apply, or clear saved lineups" },
                        { label: "Pet History", value: "history", description: "View battles and trade history" },
                        { label: "Refresh Card", value: "refresh", description: "Render the latest selected pet state" }
                    ])
            ),
            new ActionRowBuilder<ButtonBuilder>().addComponents(
                new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}hatchery_back`).setLabel("Back to Pet Card").setStyle(ButtonStyle.Secondary)
            )
        ],
        allowedMentions: { parse: [] as const }
    };
}

export function buildPetSalePreview(pet: OwnedPet, imageFilename: string) {
    const species = PET_SPECIES_BY_ID.get(pet.speciesId);
    if (!species) throw new Error("The selected pet has an unknown species.");
    const stats = getPetBattleStats(pet);
    const record = getPetBattleRecord(pet);
    const mutation = getPetMutationProfile(pet);
    const cardStyle = getPetCardStyle(pet);
    const valuation = getPetValuation(pet);
    return {
        embeds: [new EmbedBuilder()
            .setColor(0xef4444)
            .setTitle(`💰 Sell ${pet.name}?`)
            .setDescription([
                `**${pet.name}** is the exact pet selected for this sale.`,
                `${species.name} • **${species.rarity.toUpperCase()}** • ${species.element}`,
                `Pet ID: \`${pet.id}\``
            ].join("\n"))
            .addFields(
                {
                    name: "Identity",
                    value: `Level **${getPetLevel(pet)}** • ${getPetStage(pet).toUpperCase()} • ${getPetSex(pet)}\nGeneration **${pet.generation}** • Mutations **${pet.mutationCount}**\nCard **${cardStyle.name}**`,
                    inline: true
                },
                {
                    name: "Combat",
                    value: `Power **${stats.power.toLocaleString("en-US")}**\n⚔️ ${stats.attack} • 🏃 ${stats.speed} • ❤️ ${stats.health}\nRecord **${record.wins}W-${record.losses}L**`,
                    inline: true
                },
                {
                    name: "Mutation Lineage",
                    value: `Maternal **${mutation.maternal}** • Paternal **${mutation.paternal}**\n${mutation.records.length
                        ? `${mutation.records.length} recorded events • Latest: ${mutation.records[mutation.records.length - 1].tier.toUpperCase()} ${mutation.records[mutation.records.length - 1].stat}`
                        : "No detailed mutation records on this legacy pet."}`,
                    inline: false
                },
                { name: "Sale Value", value: `**${valuation.toLocaleString("en-US")} FN Token$**`, inline: false },
                {
                    name: "Permanent Action",
                    value: "Confirming permanently removes this exact pet. Cancel returns to the live hatchery with this pet still selected.",
                    inline: false
                }
            )
            .setImage(`attachment://${imageFilename}`)
            .setFooter({ text: "Verify the name, species, level and Pet ID before selling." })],
        components: [new ActionRowBuilder<ButtonBuilder>().addComponents(
            new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}sell_confirm:${pet.id}`)
                .setLabel(`Sell ${pet.name.slice(0, 45)} • ${valuation.toLocaleString("en-US")} FN Token$`.slice(0, 80))
                .setStyle(ButtonStyle.Danger),
            new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}sell_cancel:${pet.id}`)
                .setLabel("Cancel — Keep Pet").setStyle(ButtonStyle.Secondary)
        )],
        allowedMentions: { parse: [] as const }
    };
}

export function buildPetCardStylePanel(
    pet: OwnedPet,
    unlockedStyles: readonly PetCardStyleId[],
    imageFilename: string
) {
    const currentStyle = pet.cardStyleId || "automatic";
    const currentEffect = pet.cardEffectId || "adaptive";
    const styleOptions = [
        {
            label: "Automatic",
            description: "Choose rarity, theme, bloodline and mutation style automatically",
            value: "automatic",
            default: currentStyle === "automatic"
        },
        ...PET_CARD_STYLES.filter(style => unlockedStyles.includes(style.id)).map(style => ({
            label: style.name,
            description: style.description,
            value: style.id,
            default: currentStyle === style.id
        }))
    ];
    return {
        embeds: [new EmbedBuilder().setColor(0xa855f7).setTitle(`🎴 Card Studio — ${pet.name}`)
            .setDescription([
                `Current mode: **${currentStyle === "automatic" ? "Automatic" : PET_CARD_STYLES.find(style => style.id === currentStyle)?.name || currentStyle}**`,
                `Current effect: **${PET_CARD_EFFECTS.find(effect => effect.id === currentEffect)?.name || currentEffect}**`,
                "Styles are unlocked through collection sets and remain cosmetic-only."
            ].join("\n"))
            .setImage(`attachment://${imageFilename}`)],
        components: [
            new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
                new StringSelectMenuBuilder().setCustomId(`${PET_PANEL_PREFIX}card_style_select:${pet.id}`)
                    .setPlaceholder("Choose a card style")
                    .addOptions(styleOptions)
            ),
            new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
                new StringSelectMenuBuilder().setCustomId(`${PET_PANEL_PREFIX}card_effect_select:${pet.id}`)
                    .setPlaceholder("Choose a visual effect")
                    .addOptions(PET_CARD_EFFECTS.map(effect => ({
                        label: effect.name,
                        description: effect.description,
                        value: effect.id,
                        default: currentEffect === effect.id
                    })))
            ),
            new ActionRowBuilder<ButtonBuilder>().addComponents(
                new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}card_style_auto:${pet.id}`)
                    .setLabel("Reset to Automatic").setStyle(ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}hatchery_back`)
                    .setLabel("Back to Pet Card").setStyle(ButtonStyle.Success)
            )
        ],
        allowedMentions: { parse: [] as const }
    };
}

export function buildPetComparePicker(
    pets: OwnedPet[],
    first: OwnedPet,
    requestedPage = 0
) {
    const candidates = pets.filter(pet => pet.id !== first.id).sort((left, right) =>
        getPetBattleStats(right).power - getPetBattleStats(left).power
        || left.name.localeCompare(right.name)
    );
    const pageCount = Math.max(1, Math.ceil(candidates.length / PET_INVENTORY_PAGE_SIZE));
    const page = Math.max(0, Math.min(Math.floor(requestedPage), pageCount - 1));
    const pagePets = candidates.slice(page * PET_INVENTORY_PAGE_SIZE, (page + 1) * PET_INVENTORY_PAGE_SIZE);
    return {
        embeds: [new EmbedBuilder().setColor(0x3b82f6).setTitle(`⚖️ Compare against ${first.name}`)
            .setDescription(`First pet: **${first.name}** — Power **${getPetBattleStats(first).power}**.\nChoose a second pet. Page **${page + 1}/${pageCount}**.`)],
        components: [
            ...(pagePets.length ? [new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
                new StringSelectMenuBuilder().setCustomId(`${PET_PANEL_PREFIX}compare_select`)
                    .setPlaceholder("Choose second pet")
                    .addOptions(pagePets.map(pet => ({
                        label: `${pet.name} • Lv ${getPetLevel(pet)}`.slice(0, 100),
                        description: `Power ${getPetBattleStats(pet).power} • ${PET_SPECIES_BY_ID.get(pet.speciesId)?.rarity || "unknown"}`.slice(0, 100),
                        value: pet.id
                    })))
            )] : []),
            new ActionRowBuilder<ButtonBuilder>().addComponents(
                new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}compare_first`).setLabel("First").setStyle(ButtonStyle.Secondary).setDisabled(page === 0),
                new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}compare_prev`).setLabel("Previous").setStyle(ButtonStyle.Secondary).setDisabled(page === 0),
                new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}compare_page`).setLabel(`Page ${page + 1}/${pageCount}`).setStyle(ButtonStyle.Primary).setDisabled(true),
                new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}compare_next`).setLabel("Next").setStyle(ButtonStyle.Secondary).setDisabled(page + 1 >= pageCount),
                new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}compare_last`).setLabel("Last").setStyle(ButtonStyle.Secondary).setDisabled(page + 1 >= pageCount)
            ),
            new ActionRowBuilder<ButtonBuilder>().addComponents(
                new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}hatchery_back`).setLabel("Back to Pet Card").setStyle(ButtonStyle.Secondary)
            )
        ],
        allowedMentions: { parse: [] as const }
    };
}

export function buildPetComparison(
    first: OwnedPet,
    second: OwnedPet,
    firstFilename: string,
    secondFilename: string
) {
    const comparison = comparePets(first, second);
    const advantage = comparison.advantage === "even"
        ? "Both pets have equal calculated battle power."
        : `**${comparison.advantage === "first" ? first.name : second.name}** has the higher calculated battle power.`;
    const statLine = (key: keyof PetBattleStats) =>
        `${String(key).toUpperCase()} **${comparison.first.stats[key]}** ↔ **${comparison.second.stats[key]}**`;
    return {
        embeds: [
            new EmbedBuilder().setColor(0x3b82f6).setTitle(`⚖️ ${first.name}`)
                .setDescription(`${PET_SPECIES_BY_ID.get(first.speciesId)?.name} • Level ${comparison.first.level}\nPower **${comparison.first.power}** • Value **${comparison.first.value.toLocaleString()} FN Token$**`)
                .setImage(`attachment://${firstFilename}`),
            new EmbedBuilder().setColor(0xf59e0b).setTitle(`⚖️ ${second.name}`)
                .setDescription(`${PET_SPECIES_BY_ID.get(second.speciesId)?.name} • Level ${comparison.second.level}\nPower **${comparison.second.power}** • Value **${comparison.second.value.toLocaleString()} FN Token$**`)
                .addFields(
                    { name: "Power Delta", value: advantage, inline: false },
                    { name: "Combat Stats", value: [statLine("attack"), statLine("stamina"), statLine("speed"), statLine("health"), statLine("armor")].join("\n"), inline: false },
                    {
                        name: "Lineage & Record",
                        value: `GEN **${comparison.first.generation}** ↔ **${comparison.second.generation}**\nMUTATIONS **${comparison.first.mutations}** ↔ **${comparison.second.mutations}**\nRECORD **${comparison.first.record.wins}W-${comparison.first.record.losses}L** ↔ **${comparison.second.record.wins}W-${comparison.second.record.losses}L**`,
                        inline: false
                    }
                )
                .setImage(`attachment://${secondFilename}`)
        ],
        components: [new ActionRowBuilder<ButtonBuilder>().addComponents(
            new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}compare_again:${first.id}`)
                .setLabel("Compare Another").setStyle(ButtonStyle.Primary),
            new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}hatchery_back`)
                .setLabel("Back to Pet Card").setStyle(ButtonStyle.Secondary)
        )],
        allowedMentions: { parse: [] as const }
    };
}

export function buildPetLoadoutPanel(
    selected: OwnedPet,
    loadouts: Array<{ slot: number; name: string; pets: OwnedPet[]; updatedAt: number }>
) {
    const bySlot = new Map(loadouts.map(item => [item.slot, item]));
    const components: ActionRowBuilder<ButtonBuilder>[] = [];
    const fields = Array.from({ length: 3 }, (_, slot) => {
        const loadout = bySlot.get(slot);
        const pets = loadout?.pets || [];
        components.push(new ActionRowBuilder<ButtonBuilder>().addComponents(
            new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}loadout_add:${slot}`)
                .setLabel(`Add ${selected.name.slice(0, 30)} to ${slot + 1}`.slice(0, 80))
                .setStyle(ButtonStyle.Primary).setDisabled(pets.some(pet => pet.id === selected.id) || pets.length >= 5),
            new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}loadout_apply:${slot}`)
                .setLabel(`Apply Slot ${slot + 1} to Trophy`).setStyle(ButtonStyle.Success).setDisabled(!pets.length),
            new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}loadout_clear:${slot}`)
                .setLabel(`Clear Slot ${slot + 1}`).setStyle(ButtonStyle.Danger).setDisabled(!pets.length)
        ));
        return {
            name: `${loadout?.name || `Loadout ${slot + 1}`} • ${pets.length}/5`,
            value: pets.length
                ? pets.map((pet, index) => `${index + 1}. **${pet.name}** — Power ${getPetBattleStats(pet).power}`).join("\n")
                : "Empty lineup. Add up to five pets without affecting battle balance or pet ownership.",
            inline: false
        };
    });
    components.push(new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}hatchery_back`).setLabel("Back to Pet Card").setStyle(ButtonStyle.Secondary)
    ));
    return {
        embeds: [new EmbedBuilder().setColor(0x8b5cf6).setTitle("🧩 Saved Pet Loadouts")
            .setDescription(`Build three reusable five-pet lineups for Trophy Room display. Selected pet: **${selected.name}**.`)
            .addFields(fields)],
        components,
        allowedMentions: { parse: [] as const }
    };
}

export function buildPetRecoveryCenter(userId: string, entries: PetAssetArchiveEntry[]) {
    const latest = entries.slice(0, 25);
    return {
        embeds: [new EmbedBuilder().setColor(0xf59e0b).setTitle("🛟 Pet Recovery Center")
            .setDescription([
                `Archive owner: <@${userId}>`,
                `Recent protected records: **${entries.length}**`,
                "Choose an archived egg or pet snapshot to preview. Restore revalidates ownership, duplicate IDs, sale conflicts and incubator capacity."
            ].join("\n"))
            .addFields({
                name: "Recent Archive",
                value: latest.length
                    ? latest.slice(0, 10).map(entry => {
                        const data = entry.data;
                        const species = PET_SPECIES_BY_ID.get(data.speciesId);
                        return `• ${entry.action} — ${species?.name || data.speciesId} — <t:${Math.floor(entry.createdAt / 1000)}:R>`;
                    }).join("\n").slice(0, 1024)
                    : "No protected records are available for this member.",
                inline: false
            })],
        components: latest.length ? [new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
            new StringSelectMenuBuilder().setCustomId(`${PET_PANEL_PREFIX}recovery_select:${userId}`)
                .setPlaceholder("Choose a protected archive record")
                .addOptions(latest.map(entry => {
                    const species = PET_SPECIES_BY_ID.get(entry.data.speciesId);
                    return {
                        label: `${entry.assetType.toUpperCase()} • ${species?.name || entry.data.speciesId}`.slice(0, 100),
                        description: `${entry.action} • ${entry.id.slice(0, 12)} • <t:${Math.floor(entry.createdAt / 1000)}:R>`.slice(0, 100),
                        value: entry.id
                    };
                }))
        )] : [],
        allowedMentions: { parse: [] as const }
    };
}

export function buildPetRecoveryConfirmation(entry: PetAssetArchiveEntry) {
    const species = PET_SPECIES_BY_ID.get(entry.data.speciesId);
    const assetName = "name" in entry.data ? entry.data.name : species?.name || entry.data.speciesId;
    return {
        embeds: [new EmbedBuilder().setColor(0xef4444).setTitle("🛟 Confirm Pet Asset Recovery")
            .setDescription([
                `Owner: <@${entry.userId}>`,
                `Asset: **${assetName}**`,
                `Type: **${entry.assetType.toUpperCase()}**`,
                `Species: **${species?.name || entry.data.speciesId}**`,
                `Archive: \`${entry.id}\``,
                `Action: **${entry.action}**`,
                "Restore rechecks duplicate IDs, ownership, sold-asset history and egg capacity inside one SQLite transaction."
            ].join("\n"))],
        components: [new ActionRowBuilder<ButtonBuilder>().addComponents(
            new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}recovery_confirm:${entry.userId}:${entry.id}`)
                .setLabel("Restore Protected Asset").setStyle(ButtonStyle.Danger),
            new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}recovery_cancel:${entry.userId}`)
                .setLabel("Cancel").setStyle(ButtonStyle.Secondary)
        )],
        allowedMentions: { parse: [] as const }
    };
}

export function buildPetHatcheryTrophyRoom(
    _ownerId: string,
    showcase: Array<OwnedPet | null>,
    settings: PetHatcherySettings,
    incubator: PetIncubatorState,
    imageFilename: string
) {
    const displayed = showcase.filter((pet): pet is OwnedPet => Boolean(pet));
    return {
        embeds: [new EmbedBuilder()
            .setColor(Number.parseInt(settings.primaryColor.slice(1), 16))
            .setTitle(`${getB3arBrandMark()} 🏆 FN Pet Trophy Room`)
            .setDescription([
                `A personalized live nest display with **${PET_HATCHERY_SLOT_COUNT} glass compartments**.`,
                `Displayed: **${displayed.length}/${PET_HATCHERY_SLOT_COUNT}** • Mode: **${settings.showcaseMode.toUpperCase()}**`,
                `Architecture: **${settings.design.replace(/-/g, " ")}**`,
                `Incubator: **${incubator.tier === "augmented" ? `Augmented • Auto-hatch ${incubator.autoHatchEnabled ? "ON" : "PAUSED"}` : "Standard"}**`
            ].join("\n"))
            .setThumbnail(getBrandLogoAttachmentUrl())
            .setImage(`attachment://${imageFilename}`)],
        components: [
            buildPetGalleryTabs("trophy"),
            new ActionRowBuilder<ButtonBuilder>().addComponents(
                new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}hatchery_customize`).setLabel("Customize Trophy Room").setEmoji("🎨").setStyle(ButtonStyle.Primary),
                new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}hatchery_display`).setLabel("Edit Nest Display").setEmoji("🐾").setStyle(ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}hatchery_display_auto`).setLabel("Strongest 20").setStyle(ButtonStyle.Success),
                new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}hatchery_back`).setLabel("Back to Pet Cards").setStyle(ButtonStyle.Secondary)
            )
        ],
        allowedMentions: { parse: [] as const }
    };
}

export function buildPetMutationReveal(pet: OwnedPet, imageFilename: string) {
    const profile = getPetMutationProfile(pet);
    const latest = profile.records[profile.records.length - 1];
    const style = getPetCardStyle(pet);
    return {
        embeds: [new EmbedBuilder()
            .setColor(Number.parseInt((latest?.color || style.accent).slice(1), 16))
            .setTitle(`🧬 Mutation Revealed — ${pet.name}`)
            .setDescription(latest
                ? `**${latest.tier.toUpperCase()} ${latest.stat.toUpperCase()} mutation** detected in **${latest.side.toUpperCase()} lineage**.${latest.twin ? "\n⚡ This was a twin mutation event." : ""}`
                : `A legacy elite mutation stack was restored for **${pet.name}**.`)
            .addFields(
                {
                    name: "Mutation Result",
                    value: latest
                        ? `Stat: **${latest.stat.toUpperCase()}**\nMultiplier: **×${latest.multiplier.toFixed(2)}**\nChange: **${Math.round(latest.previousValue || 0)} → ${Math.round(latest.nextValue || 0)}**`
                        : pet.mutationLabel || "Elite bloodline",
                    inline: true
                },
                {
                    name: "Lineage Stack",
                    value: `Maternal: **${profile.maternal}**\nPaternal: **${profile.paternal}**\nTotal: **${profile.total}**`,
                    inline: true
                },
                {
                    name: "Card Style",
                    value: `**${style.name}**\n${style.description}`,
                    inline: false
                }
            )
            .setImage(`attachment://${imageFilename}`)
            .setFooter({ text: "Reveal saved to your mutation history. No pet or hatch state is changed by opening it." })],
        components: [new ActionRowBuilder<ButtonBuilder>().addComponents(
            new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}mutation_reveal_continue:${pet.id}`)
                .setLabel("Continue to Pet Card").setStyle(ButtonStyle.Success)
        )],
        allowedMentions: { parse: [] as const }
    };
}

export function buildPetHatcheryCustomizer(_ownerId: string, settings: PetHatcherySettings, imageFilename: string) {
    const paletteOptions = PET_HATCHERY_PALETTE.map(item => ({
        label: item.name,
        description: item.hex.toUpperCase(),
        value: item.hex
    }));
    return {
        embeds: [new EmbedBuilder()
            .setColor(Number.parseInt(settings.primaryColor.slice(1), 16))
            .setTitle(`${getB3arBrandMark()} 🎨 Customize Trophy Room`)
            .setDescription([
                "Choose a hex color from each grid or open **Custom Hex** to enter exact values for the 20-nest Trophy Room.",
                `Primary: **${settings.primaryColor.toUpperCase()}** • Secondary: **${settings.secondaryColor.toUpperCase()}** • Accent: **${settings.accentColor.toUpperCase()}**`,
                `Architecture: **${PET_HATCHERY_DESIGNS.find(item => item.id === settings.design)?.name || settings.design}**`,
                "Every change redraws the actual nest display immediately and is retained in the secured hatchery history."
            ].join("\n"))
            .setThumbnail(getBrandLogoAttachmentUrl())
            .setImage(`attachment://${imageFilename}`)],
        components: [
            new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
                new StringSelectMenuBuilder().setCustomId(`${PET_PANEL_PREFIX}hatchery_primary`)
                    .setPlaceholder(`Primary glow • ${settings.primaryColor.toUpperCase()}`)
                    .addOptions(paletteOptions.map(item => ({ ...item, default: item.value === settings.primaryColor })))
            ),
            new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
                new StringSelectMenuBuilder().setCustomId(`${PET_PANEL_PREFIX}hatchery_secondary`)
                    .setPlaceholder(`Secondary glass • ${settings.secondaryColor.toUpperCase()}`)
                    .addOptions(paletteOptions.map(item => ({ ...item, default: item.value === settings.secondaryColor })))
            ),
            new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
                new StringSelectMenuBuilder().setCustomId(`${PET_PANEL_PREFIX}hatchery_accent`)
                    .setPlaceholder(`Accent signals • ${settings.accentColor.toUpperCase()}`)
                    .addOptions(paletteOptions.map(item => ({ ...item, default: item.value === settings.accentColor })))
            ),
            new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
                new StringSelectMenuBuilder().setCustomId(`${PET_PANEL_PREFIX}hatchery_design`)
                    .setPlaceholder(`Architecture • ${PET_HATCHERY_DESIGNS.find(item => item.id === settings.design)?.name || settings.design}`)
                    .addOptions(PET_HATCHERY_DESIGNS.map(item => ({
                        label: item.name,
                        description: `Live ${item.name} nest architecture`,
                        value: item.id,
                        default: item.id === settings.design
                    })))
            ),
            new ActionRowBuilder<ButtonBuilder>().addComponents(
                new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}hatchery_hex`).setLabel("Custom Hex").setEmoji("🔢").setStyle(ButtonStyle.Primary),
                new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}hatchery_theme_reset`).setLabel("Reset Theme").setStyle(ButtonStyle.Danger),
                new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}hatchery_display`).setLabel("Edit Display Pets").setEmoji("🐾").setStyle(ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}hatchery_back`).setLabel("Back to Pet Cards").setStyle(ButtonStyle.Success)
            )
        ],
        allowedMentions: { parse: [] as const }
    };
}

export function buildPetHatcheryDisplaySlots(
    _ownerId: string,
    showcase: Array<OwnedPet | null>,
    settings: PetHatcherySettings,
    imageFilename: string
) {
    return {
        embeds: [new EmbedBuilder().setColor(0x8b5cf6).setTitle(`${getB3arBrandMark()} 🐾 Edit Trophy Room Nests`)
            .setDescription([
                `The nest contains **${PET_HATCHERY_SLOT_COUNT} glass compartments**. Display mode: **${settings.showcaseMode.toUpperCase()}**.`,
                "Automatic mode always shows the 20 strongest owned pets. Select a compartment to replace its occupant manually."
            ].join("\n"))
            .setThumbnail(getBrandLogoAttachmentUrl())
            .setImage(`attachment://${imageFilename}`)],
        components: [
            new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
                new StringSelectMenuBuilder().setCustomId(`${PET_PANEL_PREFIX}hatchery_slot`)
                    .setPlaceholder("Choose a glass compartment")
                    .addOptions(Array.from({ length: PET_HATCHERY_SLOT_COUNT }, (_, index) => {
                        const pet = showcase[index];
                        const species = pet ? PET_SPECIES_BY_ID.get(pet.speciesId) : null;
                        return {
                            label: `Nest ${String(index + 1).padStart(2, "0")} • ${pet?.name || "Empty"}`.slice(0, 100),
                            description: pet
                                ? `${species?.name || "Unknown"} • Lv ${getPetLevel(pet)} • Power ${getPetBattleStats(pet).power}`
                                : "Choose a pet for this compartment",
                            value: String(index)
                        };
                    }))
            ),
            new ActionRowBuilder<ButtonBuilder>().addComponents(
                new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}hatchery_display_auto`).setLabel("Restore Strongest 20").setStyle(ButtonStyle.Success),
                new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}hatchery_customize`).setLabel("Customize Colors").setStyle(ButtonStyle.Primary),
                new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}hatchery_back`).setLabel("Back to Pet Cards").setStyle(ButtonStyle.Secondary)
            )
        ],
        allowedMentions: { parse: [] as const }
    };
}

export function buildPetHatcheryDisplayPetPicker(
    _ownerId: string,
    pets: OwnedPet[],
    slot: number,
    currentPet: OwnedPet | null,
    _settings: PetHatcherySettings,
    imageFilename: string,
    requestedPage = 0
) {
    const ranked = pets.slice().sort((left, right) =>
        getPetBattleStats(right).power - getPetBattleStats(left).power
        || getPetLevel(right) - getPetLevel(left)
        || left.name.localeCompare(right.name)
    );
    const pageCount = Math.max(1, Math.ceil(ranked.length / PET_INVENTORY_PAGE_SIZE));
    const page = Math.max(0, Math.min(Math.floor(requestedPage), pageCount - 1));
    const candidates = ranked.slice(page * PET_INVENTORY_PAGE_SIZE, (page + 1) * PET_INVENTORY_PAGE_SIZE);
    return {
        embeds: [new EmbedBuilder().setColor(0x22c55e).setTitle(`${getB3arBrandMark()} 🐾 Choose Pet for Nest ${slot + 1}`)
            .setDescription(`Current occupant: **${currentPet?.name || "Empty"}**. Select any owned pet to place it in this glass compartment.\nPage **${page + 1}/${pageCount}** • ${ranked.length.toLocaleString()} active pets`)
            .setThumbnail(getBrandLogoAttachmentUrl())
            .setImage(`attachment://${imageFilename}`)],
        components: [
            ...(candidates.length ? [new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
                new StringSelectMenuBuilder().setCustomId(`${PET_PANEL_PREFIX}hatchery_display_pet`)
                    .setPlaceholder(`Select pet for compartment ${slot + 1}`)
                    .addOptions(candidates.map(pet => {
                        const species = PET_SPECIES_BY_ID.get(pet.speciesId)!;
                        return {
                            label: `${pet.name} • Lv ${getPetLevel(pet)}`.slice(0, 100),
                            description: `${species.name} • Power ${getPetBattleStats(pet).power} • ${species.rarity}`.slice(0, 100),
                            value: pet.id,
                            default: pet.id === currentPet?.id
                        };
                    }))
            )] : []),
            new ActionRowBuilder<ButtonBuilder>().addComponents(
                new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}hatchery_display_first`).setLabel("First").setStyle(ButtonStyle.Secondary).setDisabled(page === 0),
                new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}hatchery_display_prev`).setLabel("Previous").setStyle(ButtonStyle.Secondary).setDisabled(page === 0),
                new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}hatchery_display_page`).setLabel(`Page ${page + 1}/${pageCount}`).setStyle(ButtonStyle.Primary).setDisabled(true),
                new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}hatchery_display_next`).setLabel("Next").setStyle(ButtonStyle.Secondary).setDisabled(page + 1 >= pageCount),
                new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}hatchery_display_last`).setLabel("Last").setStyle(ButtonStyle.Secondary).setDisabled(page + 1 >= pageCount)
            ),
            new ActionRowBuilder<ButtonBuilder>().addComponents(
                new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}hatchery_display_clear_slot`).setLabel(`Empty Nest ${slot + 1}`).setStyle(ButtonStyle.Danger).setDisabled(!currentPet),
                new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}hatchery_display`).setLabel("Choose Another Nest").setStyle(ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}hatchery_back`).setLabel("Back to Pet Cards").setStyle(ButtonStyle.Success)
            )
        ],
        allowedMentions: { parse: [] as const }
    };
}

export function buildPetEggPicker(
    eggs: PetEgg[],
    incubator: PetIncubatorState = DEFAULT_PET_INCUBATOR
) {
    const eggOptions = eggs.slice(0, 25).map(egg => {
        const species = PET_SPECIES_BY_ID.get(egg.speciesId)!;
        return {
            label: `${species.rarity.toUpperCase()} • ${species.name}`.slice(0, 100),
            description: `Found <t:${Math.floor(egg.discoveredAt / 1000)}:R> • Sell ${getPetEggSaleValue(egg).toLocaleString()} FN Token$`.slice(0, 100),
            value: egg.id
        };
    });
    const components: ActionRowBuilder<ButtonBuilder | StringSelectMenuBuilder>[] = [];
    if (eggOptions.length) {
        components.push(new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
            new StringSelectMenuBuilder().setCustomId(`${PET_PANEL_PREFIX}hatch`)
                .setPlaceholder("Choose one egg to hatch")
                .addOptions(eggOptions)
        ));
        components.push(new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
            new StringSelectMenuBuilder().setCustomId(`${PET_PANEL_PREFIX}egg_sale_select`)
                .setPlaceholder("Choose unwanted eggs to sell")
                .setMinValues(1)
                .setMaxValues(Math.min(25, eggOptions.length))
                .addOptions(eggOptions)
        ));
    }
    components.push(new ActionRowBuilder<ButtonBuilder>().addComponents(
        incubator.tier === "augmented"
            ? new ButtonBuilder()
                .setCustomId(`${PET_PANEL_PREFIX}incubator_auto_toggle`)
                .setLabel(`Auto-Hatch: ${incubator.autoHatchEnabled ? "On" : "Paused"}`)
                .setStyle(incubator.autoHatchEnabled ? ButtonStyle.Success : ButtonStyle.Secondary)
            : new ButtonBuilder()
                .setCustomId(`${PET_PANEL_PREFIX}incubator_upgrade`)
                .setLabel(`Augment • ${PET_AUGMENTED_INCUBATOR_COST.toLocaleString("en-US")} FN Token$`)
                .setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}egg_sale_all`)
            .setLabel("Sell All Eggs").setStyle(ButtonStyle.Danger).setDisabled(!eggs.length),
        new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}incubator_close`)
            .setLabel("Back").setStyle(ButtonStyle.Secondary)
    ));
    return {
        embeds: [new EmbedBuilder().setColor(0xf59e0b).setTitle("🥚 Pet Incubator")
            .setDescription([
                incubator.tier === "augmented"
                    ? `**Augmented Incubator:** auto-hatching is **${incubator.autoHatchEnabled ? "ON" : "PAUSED"}**.`
                    : `Standard incubator. Buy the **Augmented Incubator** for ${PET_AUGMENTED_INCUBATOR_COST.toLocaleString("en-US")} FN Token$ to hatch current and future eggs automatically.`,
                `Unhatched eggs: **${eggs.length}**. Manual hatching keeps the normal **92% survival chance**; failed hatches are permanently lost.`,
                "Choose one egg to hatch, or use the multi-select to sell only the eggs you do not want."
            ].join("\n"))],
        components,
        allowedMentions: { parse: [] as const }
    };
}

export function buildPetEggSaleConfirmation(quote: PetEggSaleQuote) {
    const previews = quote.eggs.slice(0, 10).map(egg => {
        const species = PET_SPECIES_BY_ID.get(egg.speciesId)!;
        return `• ${species.name} (${species.rarity}) — ${getPetEggSaleValue(egg).toLocaleString("en-US")} FN Token$`;
    });
    if (quote.eggs.length > previews.length) previews.push(`• +${quote.eggs.length - previews.length} more eggs`);
    return {
        embeds: [new EmbedBuilder().setColor(0xef4444).setTitle("💰 Confirm Egg Sale")
            .setDescription(`Sell **${quote.eggs.length}** selected egg${quote.eggs.length === 1 ? "" : "s"} for **${quote.value.toLocaleString("en-US")} FN Token$**?\nSold eggs are permanently removed and cannot hatch.`)
            .addFields({ name: "Selected Eggs", value: previews.join("\n").slice(0, 1024), inline: false })],
        components: [new ActionRowBuilder<ButtonBuilder>().addComponents(
            new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}egg_sale_confirm`).setLabel(`Sell for ${quote.value.toLocaleString("en-US")} FN Token$`).setStyle(ButtonStyle.Danger),
            new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}egg_sale_cancel`).setLabel("Cancel").setStyle(ButtonStyle.Secondary)
        )],
        allowedMentions: { parse: [] as const }
    };
}

export function buildPetIncubatorUpgradeConfirmation(wallet: number, eggCount: number) {
    const canAfford = wallet >= PET_AUGMENTED_INCUBATOR_COST;
    return {
        embeds: [new EmbedBuilder().setColor(0x8b5cf6).setTitle("⚙️ Augment the Incubator?")
            .setDescription([
                `Permanently unlock the **Augmented Incubator** for **${PET_AUGMENTED_INCUBATOR_COST.toLocaleString("en-US")} FN Token$**.`,
                "It automatically hatches current and future eggs at the normal 92% survival chance. You can pause or resume automation any time from the sanctuary.",
                `Current wallet: **${wallet.toLocaleString("en-US")} FN Token$** • Eggs waiting now: **${eggCount}**`,
                canAfford ? "Confirming consumes the wallet tokens immediately." : "You do not currently have enough FN Token$."
            ].join("\n\n"))],
        components: [new ActionRowBuilder<ButtonBuilder>().addComponents(
            new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}incubator_upgrade_confirm`)
                .setLabel(`Purchase for ${PET_AUGMENTED_INCUBATOR_COST.toLocaleString("en-US")} FN Token$`)
                .setStyle(ButtonStyle.Success)
                .setDisabled(!canAfford),
            new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}incubator_upgrade_cancel`)
                .setLabel("Cancel").setStyle(ButtonStyle.Secondary)
        )],
        allowedMentions: { parse: [] as const }
    };
}
