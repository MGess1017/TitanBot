import { buildPetWorkspace } from "../../features/petPanel";
import { getPetStore } from "../core/pets";
import type { CommandHandlerMap } from "./registry";

export const petCommands: CommandHandlerMap = {
    pet: async interaction => {
        const target = interaction.options.getUser("user") || interaction.user;
        const store = getPetStore();
        const selected = store.selected(target.id);
        if (target.id !== interaction.user.id) {
            const payload = buildPetWorkspace(target.id, store.list(target.id), store.eggs(target.id), selected);
            return JSON.stringify({ ...payload, components: [], embeds: payload.embeds.map(embed => embed.toJSON()), petCardId: selected?.id || null, petOwnerId: target.id, profilePayload: true });
        }
        const payload = buildPetWorkspace(interaction.user.id, store.list(interaction.user.id), store.eggs(interaction.user.id), selected);
        return JSON.stringify({
            ...payload,
            embeds: payload.embeds.map(embed => embed.toJSON()),
            petCardId: selected?.id || null,
            petOwnerId: interaction.user.id,
            profilePayload: true
        });
    }
};
