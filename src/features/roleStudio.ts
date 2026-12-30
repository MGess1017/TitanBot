import {
    ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, StringSelectMenuBuilder,
    type APIActionRowComponent, type APIComponentInMessageActionRow, type APIEmbed
} from "discord.js";

export const ROLE_STUDIO_TITLE = "FNTCORD | Identity & Signal Studio";
export const ROLE_STUDIO_PREFIX = "rolestudio:";
export const ROLE_STUDIO_HOME_ID = `${ROLE_STUDIO_PREFIX}home`;
export const ROLE_STUDIO_REGION_ID = `${ROLE_STUDIO_PREFIX}region`;
export const ROLE_STUDIO_SPECIAL_ID = `${ROLE_STUDIO_PREFIX}special`;
export const ROLE_STUDIO_GAME_ID = `${ROLE_STUDIO_PREFIX}game`;
export const ROLE_STUDIO_COUNTRY_ID = `${ROLE_STUDIO_PREFIX}country`;
export const ROLE_STUDIO_PAGE_PREFIX = `${ROLE_STUDIO_PREFIX}page:`;

export type RoleStudioRegion = "africa" | "americas" | "asia" | "europe" | "oceania";
export const ROLE_STUDIO_REGIONS: Array<{ id: RoleStudioRegion; label: string; emoji: string; color: number; description: string }> = [
    { id: "africa", label: "Africa", emoji: "🌍", color: 0xf59e0b, description: "Sunfire nations and continental identities" },
    { id: "americas", label: "The Americas", emoji: "🌎", color: 0x0ea5e9, description: "North, Central, South and the Caribbean" },
    { id: "asia", label: "Asia", emoji: "🌏", color: 0xef4444, description: "Pacific, eastern and central identities" },
    { id: "europe", label: "Europe", emoji: "🏰", color: 0x8b5cf6, description: "European and transcontinental nations" },
    { id: "oceania", label: "Oceania", emoji: "🌊", color: 0x14b8a6, description: "Island nations and the Pacific sphere" }
];

const codes: Record<RoleStudioRegion, readonly string[]> = {
    africa: "DZ AO BJ BW BF BI CV CM CF TD KM CG CD DJ EG GQ ER SZ ET GA GM GH GN GW CI KE LS LR LY MG MW ML MR MU MA MZ NA NE NG RW ST SN SC SL SO ZA SS SD TZ TG TN UG ZM ZW".split(" "),
    americas: "AG AR BS BB BZ BO BR CA CL CO CR CU DM DO EC SV GD GT GY HT HN JM MX NI PA PY PE KN LC VC SR TT US UY VE".split(" "),
    asia: "AF AM AZ BH BD BT BN KH CN CY GE IN ID IR IQ IL JP JO KZ KW KG LA LB MY MV MN MM NP KP OM PK PS PH QA SA SG KR LK SY TW TJ TH TL TR TM AE UZ VN YE".split(" "),
    europe: "AL AD AT BY BE BA BG HR CZ DK EE FI FR DE GR HU IS IE IT XK LV LI LT LU MT MD MC ME NL MK NO PL PT RO RU SM RS SK SI ES SE CH UA GB VA".split(" "),
    oceania: "AU FJ KI MH FM NR NZ PW PG WS SB TO TV VU".split(" ")
};

type DisplayNamesConstructor = new (locales: string[], options: { type: "region" }) => { of(code: string): string | undefined };
const displayNames = new (Intl as unknown as { DisplayNames: DisplayNamesConstructor }).DisplayNames(["en"], { type: "region" });

export type CountryRoleDefinition = { code: string; name: string; flag: string; region: RoleStudioRegion };

export const COUNTRY_ROLES: CountryRoleDefinition[] = Object.entries(codes).flatMap(([region, regionCodes]) =>
    regionCodes.map(code => ({ code, name: displayNames.of(code) || code, flag: flagFromCode(code), region: region as RoleStudioRegion }))
);

export type SpecialRoleDefinition = { id: string; name: string; emoji: string; color: number; description: string };
export const SPECIAL_ROLES: SpecialRoleDefinition[] = [
    { id: "updates_ping", name: "🔔 Updates Ping", emoji: "🔔", color: 0xf59e0b, description: "Bot updates, maintenance, and major server news" },
    { id: "announcement_ping", name: "📢 Announcement Ping", emoji: "📢", color: 0xef4444, description: "Important server announcements" },
    { id: "event_ping", name: "🎪 Event Ping", emoji: "🎪", color: 0xa855f7, description: "Community events and special activities" },
    { id: "raid_ping", name: "⚔️ Raid Ping", emoji: "⚔️", color: 0xdc2626, description: "Raid squads, bosses, and operations" },
    { id: "lfg_ping", name: "🛰️ LFG Ping", emoji: "🛰️", color: 0x0ea5e9, description: "Looking-for-group and multiplayer requests" },
    { id: "giveaway_ping", name: "🎁 Giveaway Ping", emoji: "🎁", color: 0x22c55e, description: "Drops, giveaways, and community prizes" },
    { id: "tournament_ping", name: "🏆 Tournament Ping", emoji: "🏆", color: 0xfde047, description: "Competitions, brackets, and qualifiers" },
    { id: "creator_ping", name: "🎥 Creator Ping", emoji: "🎥", color: 0xdb2777, description: "Streams, videos, clips, and creator launches" },
    { id: "patch_ping", name: "🧪 Patch Notes Ping", emoji: "🧪", color: 0x22d3ee, description: "TitanBot patch notes and feature releases" },
    { id: "competitive", name: "🏁 Competitive", emoji: "🏁", color: 0x991b1b, description: "Ranked, tournament, and high-intensity play" },
    { id: "casual", name: "🌴 Casual", emoji: "🌴", color: 0x16a34a, description: "Relaxed play and low-pressure sessions" },
    { id: "night_owl", name: "🌙 Night Owl", emoji: "🌙", color: 0x312e81, description: "Late-night operators and after-dark squads" },
    { id: "early_bird", name: "🌅 Early Bird", emoji: "🌅", color: 0xf97316, description: "Morning activity and early squad calls" },
    { id: "streamer", name: "📡 Streamer", emoji: "📡", color: 0x7c3aed, description: "Members who create live content" },
    { id: "creator", name: "🎨 Creator", emoji: "🎨", color: 0xec4899, description: "Art, video, writing, design, and media" },
    { id: "developer", name: "💻 Developer", emoji: "💻", color: 0x0891b2, description: "Code, automation, engineering, and tech" },
    { id: "music", name: "🎧 Music", emoji: "🎧", color: 0x6366f1, description: "Music creators, listeners, and jam sessions" },
    { id: "collector", name: "💎 Collector", emoji: "💎", color: 0x2563eb, description: "Cosmetics, rares, achievements, and vaults" },
    { id: "squad_leader", name: "🧭 Squad Leader", emoji: "🧭", color: 0x0f766e, description: "Organizers willing to host groups and games" },
    { id: "mentor", name: "🌟 Community Mentor", emoji: "🌟", color: 0xeab308, description: "Experienced members who help newcomers" }
    ,{ id: "region_africa", name: "🌍 Africa Region", emoji: "🌍", color: 0xf59e0b, description: "Broad regional identity for Africa" }
    ,{ id: "region_americas", name: "🌎 Americas Region", emoji: "🌎", color: 0x0ea5e9, description: "Broad regional identity for the Americas" }
    ,{ id: "region_asia", name: "🌏 Asia Region", emoji: "🌏", color: 0xef4444, description: "Broad regional identity for Asia" }
    ,{ id: "region_europe", name: "🏰 Europe Region", emoji: "🏰", color: 0x8b5cf6, description: "Broad regional identity for Europe" }
    ,{ id: "region_oceania", name: "🌊 Oceania Region", emoji: "🌊", color: 0x14b8a6, description: "Broad regional identity for Oceania" }
];

export const GAME_ROLES: SpecialRoleDefinition[] = [
    { id: "rob_run", name: "🟪 Rob Run", emoji: "🎮", color: 0x8b5cf6, description: "Play Rob Run with the community" },
    { id: "escape_from_tarkov", name: "🎒 EFT", emoji: "🎒", color: 0x4b5563, description: "Play Escape from Tarkov with the community" },
    { id: "valorant", name: "🎯 Valorant", emoji: "🎯", color: 0xef4444, description: "Play Valorant with the community" },
    { id: "csgo", name: "🔫 CSGO", emoji: "🔫", color: 0xf59e0b, description: "Play CSGO with the community" }
];

export function flagFromCode(code: string): string {
    return [...code.toUpperCase()].map(letter => String.fromCodePoint(127397 + letter.charCodeAt(0))).join("");
}

export function countryRoleName(country: CountryRoleDefinition): string {
    return `${country.flag} ${country.name}`;
}

function regionFor(id: string) {
    const region = ROLE_STUDIO_REGIONS.find(entry => entry.id === id);
    if (!region) throw new Error("That role region no longer exists.");
    return region;
}

type RoleStudioPayload = {
    embeds: APIEmbed[];
    components: Array<APIActionRowComponent<APIComponentInMessageActionRow>>;
    allowedMentions: { parse: [] };
};

export function buildRoleStudioHome(): RoleStudioPayload {
    const embed = new EmbedBuilder()
        .setColor(0x9b59b6)
        .setTitle(ROLE_STUDIO_TITLE)
        .setDescription([
            "## 🌐 Find your signal. Build your identity.",
            "Pick a country flag, choose how the community pings you, and add the interests that describe you.",
            "Roles are cosmetic, private, and reversible: select the same role again to remove it.",
            "",
            "```ansi",
            "\u001b[35mIDENTITY\u001b[0m  •  \u001b[36mSIGNAL\u001b[0m  •  \u001b[33mCOMMUNITY\u001b[0m  •  \u001b[32mPLAYSTYLE\u001b[0m",
            "```"
        ].join("\n"))
        .addFields(
            { name: "🌍 Country Flags", value: `${COUNTRY_ROLES.length} country roles across five regional studios. Roles appear only after someone selects them, protecting server capacity.`, inline: false },
            { name: "🔔 Signal Profiles", value: "Choose only the ping types you want: updates, announcements, events, raids, LFG, giveaways, tournaments, creators, or patch notes.", inline: false },
            { name: "✨ FNT Identity", value: "Competitive, casual, night owl, creator, developer, music, collector, squad leader, mentor, and more.", inline: false },
            { name: "🎮 Game Signals", value: "Toggle Rob Run, EFT / Escape from Tarkov, Valorant, or CSGO. These roles are cosmetic identity only.", inline: false }
        )
        .setFooter({ text: "FNTCORD / ROLE STUDIO / CHOOSE YOUR OWN IDENTITY" })
        .setTimestamp();
    return {
        embeds: [embed.toJSON()],
        components: [
            new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
                new StringSelectMenuBuilder().setCustomId(ROLE_STUDIO_REGION_ID).setPlaceholder("Choose your country region")
                    .addOptions(ROLE_STUDIO_REGIONS.map(region => ({
                        label: region.label,
                        value: region.id,
                        emoji: region.emoji,
                        description: `${codes[region.id].length} countries • ${region.description}`.slice(0, 100)
                    })))
            ).toJSON(),
            new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
                new StringSelectMenuBuilder().setCustomId(ROLE_STUDIO_SPECIAL_ID).setPlaceholder("Toggle an FNT signal or identity role")
                    .addOptions(SPECIAL_ROLES.slice(0, 25).map(role => ({
                        label: role.name.slice(0, 100),
                        value: role.id,
                        emoji: role.emoji,
                        description: role.description.slice(0, 100)
                    })))
            ).toJSON(),
            new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
                new StringSelectMenuBuilder().setCustomId(ROLE_STUDIO_GAME_ID).setPlaceholder("Toggle a game you play")
                    .addOptions(GAME_ROLES.map(role => ({
                        label: role.name.slice(0, 100),
                        value: role.id,
                        emoji: role.emoji,
                        description: role.description.slice(0, 100)
                    })))
            ).toJSON()
        ],
        allowedMentions: { parse: [] }
    };
}

export function buildRoleStudioRegion(regionId: string, requestedPage = 0): RoleStudioPayload {
    const region = regionFor(regionId);
    const countries = COUNTRY_ROLES.filter(country => country.region === regionId);
    const pages = Math.max(1, Math.ceil(countries.length / 25));
    const page = Math.max(0, Math.min(Math.floor(requestedPage), pages - 1));
    const visible = countries.slice(page * 25, page * 25 + 25);
    const embed = new EmbedBuilder()
        .setColor(region.color)
        .setTitle(`${region.emoji} ${ROLE_STUDIO_TITLE} • ${region.label}`)
        .setDescription([
            `Choose a country to toggle its flag role. Page **${page + 1}/${pages}**.`,
            "Selecting an already-owned role removes it. Country roles are created on first selection.",
            "",
            `Available on this page: ${visible.map(country => country.flag).join(" ")}`
        ].join("\n"))
        .setFooter({ text: `${region.description} • FNTCORD COUNTRY ROLES` });
    return {
        embeds: [embed.toJSON()],
        components: [
            new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
                new StringSelectMenuBuilder().setCustomId(ROLE_STUDIO_COUNTRY_ID).setPlaceholder(`Toggle a ${region.label} flag role`)
                    .addOptions(visible.map(country => ({
                        label: country.name.slice(0, 100),
                        value: country.code,
                        emoji: country.flag,
                        description: `Toggle ${country.flag} ${country.name}`.slice(0, 100)
                    })))
            ).toJSON(),
            new ActionRowBuilder<ButtonBuilder>().addComponents(
                new ButtonBuilder().setCustomId(`${ROLE_STUDIO_PAGE_PREFIX}${region.id}:${page - 1}`).setLabel("Previous").setStyle(ButtonStyle.Secondary).setDisabled(page === 0),
                new ButtonBuilder().setCustomId(ROLE_STUDIO_HOME_ID).setLabel("Role Studio Home").setStyle(ButtonStyle.Primary),
                new ButtonBuilder().setCustomId(`${ROLE_STUDIO_PAGE_PREFIX}${region.id}:${page + 1}`).setLabel("Next").setStyle(ButtonStyle.Secondary).setDisabled(page === pages - 1)
            ).toJSON()
        ],
        allowedMentions: { parse: [] }
    };
}
