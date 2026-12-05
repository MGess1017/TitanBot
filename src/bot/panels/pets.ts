import {
    ActionRowBuilder, AttachmentBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder,
    MessageFlags, ModalBuilder, StringSelectMenuBuilder, TextInputBuilder, TextInputStyle,
    type Interaction
} from "discord.js";
import {
    PET_PANEL_PREFIX, buildPetEggPicker, buildPetWorkspace
} from "../../features/petPanel";
import {
    PET_SPECIES_BY_ID, getPetLevel, getPetStage, getPetValuation,
    type OwnedPet
} from "../../game/pets";
import { renderPetCard } from "../../features/petCard";
import { getPetStore, sellPetForTokens } from "../core/pets";
import { appendAuditEvent } from "../core/audit";
import { rejectIfRateLimited } from "../../runtime/rateLimit";
import { COMMAND_RATE_LIMIT_WINDOW_MS } from "../core/config";

const breedingSelections = new Map<string, string>();

async function workspace(userId: string) {
    const store = getPetStore();
    const pets = store.list(userId);
    const selected = store.selected(userId);
    const payload = buildPetWorkspace(userId, pets, store.eggs(userId), selected);
    if (!selected) return payload;
    const rendered = await renderPetCard(selected);
    return {
        ...payload,
        files: [new AttachmentBuilder(rendered.buffer, { name: rendered.filename })],
        attachments: []
    };
}

function resultEmbed(title: string, description: string, success = true): EmbedBuilder {
    return new EmbedBuilder().setColor(success ? 0x22c55e : 0xef4444)
        .setTitle(title).setDescription(description).setTimestamp();
}

function breedPicker(pets: OwnedPet[], first: OwnedPet | null) {
    return {
        embeds: [new EmbedBuilder().setColor(0xec4899).setTitle(first ? "Choose the second parent" : "Choose the first parent")
            .setDescription(first
                ? `First parent: **${first.name}**. Choose another mature, rested pet.`
                : "Breeding costs nothing, but both parents must be at least 3 days old and rested for 2 days.")],
        components: [new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
            new StringSelectMenuBuilder()
                .setCustomId(`${PET_PANEL_PREFIX}${first ? "breed_second" : "breed_first"}`)
                .setPlaceholder(first ? "Select second parent" : "Select first parent")
                .addOptions(pets.slice(0, 25).map(pet => {
                    const species = PET_SPECIES_BY_ID.get(pet.speciesId)!;
                    return {
                        label: `${pet.name} • Lv ${getPetLevel(pet)}`.slice(0, 100),
                        description: `${species.name} • ${getPetStage(pet)} • ${species.rarity}`.slice(0, 100),
                        value: pet.id,
                        ...(first?.id === pet.id ? { default: true } : {})
                    };
                })))
        ],
        allowedMentions: { parse: [] as const }
    };
}

export async function handlePetInteraction(interaction: Interaction): Promise<boolean> {
    if (!(interaction.isButton() || interaction.isStringSelectMenu() || interaction.isModalSubmit())) return false;
    if (!interaction.customId.startsWith(PET_PANEL_PREFIX)) return false;
    const [, action, id] = interaction.customId.split(":");
    const userId = interaction.user.id;
    const store = getPetStore();
    try {
        rejectIfRateLimited(userId, COMMAND_RATE_LIMIT_WINDOW_MS);
        if (action === "select" && interaction.isStringSelectMenu()) {
            store.select(userId, interaction.values[0]);
            await interaction.update(await workspace(userId));
            return true;
        }
        if (action === "refresh" && interaction.isButton()) {
            const pet = store.get(id);
            if (!pet || pet.userId !== userId) throw new Error("That pet is not in your sanctuary.");
            store.select(userId, pet.id);
            await interaction.update(await workspace(userId));
            return true;
        }
        if (action === "eggs" && interaction.isButton()) {
            const eggs = store.eggs(userId);
            await interaction.update(buildPetEggPicker(eggs));
            return true;
        }
        if (action === "hatch" && interaction.isStringSelectMenu()) {
            const result = store.hatch(userId, interaction.values[0]);
            const species = PET_SPECIES_BY_ID.get(result.speciesId)!;
            appendAuditEvent(result.survived ? "pet_hatched" : "pet_egg_died", {
                userId, eggId: interaction.values[0], speciesId: result.speciesId,
                petId: result.pet?.id || null
            });
            if (!result.pet) {
                await interaction.update({
                    embeds: [resultEmbed("🥀 The egg did not hatch", `The ${species.name} egg became inert. Its essence can no longer be recovered.`, false)],
                    components: []
                });
                return true;
            }
            const rendered = await renderPetCard(result.pet);
            await interaction.update({
                embeds: [resultEmbed("✨ A pet hatched!", `**${result.pet.name}** joined your sanctuary as a **${species.rarity} ${species.element}** companion.`)],
                components: [new ActionRowBuilder<ButtonBuilder>().addComponents(
                    new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}refresh:${result.pet.id}`).setLabel("Open Pet Sanctuary").setStyle(ButtonStyle.Success)
                )],
                files: [new AttachmentBuilder(rendered.buffer, { name: rendered.filename })],
                attachments: []
            });
            return true;
        }
        if (action === "breed" && interaction.isButton()) {
            breedingSelections.delete(userId);
            await interaction.update(breedPicker(store.list(userId), null));
            return true;
        }
        if (action === "breed_first" && interaction.isStringSelectMenu()) {
            const pet = store.get(interaction.values[0]);
            if (!pet || pet.userId !== userId) throw new Error("Choose one of your pets.");
            breedingSelections.set(userId, pet.id);
            await interaction.update(breedPicker(store.list(userId).filter(item => item.id !== pet.id), pet));
            return true;
        }
        if (action === "breed_second" && interaction.isStringSelectMenu()) {
            const firstId = breedingSelections.get(userId);
            if (!firstId) throw new Error("Select the first parent again.");
            const egg = store.breed(userId, firstId, interaction.values[0]);
            breedingSelections.delete(userId);
            appendAuditEvent("pet_bred", { userId, firstPetId: firstId, secondPetId: interaction.values[0], eggId: egg.id });
            await interaction.update({
                embeds: [resultEmbed("💞 Breeding complete", `A new **${PET_SPECIES_BY_ID.get(egg.speciesId)!.rarity}** egg was added to your incubator.`)],
                components: []
            });
            return true;
        }
        if (action === "sell" && interaction.isButton()) {
            const pet = store.get(id);
            if (!pet || pet.userId !== userId) throw new Error("That pet is not in your sanctuary.");
            await interaction.update({
                embeds: [new EmbedBuilder().setColor(0xef4444).setTitle(`Sell ${pet.name}?`)
                    .setDescription(`Current market valuation: **${getPetValuation(pet).toLocaleString()} FN Token$**\nThis permanently removes the pet.`)],
                components: [new ActionRowBuilder<ButtonBuilder>().addComponents(
                    new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}sell_confirm:${pet.id}`).setLabel("Confirm Sale").setStyle(ButtonStyle.Danger),
                    new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}refresh:${pet.id}`).setLabel("Cancel").setStyle(ButtonStyle.Secondary)
                )]
            });
            return true;
        }
        if (action === "sell_confirm" && interaction.isButton()) {
            const sale = sellPetForTokens(userId, id);
            await interaction.update({
                embeds: [resultEmbed("Pet sold", `You received **${sale.value.toLocaleString()} FN Token$**.`)],
                components: []
            });
            return true;
        }
        if (action === "rename" && interaction.isButton()) {
            const pet = store.get(id);
            if (!pet || pet.userId !== userId) throw new Error("That pet is not in your sanctuary.");
            await interaction.showModal(new ModalBuilder().setCustomId(`${PET_PANEL_PREFIX}rename_submit:${pet.id}`)
                .setTitle(`Rename ${pet.name}`.slice(0, 45))
                .addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(
                    new TextInputBuilder().setCustomId("name").setLabel("Pet name")
                        .setStyle(TextInputStyle.Short).setRequired(true).setMinLength(2).setMaxLength(24).setValue(pet.name)
                )));
            return true;
        }
        if (action === "rename_submit" && interaction.isModalSubmit()) {
            const pet = store.rename(userId, id, interaction.fields.getTextInputValue("name"));
            appendAuditEvent("pet_renamed", { userId, petId: pet.id, name: pet.name });
            await interaction.reply({ ...await workspace(userId), flags: MessageFlags.Ephemeral });
            return true;
        }
    } catch (error) {
        const content = `⚠️ ${error instanceof Error ? error.message : "The pet action failed."}`;
        if (interaction.replied || interaction.deferred) await interaction.followUp({ content, flags: MessageFlags.Ephemeral });
        else await interaction.reply({ content, flags: MessageFlags.Ephemeral });
        return true;
    }
    return false;
}
