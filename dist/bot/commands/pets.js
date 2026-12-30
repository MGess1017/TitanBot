"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.petCommands = void 0;
const petPanel_1 = require("../../features/petPanel");
const pets_1 = require("../core/pets");
const staffDesk_1 = require("../staff/staffDesk");
exports.petCommands = {
    pet: async (interaction) => {
        const target = interaction.options.getUser("user") || interaction.user;
        const store = (0, pets_1.getPetStore)();
        if (interaction.options.getBoolean("recovery")) {
            if (!(0, staffDesk_1.isStaffMember)(interaction.member)) {
                throw new Error("Only authorized staff can open the Pet Recovery Center.");
            }
            const payload = (0, petPanel_1.buildPetRecoveryCenter)(target.id, store.petAssetArchive(target.id, 25));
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
                const payload = (0, petPanel_1.buildPetMutationReveal)(pendingReveal, `pet-mutation-${pendingReveal.id}.gif`);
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
            const payload = (0, petPanel_1.buildPetWorkspace)(target.id, store.list(target.id), store.eggs(target.id), selected, undefined, store.incubator(target.id), store.hatcherySettings(target.id), collection.progress);
            return JSON.stringify({
                ...payload,
                components: [],
                embeds: payload.embeds.map(embed => embed.toJSON()),
                petCardId: selected?.id || null,
                petOwnerId: target.id,
                profilePayload: true
            });
        }
        const payload = (0, petPanel_1.buildPetWorkspace)(interaction.user.id, store.list(interaction.user.id), store.eggs(interaction.user.id), selected, undefined, store.incubator(interaction.user.id), store.hatcherySettings(interaction.user.id), collection.progress);
        return JSON.stringify({
            ...payload,
            embeds: payload.embeds.map(embed => embed.toJSON()),
            petCardId: selected?.id || null,
            petOwnerId: interaction.user.id,
            profilePayload: true
        });
    }
};
