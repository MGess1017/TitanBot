import { buildPetMutationReveal, buildPetRecoveryCenter, buildPetWorkspace } from "../../features/petPanel";
import { getPetStore } from "../core/pets";
import type { CommandHandlerMap } from "./registry";
import { isStaffMember } from "../staff/staffDesk";

export const petCommands: CommandHandlerMap = {
    pet: async interaction => {
        const target = interaction.options.getUser("user") || interaction.user;
        const store = getPetStore();
        if (interaction.options.getBoolean("recovery")) {
            if (!isStaffMember(interaction.member)) {
                throw new Error("Only authorized staff can open the Pet Recovery Center.");
            }
            const payload = buildPetRecoveryCenter(target.id, store.petAssetArchive(target.id, 25));
            return JSON.stringify({
                ...payload,
                embeds: payload.embeds.map(embed => embed.toJSON()),
                profilePayload: true
            });
        }
        const collection = target.id === interaction.user.id
            ? store.syncPetCollections(interaction.user.id)
            : { progress: store.petCollectionProgress(target.id) };
        if (target.id === interaction.user.id) {
            const pendingReveal = store.pendingMutationRevealPets(interaction.user.id, 1)[0];
            if (pendingReveal) {
                const payload = buildPetMutationReveal(pendingReveal, `pet-mutation-${pendingReveal.id}.gif`);
                return JSON.stringify({
                    ...payload,
                    embeds: payload.embeds.map(embed => embed.toJSON()),
                    mutationRevealPetId: pendingReveal.id,
                    profilePayload: true
                });
            }
        }
        const selected = store.selected(target.id);
        if (target.id !== interaction.user.id) {
            const payload = buildPetWorkspace(
                target.id,
                store.list(target.id),
                store.eggs(target.id),
                selected,
                undefined,
                store.incubator(target.id),
                store.hatcherySettings(target.id),
                collection.progress
            );
            return JSON.stringify({
                ...payload,
                components: [],
                embeds: payload.embeds.map(embed => embed.toJSON()),
                petCardId: selected?.id || null,
                petOwnerId: target.id,
                profilePayload: true
            });
        }
        const payload = buildPetWorkspace(
            interaction.user.id,
            store.list(interaction.user.id),
            store.eggs(interaction.user.id),
            selected,
            undefined,
            store.incubator(interaction.user.id),
            store.hatcherySettings(interaction.user.id),
            collection.progress
        );
        return JSON.stringify({
            ...payload,
            embeds: payload.embeds.map(embed => embed.toJSON()),
            petCardId: selected?.id || null,
            petOwnerId: interaction.user.id,
            profilePayload: true
        });
    }
};
