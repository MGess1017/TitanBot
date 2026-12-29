import { EmbedBuilder } from "discord.js";
import { flushJsonWrite, queueJsonWrite, readJsonSnapshot } from "../runtime/jsonPersistence";

export const CLAN_XP_REQUIREMENT = 1_000_000;
export const CLAN_TAG_PATTERN = /^[A-Z0-9]{2,5}$/;
export const CLAN_HEX_COLOR_PATTERN = /^#[0-9A-F]{6}$/;

export type ClanJoinPolicy = "open" | "invite" | "application";
export type ClanApplication = { userId: string; message: string; at: number };
export type Clan = {
    id: string;
    guildId: string;
    name: string;
    tag: string;
    description: string;
    motto: string;
    badge: string;
    color: string;
    joinPolicy: ClanJoinPolicy;
    leaderId: string;
    seniorOfficerIds: string[];
    officerIds: string[];
    memberIds: string[];
    invitedUserIds: string[];
    bannedUserIds: string[];
    applications: ClanApplication[];
    hiddenBadgeUserIds: string[];
    announcementChannelId: string | null;
    voiceChannelId: string | null;
    seasonKey: string;
    xpBaselines: Record<string, { seasonKey: string; xp: number }>;
    achievementIds: string[];
    createdAt: number;
    updatedAt: number;
};

type ClanSnapshot = { schemaVersion: 1; clans: Record<string, Clan> };
export type ClanCustomization = Pick<Clan, "name" | "tag" | "description" | "motto" | "badge" | "color" | "joinPolicy">;

function record(value: unknown): Record<string, unknown> | null {
    return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function strings(value: unknown): string[] {
    return Array.isArray(value) ? [...new Set(value.filter((item): item is string => typeof item === "string" && /^\d{17,21}$/.test(item)))] : [];
}

function parseApplications(value: unknown): ClanApplication[] {
    return Array.isArray(value) ? value.flatMap(item => {
        const entry = record(item);
        if (!entry || typeof entry.userId !== "string" || !/^\d{17,21}$/.test(entry.userId)) return [];
        return [{
            userId: entry.userId,
            message: typeof entry.message === "string" ? entry.message.slice(0, 500) : "",
            at: Number.isSafeInteger(entry.at) ? Number(entry.at) : Date.now()
        }];
    }) : [];
}

export function currentClanSeason(now = Date.now()): string {
    const date = new Date(now);
    return `${date.getUTCFullYear()}-Q${Math.floor(date.getUTCMonth() / 3) + 1}`;
}

function parseClan(raw: unknown): Clan | null {
    const value = record(raw);
    if (!value || typeof value.id !== "string" || typeof value.guildId !== "string"
        || typeof value.leaderId !== "string" || typeof value.name !== "string") return null;
    const memberIds = strings(value.memberIds);
    if (!memberIds.includes(value.leaderId)) memberIds.unshift(value.leaderId);
    const color = typeof value.color === "string" && CLAN_HEX_COLOR_PATTERN.test(value.color.toUpperCase())
        ? value.color.toUpperCase() : "#8B5CF6";
    return {
        id: value.id,
        guildId: value.guildId,
        name: value.name.slice(0, 40),
        tag: typeof value.tag === "string" && CLAN_TAG_PATTERN.test(value.tag) ? value.tag : "CLAN",
        description: typeof value.description === "string" ? value.description.slice(0, 500) : "",
        motto: typeof value.motto === "string" ? value.motto.slice(0, 100) : "",
        badge: typeof value.badge === "string" ? value.badge.slice(0, 12) : "◆",
        color,
        joinPolicy: value.joinPolicy === "invite" || value.joinPolicy === "application" ? value.joinPolicy : "open",
        leaderId: value.leaderId,
        seniorOfficerIds: strings(value.seniorOfficerIds).filter(id => memberIds.includes(id) && id !== value.leaderId),
        officerIds: strings(value.officerIds).filter(id => memberIds.includes(id) && id !== value.leaderId),
        memberIds,
        invitedUserIds: strings(value.invitedUserIds),
        bannedUserIds: strings(value.bannedUserIds),
        applications: parseApplications(value.applications),
        hiddenBadgeUserIds: strings(value.hiddenBadgeUserIds),
        announcementChannelId: typeof value.announcementChannelId === "string" ? value.announcementChannelId : null,
        voiceChannelId: typeof value.voiceChannelId === "string" ? value.voiceChannelId : null,
        seasonKey: typeof value.seasonKey === "string" ? value.seasonKey : currentClanSeason(),
        xpBaselines: parseXpBaselines(value.xpBaselines),
        achievementIds: Array.isArray(value.achievementIds)
            ? [...new Set(value.achievementIds.filter((id): id is string => typeof id === "string"))].slice(0, 100)
            : [],
        createdAt: typeof value.createdAt === "number" ? value.createdAt : Date.now(),
        updatedAt: typeof value.updatedAt === "number" ? value.updatedAt : Date.now()
    };
}

function parseSnapshot(raw: unknown): ClanSnapshot | null {
    const value = record(raw);
    if (!value || value.schemaVersion !== 1 || !record(value.clans)) return null;
    const clans: Record<string, Clan> = {};
    for (const [id, candidate] of Object.entries(record(value.clans)!)) {
        const clan = parseClan(candidate);
        if (clan) clans[id] = clan;
    }
    return { schemaVersion: 1, clans };
}

export function validateClanCustomization(input: ClanCustomization): ClanCustomization {
    const name = input.name.trim().replace(/\s+/g, " ");
    const tag = input.tag.trim().toUpperCase();
    const description = input.description.trim();
    const motto = input.motto.trim();
    const badge = input.badge.trim();
    const color = input.color.trim().toUpperCase();
    if (name.length < 3 || name.length > 40) throw new Error("Clan name must be 3-40 characters.");
    if (!CLAN_TAG_PATTERN.test(tag)) throw new Error("Clan tag must use 2-5 uppercase letters or numbers.");
    if (description.length > 500) throw new Error("Clan description must be 500 characters or fewer.");
    if (motto.length > 100) throw new Error("Clan motto must be 100 characters or fewer.");
    if (!badge || badge.length > 12) throw new Error("Clan badge must be 1-12 characters.");
    if (!CLAN_HEX_COLOR_PATTERN.test(color)) throw new Error("Clan color must be a hex value such as #8B5CF6.");
    if (!["open", "invite", "application"].includes(input.joinPolicy)) throw new Error("Choose open, invite, or application for join policy.");
    return { name, tag, description, motto, badge, color, joinPolicy: input.joinPolicy };
}

export class ClanStore {
    private snapshot: ClanSnapshot;
    private revision = 0;

    constructor(private readonly filePath: string) {
        this.snapshot = readJsonSnapshot(filePath, parseSnapshot, { schemaVersion: 1, clans: {} });
    }

    private save(): void {
        queueJsonWrite(this.filePath, this.snapshot);
        this.revision++;
    }

    async flushStable(): Promise<number> {
        for (let attempt = 0; attempt < 3; attempt++) {
            const revision = this.revision;
            await flushJsonWrite(this.filePath);
            if (revision === this.revision) return revision;
        }
        throw new Error("Clan data is changing. Please retry shortly.");
    }

    isRevision(revision: number): boolean {
        return revision === this.revision;
    }

    private requireClan(clanId: string): Clan {
        const clan = this.snapshot.clans[clanId];
        if (!clan) throw new Error("That clan no longer exists.");
        return clan;
    }

    list(guildId: string): Clan[] {
        return Object.values(this.snapshot.clans)
            .filter(clan => clan.guildId === guildId)
            .sort((a, b) => b.updatedAt - a.updatedAt)
            .map(clan => structuredClone(clan));
    }

    get(clanId: string): Clan | null {
        const clan = this.snapshot.clans[clanId];
        return clan ? structuredClone(clan) : null;
    }

    forUser(guildId: string, userId: string): Clan | null {
        const clan = this.list(guildId).find(entry => entry.memberIds.includes(userId));
        return clan || null;
    }

    create(guildId: string, leaderId: string, input: ClanCustomization, id: string, now = Date.now(), leaderXp = 0): Clan {
        if (this.forUser(guildId, leaderId)) throw new Error("Leave your current clan before creating another.");
        const details = validateClanCustomization(input);
        if (this.list(guildId).some(clan => clan.tag === details.tag || clan.name.toLowerCase() === details.name.toLowerCase())) {
            throw new Error("A clan with that name or tag already exists.");
        }
        const clan: Clan = {
            ...details,
            id,
            guildId,
            leaderId,
            seniorOfficerIds: [],
            officerIds: [],
            memberIds: [leaderId],
            invitedUserIds: [],
            bannedUserIds: [],
            applications: [],
            hiddenBadgeUserIds: [],
            announcementChannelId: null,
            voiceChannelId: null,
            seasonKey: currentClanSeason(now),
            xpBaselines: { [leaderId]: { seasonKey: currentClanSeason(now), xp: Math.max(0, Math.floor(leaderXp)) } },
            achievementIds: [],
            createdAt: now,
            updatedAt: now
        };
        this.snapshot.clans[id] = clan;
        this.save();
        return structuredClone(clan);
    }

    update(clanId: string, actorId: string, input: ClanCustomization): Clan {
        const clan = this.requireClan(clanId);
        if (clan.leaderId !== actorId) throw new Error("Only the clan leader can customize this clan.");
        const details = validateClanCustomization(input);
        if (this.list(clan.guildId).some(other => other.id !== clanId
            && (other.tag === details.tag || other.name.toLowerCase() === details.name.toLowerCase()))) {
            throw new Error("A clan with that name or tag already exists.");
        }
        Object.assign(clan, details, { updatedAt: Date.now() });
        this.save();
        return structuredClone(clan);
    }

    join(clanId: string, userId: string, currentXp = 0): Clan {
        const clan = this.requireClan(clanId);
        if (clan.memberIds.includes(userId)) throw new Error("You already belong to this clan.");
        if (clan.bannedUserIds.includes(userId)) throw new Error("You are banned from this clan.");
        if (this.forUser(clan.guildId, userId)) throw new Error("Leave your current clan before joining another.");
        if (clan.joinPolicy === "application") throw new Error("Submit a recruitment application for this clan.");
        if (clan.joinPolicy === "invite" && !clan.invitedUserIds.includes(userId)) {
            throw new Error("This clan is invite-only. Ask its leader or an officer for an invitation.");
        }
        clan.memberIds.push(userId);
        clan.invitedUserIds = clan.invitedUserIds.filter(id => id !== userId);
        clan.hiddenBadgeUserIds = clan.hiddenBadgeUserIds.filter(id => id !== userId);
        clan.applications = clan.applications.filter(application => application.userId !== userId);
        clan.xpBaselines[userId] = { seasonKey: currentClanSeason(), xp: Math.max(0, Math.floor(currentXp)) };
        clan.updatedAt = Date.now();
        this.save();
        return structuredClone(clan);
    }

    leave(clanId: string, userId: string): void {
        const clan = this.requireClan(clanId);
        if (!clan.memberIds.includes(userId)) throw new Error("You are not a member of this clan.");
        if (clan.leaderId === userId && clan.memberIds.length > 1) {
            throw new Error("Transfer leadership before leaving, or remove every other member first.");
        }
        clan.memberIds = clan.memberIds.filter(id => id !== userId);
        clan.officerIds = clan.officerIds.filter(id => id !== userId);
        clan.seniorOfficerIds = clan.seniorOfficerIds.filter(id => id !== userId);
        clan.hiddenBadgeUserIds = clan.hiddenBadgeUserIds.filter(id => id !== userId);
        delete clan.xpBaselines[userId];
        clan.updatedAt = Date.now();
        if (clan.leaderId === userId) delete this.snapshot.clans[clanId];
        this.save();
    }

    invite(clanId: string, actorId: string, userId: string): Clan {
        const clan = this.requireClan(clanId);
        if (!this.isOfficer(clan, actorId)) throw new Error("Only the leader or an officer can invite members.");
        if (clan.memberIds.includes(userId)) throw new Error("That member already belongs to this clan.");
        clan.invitedUserIds = [...new Set([...clan.invitedUserIds, userId])];
        clan.updatedAt = Date.now();
        this.save();
        return structuredClone(clan);
    }

    isOfficer(clan: Clan, actorId: string): boolean {
        return clan.leaderId === actorId || clan.seniorOfficerIds.includes(actorId) || clan.officerIds.includes(actorId);
    }

    isSeniorOfficer(clan: Clan, actorId: string): boolean {
        return clan.leaderId === actorId || clan.seniorOfficerIds.includes(actorId);
    }

    setOfficer(clanId: string, actorId: string, memberId: string, officer: boolean): Clan {
        const clan = this.requireClan(clanId);
        if (clan.leaderId !== actorId) throw new Error("Only the clan leader can appoint officers.");
        if (!clan.memberIds.includes(memberId) || memberId === clan.leaderId) throw new Error("Choose another clan member.");
        clan.officerIds = officer
            ? [...new Set([...clan.officerIds, memberId])]
            : clan.officerIds.filter(id => id !== memberId);
        if (!officer) clan.seniorOfficerIds = clan.seniorOfficerIds.filter(id => id !== memberId);
        clan.updatedAt = Date.now();
        this.save();
        return structuredClone(clan);
    }

    setMemberBadge(clanId: string, actorId: string, memberId: string, visible: boolean): Clan {
        const clan = this.requireClan(clanId);
        if (clan.leaderId !== actorId) throw new Error("Only the clan leader can remove or restore member badges.");
        if (!clan.memberIds.includes(memberId)) throw new Error("That user is not in this clan.");
        clan.hiddenBadgeUserIds = visible
            ? clan.hiddenBadgeUserIds.filter(id => id !== memberId)
            : [...new Set([...clan.hiddenBadgeUserIds, memberId])];
        clan.updatedAt = Date.now();
        this.save();
        return structuredClone(clan);
    }

    removeMember(clanId: string, actorId: string, memberId: string): Clan {
        const clan = this.requireClan(clanId);
        if (!this.isOfficer(clan, actorId)) throw new Error("Only the leader or an officer can remove members.");
        if (memberId === clan.leaderId) throw new Error("The clan leader cannot be removed.");
        if (clan.officerIds.includes(memberId) && actorId !== clan.leaderId) throw new Error("Only the leader can remove another officer.");
        clan.memberIds = clan.memberIds.filter(id => id !== memberId);
        clan.officerIds = clan.officerIds.filter(id => id !== memberId);
        clan.seniorOfficerIds = clan.seniorOfficerIds.filter(id => id !== memberId);
        clan.hiddenBadgeUserIds = clan.hiddenBadgeUserIds.filter(id => id !== memberId);
        delete clan.xpBaselines[memberId];
        clan.updatedAt = Date.now();
        this.save();
        return structuredClone(clan);
    }

    transfer(clanId: string, actorId: string, memberId: string): Clan {
        const clan = this.requireClan(clanId);
        if (clan.leaderId !== actorId) throw new Error("Only the current leader can transfer leadership.");
        if (!clan.memberIds.includes(memberId) || memberId === actorId) throw new Error("Choose another clan member.");
        clan.officerIds = [...new Set([...clan.officerIds, actorId])].filter(id => id !== memberId);
        clan.seniorOfficerIds = [...new Set([...clan.seniorOfficerIds, actorId])].filter(id => id !== memberId);
        clan.leaderId = memberId;
        clan.updatedAt = Date.now();
        this.save();
        return structuredClone(clan);
    }

    disband(clanId: string, actorId: string): void {
        const clan = this.requireClan(clanId);
        if (clan.leaderId !== actorId) throw new Error("Only the clan leader can disband this clan.");
        delete this.snapshot.clans[clanId];
        this.save();
    }

    setSeniorOfficer(clanId: string, actorId: string, memberId: string, enabled: boolean): Clan {
        const clan = this.requireClan(clanId);
        if (clan.leaderId !== actorId) throw new Error("Only the clan leader can appoint senior officers.");
        if (!clan.memberIds.includes(memberId) || memberId === clan.leaderId) throw new Error("Choose another clan member.");
        clan.officerIds = [...new Set([...clan.officerIds, memberId])];
        clan.seniorOfficerIds = enabled
            ? [...new Set([...clan.seniorOfficerIds, memberId])]
            : clan.seniorOfficerIds.filter(id => id !== memberId);
        clan.updatedAt = Date.now();
        this.save();
        return structuredClone(clan);
    }

    ban(clanId: string, actorId: string, memberId: string): Clan {
        const clan = this.requireClan(clanId);
        if (!this.isSeniorOfficer(clan, actorId)) throw new Error("Only the leader or a senior officer can ban members.");
        if (memberId === clan.leaderId || (clan.seniorOfficerIds.includes(memberId) && actorId !== clan.leaderId)) {
            throw new Error("Protected clan leadership cannot be banned by this rank.");
        }
        if (clan.officerIds.includes(memberId) && actorId !== clan.leaderId) throw new Error("Only the leader can ban an officer.");
        clan.memberIds = clan.memberIds.filter(id => id !== memberId);
        clan.officerIds = clan.officerIds.filter(id => id !== memberId);
        clan.seniorOfficerIds = clan.seniorOfficerIds.filter(id => id !== memberId);
        clan.applications = clan.applications.filter(application => application.userId !== memberId);
        clan.bannedUserIds = [...new Set([...clan.bannedUserIds, memberId])];
        delete clan.xpBaselines[memberId];
        clan.updatedAt = Date.now();
        this.save();
        return structuredClone(clan);
    }

    unban(clanId: string, actorId: string, memberId: string): Clan {
        const clan = this.requireClan(clanId);
        if (clan.leaderId !== actorId) throw new Error("Only the clan leader can unban players.");
        clan.bannedUserIds = clan.bannedUserIds.filter(id => id !== memberId);
        clan.updatedAt = Date.now();
        this.save();
        return structuredClone(clan);
    }

    apply(clanId: string, userId: string, message: string): Clan {
        const clan = this.requireClan(clanId);
        if (clan.joinPolicy !== "application") throw new Error("This clan does not accept recruitment applications.");
        if (clan.bannedUserIds.includes(userId)) throw new Error("You are banned from this clan.");
        if (clan.memberIds.includes(userId)) throw new Error("You already belong to this clan.");
        if (this.forUser(clan.guildId, userId)) throw new Error("Leave your current clan before applying to another.");
        if (clan.applications.some(application => application.userId === userId)) throw new Error("You already have a pending application.");
        clan.applications.push({ userId, message: message.trim().slice(0, 500), at: Date.now() });
        clan.updatedAt = Date.now();
        this.save();
        return structuredClone(clan);
    }

    reviewApplication(clanId: string, actorId: string, userId: string, approved: boolean, currentXp = 0): Clan {
        const clan = this.requireClan(clanId);
        if (!this.isSeniorOfficer(clan, actorId)) throw new Error("Only the leader or a senior officer can review applications.");
        const application = clan.applications.find(item => item.userId === userId);
        if (!application) throw new Error("That application is no longer pending.");
        if (approved) {
            if (this.forUser(clan.guildId, userId)) throw new Error("That applicant joined another clan.");
            if (clan.bannedUserIds.includes(userId)) throw new Error("That applicant is banned from this clan.");
            clan.applications = clan.applications.filter(item => item.userId !== userId);
            clan.memberIds.push(userId);
            clan.xpBaselines[userId] = { seasonKey: currentClanSeason(), xp: Math.max(0, Math.floor(currentXp)) };
        } else {
            clan.applications = clan.applications.filter(item => item.userId !== userId);
        }
        clan.updatedAt = Date.now();
        this.save();
        return structuredClone(clan);
    }

    setInfrastructure(clanId: string, announcementChannelId: string, voiceChannelId: string): Clan {
        const clan = this.requireClan(clanId);
        clan.announcementChannelId = announcementChannelId;
        clan.voiceChannelId = voiceChannelId;
        clan.updatedAt = Date.now();
        this.save();
        return structuredClone(clan);
    }

    awardSeasonalAchievement(clanId: string, achievementId: string): Clan {
        const clan = this.requireClan(clanId);
        clan.achievementIds = [...new Set([...clan.achievementIds, achievementId])];
        clan.updatedAt = Date.now();
        this.save();
        return structuredClone(clan);
    }

    rollSeason(clanId: string, memberXp: Record<string, number>): Clan {
        const clan = this.requireClan(clanId);
        const season = currentClanSeason();
        if (clan.seasonKey === season) return structuredClone(clan);
        clan.seasonKey = season;
        clan.xpBaselines = {};
        for (const userId of clan.memberIds) {
            clan.xpBaselines[userId] = {
                seasonKey: season,
                xp: Math.max(0, Math.floor(memberXp[userId] || 0))
            };
        }
        clan.updatedAt = Date.now();
        this.save();
        return structuredClone(clan);
    }

    ensureSeasonBaselines(clanId: string, memberXp: Record<string, number>): Clan {
        const clan = this.requireClan(clanId);
        const season = currentClanSeason();
        let changed = false;
        for (const userId of clan.memberIds) {
            if (clan.xpBaselines[userId]?.seasonKey === season) continue;
            clan.xpBaselines[userId] = {
                seasonKey: season,
                xp: Math.max(0, Math.floor(memberXp[userId] || 0))
            };
            changed = true;
        }
        if (changed) this.save();
        return structuredClone(clan);
    }
}

function parseXpBaselines(value: unknown): Record<string, { seasonKey: string; xp: number }> {
    const source = record(value);
    const result: Record<string, { seasonKey: string; xp: number }> = {};
    if (!source) return result;
    for (const [userId, raw] of Object.entries(source)) {
        const entry = record(raw);
        if (!/^\d{17,21}$/.test(userId) || !entry || typeof entry.seasonKey !== "string"
            || !Number.isSafeInteger(entry.xp) || Number(entry.xp) < 0) continue;
        result[userId] = { seasonKey: entry.seasonKey, xp: Number(entry.xp) };
    }
    return result;
}

export function buildClanEmbed(clan: Clan, currentUserId?: string): EmbedBuilder {
    const officers = clan.officerIds.map(id => `<@${id}>`).join(" ") || "None";
    const myRole = currentUserId === clan.leaderId ? "Leader" : clan.officerIds.includes(currentUserId || "") ? "Officer" : "Member";
    return new EmbedBuilder()
        .setColor(Number.parseInt(clan.color.slice(1), 16))
        .setTitle(`${clan.badge} ${clan.name} [${clan.tag}]`)
        .setDescription(clan.description || "No clan description has been written yet.")
        .addFields(
            { name: "Motto", value: clan.motto || "None", inline: false },
            { name: "Leader", value: `<@${clan.leaderId}>`, inline: true },
            { name: "Officers", value: officers.slice(0, 1024), inline: true },
            { name: "Roster", value: `${clan.memberIds.length.toLocaleString("en-US")} member${clan.memberIds.length === 1 ? "" : "s"} • Unlimited capacity`, inline: true },
            { name: "Recruiting", value: clan.joinPolicy === "open" ? "Open enrollment" : clan.joinPolicy === "application" ? "Applications open" : "Invite only", inline: true },
            { name: "Your Rank", value: myRole, inline: true }
        )
        .setFooter({ text: `FNTCORD CLAN HQ • Founded ${new Date(clan.createdAt).toISOString().slice(0, 10)}` })
        .setTimestamp(clan.updatedAt);
}
