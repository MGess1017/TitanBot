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
import { acceptPetTrade, getPetStore, sellPetForTokens } from "../core/pets";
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

function battleChallengeModal(pet: OwnedPet): ModalBuilder {
    return new ModalBuilder().setCustomId(`${PET_PANEL_PREFIX}battle_submit:${pet.id}`).setTitle(`Challenge with ${pet.name}`.slice(0, 45))
        .addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(
            new TextInputBuilder().setCustomId("target_id").setLabel("Opponent Discord user ID")
                .setStyle(TextInputStyle.Short).setRequired(true).setMinLength(17).setMaxLength(21)
        ));
}

function petTradeModal(pet: OwnedPet): ModalBuilder {
    return new ModalBuilder().setCustomId(`${PET_PANEL_PREFIX}trade_submit:${pet.id}`).setTitle(`Trade ${pet.name}`.slice(0, 45))
        .addComponents(
            new ActionRowBuilder<TextInputBuilder>().addComponents(
                new TextInputBuilder().setCustomId("buyer_id").setLabel("Buyer Discord user ID")
                    .setStyle(TextInputStyle.Short).setRequired(true).setMinLength(17).setMaxLength(21)
            ),
            new ActionRowBuilder<TextInputBuilder>().addComponents(
                new TextInputBuilder().setCustomId("price").setLabel("Asking price in FN Token$ (0 = gift)")
                    .setStyle(TextInputStyle.Short).setRequired(true).setMinLength(1).setMaxLength(13)
            ),
            new ActionRowBuilder<TextInputBuilder>().addComponents(
                new TextInputBuilder().setCustomId("notes").setLabel("Trade note")
                    .setStyle(TextInputStyle.Short).setRequired(false).setMaxLength(300)
            )
        );
}

function petBattleResultEmbed(userPetName: string, opponentPetName: string, won: boolean, log: string[]): EmbedBuilder {
    return new EmbedBuilder()
        .setColor(won ? 0x22c55e : 0xef4444)
        .setTitle(won ? "⚔️ Pet Battle Victory" : "🩹 Pet Battle Defeat")
        .setDescription(`**${userPetName}** vs **${opponentPetName}**\n${won ? "Victory" : "Defeat"} recorded. Owner activity and inherited genetics determined the result.\n\n${log.slice(-8).join("\n")}`.slice(0, 4096))
        .setFooter({ text: won ? "Winner +500 pet XP • loser +150 pet XP" : "Owner bond training continues through chat and voice" })
        .setTimestamp();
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
        if (action === "battle" && interaction.isButton()) {
            const pet = store.selected(userId);
            if (!pet) throw new Error("Select a pet before issuing a challenge.");
            await interaction.showModal(battleChallengeModal(pet));
            return true;
        }
        if (action === "trade" && interaction.isButton()) {
            const pet = store.get(id);
            if (!pet || pet.userId !== userId) throw new Error("That pet is not yours to trade.");
            await interaction.showModal(petTradeModal(pet));
            return true;
        }
        if (action === "trade_submit" && interaction.isModalSubmit()) {
            if (!interaction.guild) throw new Error("Pet trades are server-only.");
            const pet = store.get(id);
            if (!pet || pet.userId !== userId) throw new Error("That pet is not yours to trade.");
            const buyerId = interaction.fields.getTextInputValue("buyer_id").trim();
            const priceRaw = interaction.fields.getTextInputValue("price").trim();
            if (!/^\d{17,21}$/.test(buyerId)) throw new Error("Enter a valid buyer Discord user ID.");
            if (!/^\d+$/.test(priceRaw)) throw new Error("Enter a whole-token asking price, or 0 for a gift.");
            const buyer = await interaction.guild.members.fetch(buyerId).catch(() => null);
            if (!buyer) throw new Error("That buyer is not currently in this server.");
            const offer = store.offerTrade(
                interaction.guild.id, userId, buyerId, pet.id, Number(priceRaw),
                interaction.fields.getTextInputValue("notes")
            );
            await buyer.send({
                embeds: [new EmbedBuilder().setColor(0xf59e0b).setTitle("🤝 Pet Trade Offer")
                    .setDescription([
                        `<@${userId}> is offering **${pet.name}**.`,
                        `Asking price: **${offer.price.toLocaleString()} FN Token$**`,
                        `Current valuation: **${getPetValuation(pet).toLocaleString()} FN Token$**`,
                        offer.notes ? `Note: ${offer.notes}` : ""
                    ].filter(Boolean).join("\n"))],
                components: [new ActionRowBuilder<ButtonBuilder>().addComponents(
                    new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}trade_accept:${offer.id}`)
                        .setLabel(`Accept ${offer.price ? `${offer.price.toLocaleString()} Token$` : "Gift"}`).setStyle(ButtonStyle.Success),
                    new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}trade_decline:${offer.id}`).setLabel("Decline").setStyle(ButtonStyle.Danger)
                )],
                allowedMentions: { parse: [] }
            }).catch(() => {
                store.declineTrade(offer.id, userId);
                throw new Error("The buyer has DMs closed. The trade was cancelled.");
            });
            appendAuditEvent("pet_trade_offered", {
                tradeId: offer.id, sellerId: userId, buyerId, petId: pet.id, price: offer.price
            });
            await interaction.reply({
                content: `Pet trade sent to <@${buyerId}>. It expires in 30 minutes.`,
                flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] }
            });
            return true;
        }
        if ((action === "trade_accept" || action === "trade_decline") && interaction.isButton()) {
            const trade = action === "trade_accept" ? acceptPetTrade(id, userId) : store.declineTrade(id, userId);
            if (action === "trade_accept") {
                const pet = store.get(trade.petId)!;
                await interaction.update({
                    embeds: [resultEmbed("Trade completed", `**${pet.name}** moved to your sanctuary for **${trade.price.toLocaleString()} FN Token$**.`)],
                    components: []
                });
                const seller = await interaction.client.users.fetch(trade.sellerId).catch(() => null);
                if (seller) await seller.send({
                    content: `<@${trade.buyerId}> accepted your pet trade. You received **${trade.price.toLocaleString()} FN Token$**.`,
                    allowedMentions: { parse: [] }
                }).catch(() => undefined);
            } else {
                await interaction.update({ content: "Pet trade declined.", embeds: [], components: [] });
            }
            return true;
        }
        if (action === "battle_submit" && interaction.isModalSubmit()) {
            if (!interaction.guild) throw new Error("Pet battles are available only inside a server.");
            const challenger = store.get(id);
            const targetId = interaction.fields.getTextInputValue("target_id").trim();
            if (!challenger || challenger.userId !== userId) throw new Error("That challenger pet is unavailable.");
            if (!/^\d{17,21}$/.test(targetId)) throw new Error("Enter a valid Discord user ID.");
            const member = await interaction.guild.members.fetch(targetId).catch(() => null);
            if (!member) throw new Error("That opponent is not currently in this server.");
            const battle = store.challenge(interaction.guild.id, userId, challenger.id, targetId);
            const opponent = store.get(battle.defenderPetId!);
            await member.send({
                embeds: [new EmbedBuilder()
                    .setColor(0xef4444)
                    .setTitle("⚔️ Pet Battle Challenge")
                    .setDescription(`<@${userId}> challenges **${opponent?.name || "your selected pet"}** with **${challenger.name}**.\nAccept within 15 minutes.`)],
                components: [new ActionRowBuilder<ButtonBuilder>().addComponents(
                    new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}battle_accept:${battle.id}`).setLabel("Accept Battle").setStyle(ButtonStyle.Success),
                    new ButtonBuilder().setCustomId(`${PET_PANEL_PREFIX}battle_decline:${battle.id}`).setLabel("Decline").setStyle(ButtonStyle.Danger)
                )],
                allowedMentions: { parse: [] }
            }).catch(async () => {
                store.declineBattle(battle.id, targetId);
                throw new Error("The opponent has DMs closed, so the challenge could not be delivered.");
            });
            appendAuditEvent("pet_battle_challenged", {
                battleId: battle.id, guildId: battle.guildId, challengerId: userId,
                defenderId: targetId, challengerPetId: challenger.id, defenderPetId: battle.defenderPetId
            });
            await interaction.reply({ content: `Battle challenge sent to <@${targetId}>. It expires in 15 minutes.`, flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });
            return true;
        }
        if ((action === "battle_accept" || action === "battle_decline") && interaction.isButton()) {
            const battle = action === "battle_accept"
                ? store.acceptBattle(id, userId)
                : store.declineBattle(id, userId);
            appendAuditEvent(action === "battle_accept" ? "pet_battle_completed" : "pet_battle_declined", {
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
            const defenderPet = store.get(battle.defenderPetId!)!;
            const challengerPet = store.get(battle.challengerPetId)!;
            const defenderWon = battle.winnerUserId === userId;
            await interaction.update({
                embeds: [petBattleResultEmbed(defenderPet.name, challengerPet.name, defenderWon, battle.log)],
                components: []
            });
            const challenger = await interaction.client.users.fetch(battle.challengerId).catch(() => null);
            if (challenger) {
                await challenger.send({
                    embeds: [petBattleResultEmbed(
                        challengerPet.name, defenderPet.name, battle.winnerUserId === battle.challengerId, battle.log
                    )],
                    allowedMentions: { parse: [] }
                }).catch(() => undefined);
            }
            return true;
        }
        if (action === "history" && interaction.isButton()) {
            const history = store.listBattles(userId).slice(0, 12);
            const trades = store.listPetTrades(userId).slice(0, 12);
            await interaction.reply({
                embeds: [new EmbedBuilder().setColor(0x3b82f6).setTitle("⚔️ Pet Battle History")
                    .setDescription(history.length ? history.map(battle =>
                        `${battle.status === "completed" ? (battle.winnerUserId === userId ? "🏆 Victory" : "💔 Defeat") : battle.status.toUpperCase()} — <t:${Math.floor(battle.createdAt / 1000)}:R> — <@${battle.challengerId === userId ? battle.defenderId : battle.challengerId}>`).join("\n")
                        : "No pet battles yet.")
                    .addFields({
                        name: "Pet Trade History",
                        value: trades.length ? trades.map(trade =>
                            `${trade.status.toUpperCase()} — ${trade.price.toLocaleString()} FN Token$ — <@${trade.sellerId === userId ? trade.buyerId : trade.sellerId}> — <t:${Math.floor(trade.createdAt / 1000)}:R>`
                        ).join("\n").slice(0, 1024) : "No pet trades yet.",
                        inline: false
                    })],
                flags: MessageFlags.Ephemeral,
                allowedMentions: { parse: [] }
            });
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
