import {
    ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, StringSelectMenuBuilder
} from "discord.js";
import {
    PET_SPECIES_BY_ID, getPetAbility, getPetBattleStats, getPetLevel, getPetRarityAccent,
    getPetStage, getPetValuation, type OwnedPet, type PetEgg
} from "../game/pets";

export const PET_PANEL_PREFIX = "pet:";

export function buildPetWorkspace(_userId: string, pets: OwnedPet[], eggs: PetEgg[], selected: OwnedPet | null) {
    const selectedSpecies = selected ? PET_SPECIES_BY_ID.get(selected.speciesId) : null;
    const selectedStats = selected ? getPetBattleStats(selected) : null;
    const embed = new EmbedBuilder()
        .setColor(selectedSpecies ? Number.parseInt(getPetRarityAccent(selectedSpecies.rarity).slice(1), 16) : 0x8b5cf6)
        .setTitle(selected ? `🐾 ${selected.name}` : "🐾 FNT Pet Sanctuary")
        .setDescription(selected && selectedSpecies
            ? `${selectedSpecies.name} • **${selectedSpecies.rarity.toUpperCase()}** • ${selectedSpecies.element}\n${selectedSpecies.description}\n\nYour pet gains XP passively from your messages and time in voice.`
            : "Hatch wild eggs, raise fantasy companions, breed descendants, and build a valuable battle-card collection.")
        .addFields(
            { name: "Sanctuary", value: `Pets: **${pets.length.toLocaleString()}**\nUnhatched eggs: **${eggs.length}**`, inline: true },
            { name: "Selected Card", value: selected ? `${getPetStage(selected).toUpperCase()} • Level ${getPetLevel(selected)}\nPower ${getPetBattleStats(selected).power}` : "No pet selected", inline: true },
            { name: "Combat Stats", value: selectedStats
                ? `⚔️ Attack **${selectedStats.attack}** • ⚡ Stamina **${selectedStats.stamina}**\n🏃 Speed **${selectedStats.speed}** • ❤️ Health **${selectedStats.health}**\n🛡️ Armor **${selectedStats.armor}**`
                : "Select a pet", inline: false },
            { name: "Special Ability", value: selected
                ? `**${getPetAbility(selected.abilityId).name}** — ${getPetAbility(selected.abilityId).description}\nTraits: ${selected.traits.join(", ") || "None"}`
                : "No ability", inline: false },
            { name: "Market", value: selected
                ? `Estimated value: **${getPetValuation(selected).toLocaleString()} FN Token$**\n${selected.mutationCount ? `Mutations: **${selected.mutationCount}** (${selected.mutationLabel || "Stacked lineage"})` : "No mutations yet"}`
                : "Hatch or raise a pet to view its valuation.", inline: false }
        )
        .setFooter({ text: "Egg survival 92% • Babies can become adults and elders • Epic+ cards animate" });
    if (selected) embed.setImage(`attachment://pet-${selected.id}.${selectedSpecies && ["epic", "legendary", "mythic"].includes(selectedSpecies.rarity) ? "gif" : "png"}`);
    const components: ActionRowBuilder<ButtonBuilder | StringSelectMenuBuilder>[] = [];
    if (pets.length) {
        components.push(new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
            new StringSelectMenuBuilder().setCustomId(`${PET_PANEL_PREFIX}select`)
                .setPlaceholder("Select a pet card")
                .addOptions(pets.slice(0, 25).map(pet => {
                    const species = PET_SPECIES_BY_ID.get(pet.speciesId)!;
                    return {
                        label: `${pet.name} • Lv ${getPetLevel(pet)}`.slice(0, 100),
                        description: `${species.rarity} • ${getPetStage(pet)} • ${species.element}`.slice(0, 100),
                        value: pet.id,
                        default: selected?.id === pet.id
                    };
                }))
        ));
    }
    components.push(new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}eggs`).setLabel(`Hatch Eggs (${eggs.length})`).setEmoji("🥚").setStyle(ButtonStyle.Primary).setDisabled(!eggs.length),
        new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}breed`).setLabel("Breed").setEmoji("💞").setStyle(ButtonStyle.Success).setDisabled(pets.length < 2),
        new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}battle`).setLabel("Battle Player").setEmoji("⚔️").setStyle(ButtonStyle.Primary).setDisabled(!selected),
        new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}trade:${selected?.id || "none"}`).setLabel("Trade Pet").setEmoji("🤝").setStyle(ButtonStyle.Secondary).setDisabled(!selected),
        new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}sell:${selected?.id || "none"}`).setLabel("Sell Selected").setEmoji("💰").setStyle(ButtonStyle.Danger).setDisabled(!selected)
    ));
    if (selected) {
        components.push(new ActionRowBuilder<ButtonBuilder>().addComponents(
            new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}rename:${selected.id}`).setLabel("Rename").setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}history`).setLabel("Battle History").setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}refresh:${selected.id}`).setLabel("Refresh Card").setEmoji("🔄").setStyle(ButtonStyle.Secondary)
        ));
    }
    return { embeds: [embed], components, allowedMentions: { parse: [] as const } };
}

export function buildPetEggPicker(eggs: PetEgg[]) {
    return {
        embeds: [new EmbedBuilder().setColor(0xf59e0b).setTitle("🥚 Pet Incubator")
            .setDescription("Choose an egg to hatch. Each egg has a **92% survival chance**; failed hatches are permanently lost.")],
        components: [new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
            new StringSelectMenuBuilder().setCustomId(`${PET_PANEL_PREFIX}hatch`)
                .setPlaceholder("Choose a mysterious egg")
                .addOptions(eggs.slice(0, 25).map(egg => ({
                    label: `Mysterious ${PET_SPECIES_BY_ID.get(egg.speciesId)!.rarity} egg`.slice(0, 100),
                    description: `Found <t:${Math.floor(egg.discoveredAt / 1000)}:R>`,
                    value: egg.id
                })))
        )],
        allowedMentions: { parse: [] as const }
    };
}
