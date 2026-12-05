import { randomUUID } from "node:crypto";
import { queueJsonWrite, readJsonSnapshot } from "./jsonPersistence";
import {
    PET_EGG_DROP_CHANCE, PET_EGG_HATCH_SURVIVAL, PET_SPECIES_BY_ID, canBreedPet,
    createOwnedPet, defaultPetSnapshot, getPetStage, getPetValuation, normalizePetSnapshot,
    rollPetSpecies, type OwnedPet, type PetEgg, type PetSnapshot
} from "../game/pets";

export class PetStore {
    private snapshot: PetSnapshot;

    constructor(private readonly filePath: string) {
        this.snapshot = readJsonSnapshot(filePath, raw => {
            if (!raw || typeof raw !== "object" || (raw as { schemaVersion?: unknown }).schemaVersion !== 1) return null;
            return normalizePetSnapshot(raw);
        }, defaultPetSnapshot());
    }

    private save(): void {
        queueJsonWrite(this.filePath, this.snapshot);
    }

    list(userId: string): OwnedPet[] {
        return this.snapshot.pets.filter(pet => pet.userId === userId).map(pet => structuredClone(pet));
    }

    get(petId: string): OwnedPet | null {
        const pet = this.snapshot.pets.find(item => item.id === petId);
        return pet ? structuredClone(pet) : null;
    }

    eggs(userId: string) {
        return this.snapshot.eggs.filter(egg => egg.userId === userId).map(egg => structuredClone(egg));
    }

    selected(userId: string): OwnedPet | null {
        const petId = this.snapshot.selectedPetIds[userId];
        if (!petId) return this.list(userId)[0] || null;
        return this.get(petId)?.userId === userId ? this.get(petId) : this.list(userId)[0] || null;
    }

    select(userId: string, petId: string): OwnedPet {
        const pet = this.snapshot.pets.find(item => item.id === petId && item.userId === userId);
        if (!pet) throw new Error("That pet is not in your inventory.");
        this.snapshot.selectedPetIds[userId] = pet.id;
        this.save();
        return structuredClone(pet);
    }

    maybeDropEgg(userId: string, xpDelta: number, roll: () => number = Math.random, now = Date.now()): PetEgg | null {
        if (this.eggs(userId).length >= 20 || this.list(userId).length >= 1_000) return null;
        const chance = 1 - Math.pow(1 - PET_EGG_DROP_CHANCE, Math.max(1, Math.floor(xpDelta / 100)));
        if (roll() >= chance) return null;
        const species = rollPetSpecies(roll);
        const egg = { id: randomUUID(), userId, speciesId: species.id, discoveredAt: now, generation: 0 };
        this.snapshot.eggs.push(egg);
        this.save();
        return structuredClone(egg);
    }

    hatch(userId: string, eggId: string, roll: () => number = Math.random, now = Date.now()): { pet: OwnedPet | null; speciesId: string; survived: boolean } {
        const eggIndex = this.snapshot.eggs.findIndex(egg => egg.id === eggId && egg.userId === userId);
        if (eggIndex < 0) throw new Error("That egg is no longer in your inventory.");
        const [egg] = this.snapshot.eggs.splice(eggIndex, 1);
        const survived = roll() < PET_EGG_HATCH_SURVIVAL;
        let pet: OwnedPet | null = null;
        if (survived) {
            const species = PET_SPECIES_BY_ID.get(egg.speciesId);
            if (!species) throw new Error("That egg contains an unknown species.");
            pet = createOwnedPet(userId, species, now, egg.generation || 0);
            this.snapshot.pets.push(pet);
            this.snapshot.selectedPetIds[userId] ||= pet.id;
        }
        this.save();
        return { pet: pet ? structuredClone(pet) : null, speciesId: egg.speciesId, survived };
    }

    awardPassiveXp(userId: string, amount: number): OwnedPet[] {
        const baseGain = Math.max(0, amount / 20);
        if (!baseGain) return [];
        const pets = this.snapshot.pets.filter(pet => pet.userId === userId);
        for (const pet of pets) {
            const stage = getPetStage(pet);
            const factor = stage === "baby" ? 1 : stage === "juvenile" ? 0.7 : 0.25;
            pet.xp += Math.max(0, Math.floor(baseGain * factor));
        }
        if (pets.length) this.save();
        return pets.map(pet => structuredClone(pet));
    }

    sell(userId: string, petId: string, now = Date.now()): { value: number; pet: OwnedPet } {
        const petIndex = this.snapshot.pets.findIndex(pet => pet.id === petId && pet.userId === userId);
        if (petIndex < 0) throw new Error("That pet is not in your inventory.");
        if (getPetStage(this.snapshot.pets[petIndex], now) === "baby") {
            throw new Error("Baby pets cannot be sold yet. Raise them into a juvenile first.");
        }
        const [pet] = this.snapshot.pets.splice(petIndex, 1);
        if (this.snapshot.selectedPetIds[userId] === petId) {
            const next = this.snapshot.pets.find(item => item.userId === userId);
            if (next) this.snapshot.selectedPetIds[userId] = next.id;
            else delete this.snapshot.selectedPetIds[userId];
        }
        this.save();
        return { value: getPetValuation(pet, now), pet: structuredClone(pet) };
    }

    breed(userId: string, firstId: string, secondId: string, random: () => number = Math.random, now = Date.now()): PetEgg {
        if (firstId === secondId) throw new Error("Choose two different pets.");
        const first = this.snapshot.pets.find(pet => pet.id === firstId && pet.userId === userId);
        const second = this.snapshot.pets.find(pet => pet.id === secondId && pet.userId === userId);
        if (!first || !second) throw new Error("Both breeding pets must belong to you.");
        if (!canBreedPet(first, now) || !canBreedPet(second, now)) throw new Error("Breeding pets must be at least 3 days old and rested for 2 days.");
        if (this.eggs(userId).length >= 20) throw new Error("Your egg inventory is full.");
        const species = random() < 0.5 ? PET_SPECIES_BY_ID.get(first.speciesId)! : PET_SPECIES_BY_ID.get(second.speciesId)!;
        first.bredAt = now;
        second.bredAt = now;
        const egg = {
            id: randomUUID(), userId, speciesId: species.id, discoveredAt: now,
            generation: Math.max(first.generation, second.generation) + 1
        };
        this.snapshot.eggs.push(egg);
        this.save();
        return structuredClone(egg);
    }

    rename(userId: string, petId: string, name: string): OwnedPet {
        const clean = name.trim().replace(/\s+/g, " ");
        if (clean.length < 2 || clean.length > 24) throw new Error("Pet names must be 2-24 characters.");
        const pet = this.snapshot.pets.find(item => item.id === petId && item.userId === userId);
        if (!pet) throw new Error("That pet is not in your inventory.");
        pet.name = clean;
        this.save();
        return structuredClone(pet);
    }
}
