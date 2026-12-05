import { randomUUID } from "node:crypto";
import { queueJsonWrite, readJsonSnapshot } from "./jsonPersistence";
import {
    PET_EGG_DROP_CHANCE, PET_EGG_HATCH_SURVIVAL, PET_SPECIES_BY_ID, canBreedPet,
    breedPetGenetics, createBredPet, createOwnedPet, defaultPetSnapshot, getPetStage, getPetValuation, normalizePetSnapshot,
    PET_TRADE_EXPIRY_MS, PET_VALUE_MAX, rollPetSpecies, simulatePetBattle,
    type OwnedPet, type PetBattle, type PetEgg, type PetSnapshot, type PetTradeOffer
} from "../game/pets";
export const PET_BATTLE_COOLDOWN_MS = 60 * 60 * 1000;
export const PET_BATTLE_EXPIRY_MS = 15 * 60 * 1000;

export class PetStore {
    private snapshot: PetSnapshot;

    constructor(private readonly filePath: string) {
        this.snapshot = readJsonSnapshot(filePath, raw => {
            if (!raw || typeof raw !== "object" || ![1, 2].includes(Number((raw as { schemaVersion?: unknown }).schemaVersion))) return null;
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
            pet = egg.genetics
                ? createBredPet(userId, species, egg.genetics, egg.parentIds?.[0] || "", egg.parentIds?.[1] || "", egg.generation || 0, now)
                : createOwnedPet(userId, species, now, egg.generation || 0);
            this.snapshot.pets.push(pet);
            this.snapshot.selectedPetIds[userId] ||= pet.id;
        }
        this.save();
        return { pet: pet ? structuredClone(pet) : null, speciesId: egg.speciesId, survived };
    }

    awardPassiveXp(userId: string, amount: number, voiceMinutesDelta = 0): OwnedPet[] {
        const baseGain = Math.max(0, amount / 20);
        if (!baseGain) return [];
        const pets = this.snapshot.pets.filter(pet => pet.userId === userId);
        for (const pet of pets) {
            const stage = getPetStage(pet);
            const factor = stage === "baby" ? 1 : stage === "juvenile" ? 0.7 : 0.25;
            pet.xp += Math.max(0, Math.floor(baseGain * factor));
            if (voiceMinutesDelta > 0) pet.training.voiceXp += amount;
            else pet.training.chatXp += amount;
        }
        if (pets.length) this.save();
        return pets.map(pet => structuredClone(pet));
    }

    sell(userId: string, petId: string, now = Date.now()): { value: number; pet: OwnedPet } {
        const petIndex = this.snapshot.pets.findIndex(pet => pet.id === petId && pet.userId === userId);
        if (petIndex < 0) throw new Error("That pet is not in your inventory.");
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
        const genetics = breedPetGenetics(first, second, random);
        first.bredAt = now;
        second.bredAt = now;
        const egg = {
            id: randomUUID(), userId, speciesId: species.id, discoveredAt: now,
            generation: Math.max(first.generation, second.generation) + 1,
            parentIds: [first.id, second.id],
            genetics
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

    offerTrade(
        guildId: string,
        sellerId: string,
        buyerId: string,
        petId: string,
        price: number,
        notes = "",
        now = Date.now()
    ): PetTradeOffer {
        if (sellerId === buyerId) throw new Error("You cannot trade a pet to yourself.");
        const pet = this.snapshot.pets.find(item => item.id === petId && item.userId === sellerId);
        if (!pet) throw new Error("That pet is not in your sanctuary.");
        if (!Number.isSafeInteger(price) || price < 0 || price > PET_VALUE_MAX) {
            throw new Error(`The asking price must be between 0 and ${PET_VALUE_MAX.toLocaleString("en-US")} FN Token$.`);
        }
        if (this.snapshot.trades.some(trade => trade.status === "pending" && trade.petId === petId)) {
            throw new Error("That pet already has an active trade offer.");
        }
        const offer: PetTradeOffer = {
            id: randomUUID(), guildId, sellerId, buyerId, petId, price,
            status: "pending", createdAt: now, expiresAt: now + PET_TRADE_EXPIRY_MS,
            completedAt: null, notes: notes.trim().slice(0, 300)
        };
        this.snapshot.trades.push(offer);
        this.save();
        return structuredClone(offer);
    }

    getPetTrade(offerId: string): PetTradeOffer | null {
        const offer = this.snapshot.trades.find(item => item.id === offerId);
        return offer ? structuredClone(offer) : null;
    }

    listPetTrades(userId: string): PetTradeOffer[] {
        this.expireTrades();
        return this.snapshot.trades
            .filter(offer => offer.sellerId === userId || offer.buyerId === userId)
            .sort((a, b) => b.createdAt - a.createdAt)
            .map(offer => structuredClone(offer));
    }

    prepareTradeAcceptance(offerId: string, buyerId: string, availableTokens: number, now = Date.now()): PetTradeOffer {
        this.expireTrades(now);
        const offer = this.snapshot.trades.find(item => item.id === offerId);
        if (!offer || offer.status !== "pending" || offer.buyerId !== buyerId || offer.expiresAt <= now) {
            throw new Error("That pet offer is no longer available.");
        }
        if (!Number.isSafeInteger(availableTokens) || availableTokens < offer.price) {
            throw new Error(`You need ${offer.price.toLocaleString("en-US")} FN Token$ to accept this pet trade.`);
        }
        const pet = this.snapshot.pets.find(item => item.id === offer.petId && item.userId === offer.sellerId);
        if (!pet) {
            offer.status = "cancelled";
            offer.completedAt = now;
            this.save();
            throw new Error("The seller no longer owns that pet; the offer was cancelled.");
        }
        return structuredClone(offer);
    }

    completeTrade(offerId: string, now = Date.now()): PetTradeOffer {
        const offer = this.snapshot.trades.find(item => item.id === offerId && item.status === "pending");
        if (!offer) throw new Error("That pet trade is no longer available.");
        const pet = this.snapshot.pets.find(item => item.id === offer.petId && item.userId === offer.sellerId);
        if (!pet) {
            offer.status = "cancelled";
            offer.completedAt = now;
            this.save();
            throw new Error("The seller no longer owns that pet.");
        }
        pet.userId = offer.buyerId;
        pet.battleCooldownUntil = Math.max(pet.battleCooldownUntil, now + 10 * 60_000);
        offer.status = "completed";
        offer.completedAt = now;
        if (this.snapshot.selectedPetIds[offer.sellerId] === pet.id) {
            delete this.snapshot.selectedPetIds[offer.sellerId];
        }
        this.snapshot.selectedPetIds[offer.buyerId] ||= pet.id;
        this.save();
        return structuredClone(offer);
    }

    declineTrade(offerId: string, userId: string, now = Date.now()): PetTradeOffer {
        this.expireTrades(now);
        const offer = this.snapshot.trades.find(item => item.id === offerId && item.status === "pending");
        if (!offer || (offer.buyerId !== userId && offer.sellerId !== userId)) {
            throw new Error("That pet offer is no longer available to you.");
        }
        offer.status = offer.sellerId === userId ? "cancelled" : "declined";
        offer.completedAt = now;
        this.save();
        return structuredClone(offer);
    }

    expireTrades(now = Date.now()): number {
        let expired = 0;
        for (const offer of this.snapshot.trades) {
            if (offer.status === "pending" && offer.expiresAt <= now) {
                offer.status = "expired";
                offer.completedAt = now;
                expired++;
            }
        }
        if (expired) this.save();
        return expired;
    }

    listBattles(userId: string): PetBattle[] {
        this.expireBattles();
        return this.snapshot.battles.filter(battle =>
            battle.challengerId === userId || battle.defenderId === userId)
            .sort((a, b) => b.createdAt - a.createdAt).map(battle => structuredClone(battle));
    }

    challenge(
        guildId: string,
        challengerId: string,
        challengerPetId: string,
        defenderId: string,
        now = Date.now()
    ): PetBattle {
        if (challengerId === defenderId) throw new Error("A pet cannot challenge itself.");
        this.expireBattles(now);
        const pet = this.snapshot.pets.find(item => item.id === challengerPetId && item.userId === challengerId);
        if (!pet) throw new Error("Choose one of your own pets.");
        if (getPetStage(pet, now) === "baby") throw new Error("Baby pets cannot enter battles. Raise them to juvenile first.");
        if (pet.battleCooldownUntil > now) throw new Error(`That pet can battle again <t:${Math.floor(pet.battleCooldownUntil / 1000)}:R>.`);
        const defenderPet = this.selected(defenderId);
        if (!defenderPet) throw new Error("That player has no selected pet.");
        if (getPetStage(defenderPet, now) === "baby") throw new Error("That player's selected pet is still a baby.");
        if (this.snapshot.battles.some(battle => battle.status === "pending"
            && ((battle.challengerId === challengerId && battle.defenderId === defenderId)
                || (battle.challengerId === defenderId && battle.defenderId === challengerId)))) {
            throw new Error("A battle challenge already exists between these players.");
        }
        const battle: PetBattle = {
            id: randomUUID(), guildId, challengerId, defenderId, challengerPetId,
            defenderPetId: defenderPet.id, status: "pending", createdAt: now,
            expiresAt: now + PET_BATTLE_EXPIRY_MS, completedAt: null,
            winnerUserId: null, winnerPetId: null, log: [],
            rewardXp: { winner: 500, loser: 150 }
        };
        this.snapshot.battles.push(battle);
        this.save();
        return structuredClone(battle);
    }

    declineBattle(battleId: string, defenderId: string, now = Date.now()): PetBattle {
        const battle = this.snapshot.battles.find(item => item.id === battleId);
        if (!battle || battle.defenderId !== defenderId || battle.status !== "pending" || battle.expiresAt <= now) {
            throw new Error("That battle challenge is no longer available.");
        }
        battle.status = "declined";
        battle.completedAt = now;
        this.save();
        return structuredClone(battle);
    }

    acceptBattle(battleId: string, defenderId: string, random: () => number = Math.random, now = Date.now()): PetBattle {
        const battle = this.snapshot.battles.find(item => item.id === battleId);
        if (!battle || battle.defenderId !== defenderId || battle.status !== "pending" || battle.expiresAt <= now) {
            throw new Error("That battle challenge is stale or already resolved.");
        }
        const challenger = this.snapshot.pets.find(pet => pet.id === battle.challengerPetId && pet.userId === battle.challengerId);
        const defender = this.snapshot.pets.find(pet => pet.id === battle.defenderPetId && pet.userId === defenderId);
        if (!challenger || !defender) throw new Error("One of the challenged pets is no longer available.");
        if (challenger.battleCooldownUntil > now || defender.battleCooldownUntil > now) {
            throw new Error("One of the pets is still cooling down.");
        }
        if (getPetStage(challenger, now) === "baby" || getPetStage(defender, now) === "baby") {
            throw new Error("Baby pets cannot battle.");
        }
        const result = simulatePetBattle(challenger, defender, random, now);
        challenger.battleCooldownUntil = now + PET_BATTLE_COOLDOWN_MS;
        defender.battleCooldownUntil = now + PET_BATTLE_COOLDOWN_MS;
        challenger.training.battles++;
        defender.training.battles++;
        const winner = result.winner === challenger ? challenger : defender;
        const loser = result.winner === challenger ? defender : challenger;
        winner.training.wins++;
        winner.xp += battle.rewardXp.winner;
        loser.xp += battle.rewardXp.loser;
        battle.status = "completed";
        battle.completedAt = now;
        battle.winnerUserId = winner.userId;
        battle.winnerPetId = winner.id;
        battle.log = result.log;
        this.save();
        return structuredClone(battle);
    }

    expireBattles(now = Date.now()): number {
        let expired = 0;
        for (const battle of this.snapshot.battles) {
            if (battle.status === "pending" && battle.expiresAt <= now) {
                battle.status = "expired";
                battle.completedAt = now;
                expired++;
            }
        }
        if (expired) this.save();
        return expired;
    }
}
