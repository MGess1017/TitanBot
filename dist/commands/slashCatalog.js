"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SLASH_COMMAND_GROUPS = void 0;
exports.resolveSlashCommandKey = resolveSlashCommandKey;
exports.slashCommandUsage = slashCommandUsage;
exports.listSlashCommandKeys = listSlashCommandKeys;
exports.buildSlashCommands = buildSlashCommands;
const discord_js_1 = require("discord.js");
/**
 * Commands folded into one slash command as subcommands to stay under Discord's 100-command limit.
 * Keys are subcommand names; values are the internal command keys used by handlers, theming, and metrics.
 * Each folded command keeps its own definition below, so its options and description carry over unchanged.
 */
exports.SLASH_COMMAND_GROUPS = {
    casino: {
        description: "FNT casino: open the game floor or play a game directly",
        subcommands: {
            lobby: "casino",
            dice: "dice",
            roulette: "roulette",
            blackjack: "blackjack",
            crash: "crash",
            slots: "magicslots",
            coinflip: "coinflip",
            baccarat: "baccarat",
            hilo: "hilo",
            keno: "keno",
            limits: "casinolimits"
        }
    }
};
const GROUPED_COMMAND_USAGE = new Map(Object.entries(exports.SLASH_COMMAND_GROUPS).flatMap(([group, def]) => Object.entries(def.subcommands).map(([sub, key]) => [key, `${group} ${sub}`])));
/** Maps an invoked slash command (plus subcommand) to the internal command key its handler is registered under. */
function resolveSlashCommandKey(commandName, subcommand) {
    const group = exports.SLASH_COMMAND_GROUPS[commandName];
    if (!group || !subcommand)
        return commandName;
    return group.subcommands[subcommand] || commandName;
}
/** What a member types for an internal command key, e.g. "magicslots" → "casino slots". */
function slashCommandUsage(commandKey) {
    return GROUPED_COMMAND_USAGE.get(commandKey) || commandKey;
}
/** Lists every internal command key a set of registered slash commands can reach (subcommands expanded). */
function listSlashCommandKeys(commands) {
    return commands.flatMap(command => {
        const group = exports.SLASH_COMMAND_GROUPS[command.name];
        return group ? Object.values(group.subcommands) : [command.name];
    });
}
function buildSlashCommands(input) {
    const definitions = buildCommandDefinitions(input);
    const byName = new Map(definitions.map(definition => [definition.name, definition]));
    const grouped = new Set();
    const groupBuilders = new Map();
    for (const [groupName, group] of Object.entries(exports.SLASH_COMMAND_GROUPS)) {
        const builder = new discord_js_1.SlashCommandBuilder().setName(groupName).setDescription(group.description);
        let permissions;
        for (const [subName, key] of Object.entries(group.subcommands)) {
            const source = byName.get(key);
            if (!source)
                throw new Error(`Slash command group ${groupName} references unknown command: ${key}`);
            const sourcePermissions = source.toJSON().default_member_permissions ?? null;
            if (permissions !== undefined && permissions !== sourcePermissions) {
                throw new Error(`Slash command group ${groupName} mixes permission levels (${key}).`);
            }
            permissions = sourcePermissions;
            builder.addSubcommand(sub => {
                sub.setName(subName).setDescription(source.description);
                // Top-level commands only hold plain options here, so they can be reused as subcommand options as-is.
                sub.options.push(...source.options);
                return sub;
            });
            grouped.add(key);
        }
        if (permissions)
            builder.setDefaultMemberPermissions(permissions);
        groupBuilders.set(groupName, builder);
    }
    const result = [];
    const placed = new Set();
    for (const definition of definitions) {
        if (!grouped.has(definition.name)) {
            result.push(definition);
            continue;
        }
        // Each group takes the position of its first member so the command order stays stable.
        const groupName = Object.keys(exports.SLASH_COMMAND_GROUPS).find(name => Object.values(exports.SLASH_COMMAND_GROUPS[name].subcommands).includes(definition.name));
        if (placed.has(groupName))
            continue;
        placed.add(groupName);
        result.push(groupBuilders.get(groupName));
    }
    return result;
}
function buildCommandDefinitions(input) {
    const { raidConditionChoices, raidMapChoices } = input;
    const raidApproachChoices = input.raidApproachChoices || [
        { name: "Balanced", value: "balanced" },
        { name: "Recon", value: "recon" },
        { name: "Assault", value: "assault" },
        { name: "Scavenge", value: "scavenge" }
    ];
    return [
        new discord_js_1.SlashCommandBuilder()
            .setName("ping")
            .setDescription("Check if the bot is online."),
        new discord_js_1.SlashCommandBuilder()
            .setName("help")
            .setDescription("Show available bot commands."),
        new discord_js_1.SlashCommandBuilder()
            .setName("rs3")
            .setDescription("Show a RuneScape 3 player profile and quest progress.")
            .addStringOption(o => o.setName("player").setDescription("RuneScape display name (defaults to GzaWizz)").setRequired(false).setMaxLength(12)),
        new discord_js_1.SlashCommandBuilder()
            .setName("xproles")
            .setDescription("View XP rank roles in a randomized color embed."),
        new discord_js_1.SlashCommandBuilder()
            .setName("xprolesync")
            .setDescription("Admin: force-sync XP rank roles for all members now.")
            .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.Administrator)
            .addBooleanOption(o => o.setName("pause").setDescription("Pause or resume automatic role synchronization").setRequired(false))
            .addBooleanOption(o => o.setName("retry").setDescription("Retry persisted failed sync jobs").setRequired(false))
            .addIntegerOption(o => o.setName("config_xp").setDescription("XP threshold to create or update (max 500M)").setRequired(false).setMinValue(1).setMaxValue(500000000))
            .addRoleOption(o => o.setName("config_role").setDescription("Role to grant at the configured XP threshold").setRequired(false))
            .addStringOption(o => o.setName("config_name").setDescription("Optional display name for this XP tier").setRequired(false).setMaxLength(80)),
        new discord_js_1.SlashCommandBuilder()
            .setName("status")
            .setDescription("Show bot runtime status."),
        new discord_js_1.SlashCommandBuilder()
            .setName("supportleaderboard")
            .setDescription("View official Ticket Handler support rankings.")
            .addStringOption(o => o.setName("metric").setDescription("Ranking metric").setRequired(false)
            .addChoices({ name: "Average Rating", value: "rating" }, { name: "Tickets Resolved", value: "tickets" }, { name: "Support Reputation", value: "reputation" }, { name: "Fastest Response", value: "response" }, { name: "Five-Star Reviews", value: "fiveStar" }))
            .addBooleanOption(o => o.setName("seasonal").setDescription("Rank the current season only").setRequired(false)),
        new discord_js_1.SlashCommandBuilder()
            .setName("balance")
            .setDescription("Show your FN Token$ balance."),
        new discord_js_1.SlashCommandBuilder()
            .setName("bank")
            .setDescription("Show wallet and bank balances")
            .addUserOption(o => o.setName("user").setDescription("Optional user").setRequired(false)),
        new discord_js_1.SlashCommandBuilder()
            .setName("deposit")
            .setDescription("Deposit FN Token$ into your bank")
            .addIntegerOption(o => o.setName("amount").setDescription("Amount to deposit").setRequired(true)),
        new discord_js_1.SlashCommandBuilder()
            .setName("withdraw")
            .setDescription("Withdraw FN Token$ from your bank")
            .addIntegerOption(o => o.setName("amount").setDescription("Amount to withdraw").setRequired(true)),
        new discord_js_1.SlashCommandBuilder()
            .setName("transfer")
            .setDescription("Transfer FN Token$ to another user")
            .addUserOption(o => o.setName("user").setDescription("Recipient").setRequired(true))
            .addIntegerOption(o => o.setName("amount").setDescription("Amount to transfer").setRequired(true)),
        new discord_js_1.SlashCommandBuilder()
            .setName("addtoken")
            .setDescription("Discord owner: grant FN Token$ (ultra-rare coins found only in raids)")
            .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.Administrator)
            .addUserOption(o => o.setName("user").setDescription("User").setRequired(true))
            .addIntegerOption(o => o.setName("amount").setDescription("Amount to add").setRequired(true)),
        new discord_js_1.SlashCommandBuilder()
            .setName("tradeoffer")
            .setDescription("Offer an item trade to another user")
            .addUserOption(o => o.setName("user").setDescription("Target user").setRequired(true))
            .addStringOption(o => o.setName("offer_item").setDescription("Item you give").setRequired(true).setAutocomplete(true))
            .addIntegerOption(o => o.setName("offer_qty").setDescription("Quantity you give").setRequired(true))
            .addStringOption(o => o.setName("request_item").setDescription("Item you want").setRequired(true).setAutocomplete(true))
            .addIntegerOption(o => o.setName("request_qty").setDescription("Quantity you want").setRequired(true)),
        new discord_js_1.SlashCommandBuilder()
            .setName("trades")
            .setDescription("View your open trades"),
        new discord_js_1.SlashCommandBuilder()
            .setName("tradeaccept")
            .setDescription("Accept an open trade offer")
            .addStringOption(o => o.setName("offer_id").setDescription("Select an incoming offer").setRequired(true).setAutocomplete(true)),
        new discord_js_1.SlashCommandBuilder()
            .setName("tradedecline")
            .setDescription("Decline an open trade offer")
            .addStringOption(o => o.setName("offer_id").setDescription("Select one of your open offers").setRequired(true).setAutocomplete(true)),
        new discord_js_1.SlashCommandBuilder()
            .setName("points")
            .setDescription("Check Access Points")
            .addUserOption(o => o.setName("user").setDescription("User").setRequired(false)),
        new discord_js_1.SlashCommandBuilder()
            .setName("xp")
            .setDescription("Show your XP and level."),
        new discord_js_1.SlashCommandBuilder()
            .setName("pmc")
            .setDescription("Show your persistent PMC raid profile or compare public progression records.")
            .addUserOption(o => o.setName("compare_user").setDescription("Optional player to compare against").setRequired(false)),
        new discord_js_1.SlashCommandBuilder()
            .setName("daily")
            .setDescription("Claim daily rewards."),
        new discord_js_1.SlashCommandBuilder()
            .setName("leaderboard")
            .setDescription("Show top users by XP."),
        new discord_js_1.SlashCommandBuilder()
            .setName("loadout")
            .setDescription("Show your best auto-applied raid weapon and armor bonuses."),
        new discord_js_1.SlashCommandBuilder()
            .setName("bosses")
            .setDescription("Show all raid bosses, their stats, and map rotation weights."),
        new discord_js_1.SlashCommandBuilder()
            .setName("conditions")
            .setDescription("Show raid conditions, severity, and armor counters."),
        new discord_js_1.SlashCommandBuilder()
            .setName("gearintel")
            .setDescription("Show raid weapon and armor stats plus special traits.")
            .addStringOption(o => o.setName("kind").setDescription("Filter gear type").setRequired(false)
            .addChoices({ name: "all", value: "all" }, { name: "weapon", value: "weapon" }, { name: "armor", value: "armor" }))
            .addStringOption(o => o.setName("condition").setDescription("Optional condition filter").setRequired(false)
            .addChoices(...raidConditionChoices)),
        new discord_js_1.SlashCommandBuilder()
            .setName("raidintel")
            .setDescription("Preview a simple raid plan, route forecasts, condition, and active loadout.")
            .addStringOption(o => o.setName("map").setDescription("Select raid map for intel").setRequired(false)
            .addChoices(...raidMapChoices))
            .addStringOption(o => o.setName("weapon").setDescription("Optional weapon (OWNED shown first)").setRequired(false).setAutocomplete(true))
            .addStringOption(o => o.setName("armor").setDescription("Optional armor (OWNED shown first)").setRequired(false).setAutocomplete(true)),
        new discord_js_1.SlashCommandBuilder()
            .setName("raid")
            .setDescription("Launch a raid with a clear plan and route decisions")
            .addIntegerOption(o => o.setName("bet").setDescription("Amount to risk").setRequired(true))
            .addStringOption(o => o.setName("tension").setDescription("Risk: low is safer, medium balanced, high is harder with stronger outcomes").setRequired(false)
            .addChoices({ name: "low", value: "low" }, { name: "medium", value: "medium" }, { name: "high", value: "high" }))
            .addStringOption(o => o.setName("map").setDescription("Select raid map").setRequired(false)
            .addChoices(...raidMapChoices))
            .addStringOption(o => o.setName("approach").setDescription("Route style: balanced, recon, assault, or scavenge").setRequired(false)
            .addChoices(...raidApproachChoices))
            .addStringOption(o => o.setName("weapon").setDescription("Optional weapon (OWNED shown first)").setRequired(false).setAutocomplete(true))
            .addStringOption(o => o.setName("armor").setDescription("Optional armor (OWNED shown first)").setRequired(false).setAutocomplete(true)),
        new discord_js_1.SlashCommandBuilder().setName("raidhistory").setDescription("View recent raid history"),
        new discord_js_1.SlashCommandBuilder().setName("shop").setDescription("Browse the shop"),
        new discord_js_1.SlashCommandBuilder().setName("inventory").setDescription("View your inventory"),
        new discord_js_1.SlashCommandBuilder().setName("buy").setDescription("Buy an item")
            .addStringOption(o => o.setName("item").setDescription("Item id").setRequired(true).setAutocomplete(true))
            .addIntegerOption(o => o.setName("quantity").setDescription("Amount").setRequired(true)),
        new discord_js_1.SlashCommandBuilder().setName("sell").setDescription("Sell an item")
            .addStringOption(o => o.setName("item").setDescription("Item id (optional if using picker)").setRequired(false).setAutocomplete(true))
            .addIntegerOption(o => o.setName("quantity").setDescription("Amount (default 1)").setRequired(false)),
        new discord_js_1.SlashCommandBuilder().setName("opencrate").setDescription("Open a crate")
            .addStringOption(o => o.setName("crate").setDescription("common_crate|rare_crate|epic_crate|tactical_crate|mythic_crate").setRequired(false).setAutocomplete(true)),
        new discord_js_1.SlashCommandBuilder().setName("useitem").setDescription("Use a consumable inventory item")
            .addStringOption(o => o.setName("item").setDescription("Consumable item id").setRequired(false).setAutocomplete(true))
            .addIntegerOption(o => o.setName("quantity").setDescription("Quantity to use (default 1)").setRequired(false)),
        new discord_js_1.SlashCommandBuilder().setName("casino").setDescription("Open the interactive casino floor")
            .addIntegerOption(o => o.setName("bet").setDescription("Stake used by game buttons (default 10)").setRequired(false).setMinValue(1)),
        new discord_js_1.SlashCommandBuilder().setName("casinolimits").setDescription("Set private casino wager and daily loss protection limits")
            .addIntegerOption(o => o.setName("max_bet").setDescription("Maximum wager per round; leave blank to keep current value").setRequired(false).setMinValue(1))
            .addIntegerOption(o => o.setName("daily_loss").setDescription("Maximum daily net loss; leave blank to keep current value").setRequired(false).setMinValue(1))
            .addBooleanOption(o => o.setName("clear").setDescription("Remove both protection limits").setRequired(false)),
        new discord_js_1.SlashCommandBuilder().setName("dice").setDescription("Bet on a dice roll")
            .addIntegerOption(o => o.setName("bet").setDescription("Amount").setRequired(true))
            .addStringOption(o => o.setName("choice").setDescription("1-6, high, low, odd, even").setRequired(true)),
        new discord_js_1.SlashCommandBuilder().setName("roulette").setDescription("Play roulette")
            .addIntegerOption(o => o.setName("bet").setDescription("Amount").setRequired(true))
            .addStringOption(o => o.setName("choice").setDescription("red, black, green, odd, even, 0-36").setRequired(true)),
        new discord_js_1.SlashCommandBuilder().setName("blackjack").setDescription("Play blackjack")
            .addIntegerOption(o => o.setName("bet").setDescription("Amount").setRequired(true))
            .addStringOption(o => o.setName("style").setDescription("interactive or automatic play style").setRequired(false)
            .addChoices({ name: "safe", value: "safe" }, { name: "aggressive", value: "aggressive" }, { name: "interactive", value: "interactive" })),
        new discord_js_1.SlashCommandBuilder().setName("crash").setDescription("Play crash")
            .addIntegerOption(o => o.setName("bet").setDescription("Amount").setRequired(true))
            .addNumberOption(o => o.setName("target").setDescription("Multiplier (1.05-10.0)").setRequired(true)),
        new discord_js_1.SlashCommandBuilder().setName("coinflip").setDescription("Classic coin flip with lucky multipliers")
            .addIntegerOption(o => o.setName("bet").setDescription("Amount").setRequired(true))
            .addStringOption(o => o.setName("side").setDescription("heads|tails").setRequired(true)
            .addChoices({ name: "heads", value: "heads" }, { name: "tails", value: "tails" })),
        new discord_js_1.SlashCommandBuilder().setName("baccarat").setDescription("Play baccarat on player, banker, or tie")
            .addIntegerOption(o => o.setName("bet").setDescription("Amount").setRequired(true))
            .addStringOption(o => o.setName("side").setDescription("player|banker|tie").setRequired(true)
            .addChoices({ name: "player", value: "player" }, { name: "banker", value: "banker" }, { name: "tie", value: "tie" })),
        new discord_js_1.SlashCommandBuilder().setName("hilo").setDescription("Predict whether the next card is higher or lower")
            .addIntegerOption(o => o.setName("bet").setDescription("Amount").setRequired(true))
            .addStringOption(o => o.setName("call").setDescription("higher|lower").setRequired(true)
            .addChoices({ name: "higher", value: "higher" }, { name: "lower", value: "lower" })),
        new discord_js_1.SlashCommandBuilder().setName("keno").setDescription("Pick 2-10 numbers from 1-40 and match the 10-number draw")
            .addIntegerOption(o => o.setName("bet").setDescription("Amount").setRequired(true))
            .addStringOption(o => o.setName("picks").setDescription("Picks like 3,8,11,24 or 3 8 11 24").setRequired(true)),
        new discord_js_1.SlashCommandBuilder().setName("addpoints").setDescription("Admin: give Access Points")
            .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.Administrator)
            .addUserOption(o => o.setName("user").setDescription("User").setRequired(true))
            .addIntegerOption(o => o.setName("amount").setDescription("Amount").setRequired(true)),
        new discord_js_1.SlashCommandBuilder().setName("timeout").setDescription("Timeout user")
            .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.Administrator)
            .addUserOption(o => o.setName("user").setDescription("User").setRequired(true)),
        new discord_js_1.SlashCommandBuilder().setName("kick").setDescription("Kick user")
            .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.Administrator)
            .addUserOption(o => o.setName("user").setDescription("User").setRequired(true)),
        new discord_js_1.SlashCommandBuilder().setName("ban").setDescription("Ban a user with a required accountability reason")
            .addUserOption(o => o.setName("user").setDescription("User").setRequired(true))
            .addStringOption(o => o.setName("reason").setDescription("Required case reason and evidence summary").setRequired(true).setMaxLength(500)),
        new discord_js_1.SlashCommandBuilder().setName("unban").setDescription("Unban user by ID")
            .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.Administrator)
            .addStringOption(o => o.setName("user_id").setDescription("User ID to unban").setRequired(true))
            .addStringOption(o => o.setName("reason").setDescription("Optional unban reason").setRequired(false)),
        new discord_js_1.SlashCommandBuilder().setName("profile").setDescription("Open your FNT profile: progression, achievements, collections, and preferences")
            .addUserOption(o => o.setName("user").setDescription("View another member's profile").setRequired(false)),
        new discord_js_1.SlashCommandBuilder().setName("pet").setDescription("Open your private pet sanctuary or view a selected player pet")
            .addUserOption(o => o.setName("user").setDescription("View another member's selected pet or inspect their recovery archive").setRequired(false))
            .addBooleanOption(o => o.setName("recovery").setDescription("Staff only: open the protected pet recovery center").setRequired(false)),
        new discord_js_1.SlashCommandBuilder().setName("fncredit").setDescription("Owner: view a private FN Credit member report")
            .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.Administrator)
            .addUserOption(o => o.setName("user").setDescription("Member to review").setRequired(true)),
        new discord_js_1.SlashCommandBuilder().setName("botmessage").setDescription("Server owner: send a plain-text DM or channel message")
            .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.Administrator)
            .addStringOption(o => o.setName("message").setDescription("Message text (up to 2,000 characters)").setRequired(true).setMaxLength(2000))
            .addUserOption(o => o.setName("user").setDescription("Send a DM to this user").setRequired(false))
            .addStringOption(o => o.setName("user_id").setDescription("Send a DM to a user by Discord ID").setRequired(false))
            .addChannelOption(o => o.setName("channel").setDescription("Send to a server text channel or thread").setRequired(false)
            .addChannelTypes(discord_js_1.ChannelType.GuildText, discord_js_1.ChannelType.GuildAnnouncement, discord_js_1.ChannelType.PublicThread, discord_js_1.ChannelType.PrivateThread, discord_js_1.ChannelType.AnnouncementThread)),
        new discord_js_1.SlashCommandBuilder().setName("banking").setDescription("Manage clan treasury and opt-in bank or wallet raids")
            .addStringOption(o => o.setName("action").setDescription("Banking action").setRequired(true).addChoices({ name: "View banking status", value: "status" }, { name: "Opt in personally", value: "personal_on" }, { name: "Opt out personally", value: "personal_off" }, { name: "Opt in clan", value: "clan_on" }, { name: "Opt out clan", value: "clan_off" }, { name: "Deposit to clan treasury", value: "deposit" }, { name: "Withdraw from clan treasury", value: "withdraw" }, { name: "Raid a bank", value: "bank_raid" }, { name: "Raid a player's wallet", value: "wallet_raid" }))
            .addUserOption(o => o.setName("user").setDescription("Player target for a raid"))
            .addStringOption(o => o.setName("clan_tag").setDescription("Target clan tag for a bank raid"))
            .addIntegerOption(o => o.setName("amount").setDescription("Amount to deposit or withdraw").setMinValue(1))
            .addBooleanOption(o => o.setName("as_clan").setDescription("Raid on behalf of your clan")),
        new discord_js_1.SlashCommandBuilder().setName("health").setDescription("Admin: runtime and persistence diagnostics")
            .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.Administrator),
        new discord_js_1.SlashCommandBuilder().setName("balancereport").setDescription("Admin: weekly raid economy telemetry snapshot")
            .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.Administrator),
        new discord_js_1.SlashCommandBuilder().setName("incident").setDescription("Admin: run consolidated health and sanity triage")
            .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.Administrator)
            .addBooleanOption(o => o.setName("fix").setDescription("Attempt remediation actions where possible").setRequired(false))
            .addBooleanOption(o => o.setName("restart").setDescription("Restart the bot after triage completes (PM2 required)").setRequired(false)),
        new discord_js_1.SlashCommandBuilder().setName("xpverify").setDescription("Admin: verify persisted XP state for a user")
            .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.Administrator)
            .addUserOption(o => o.setName("user").setDescription("User to verify").setRequired(true)),
        new discord_js_1.SlashCommandBuilder().setName("rolesanity").setDescription("Admin: audit XP role configuration and assignment readiness")
            .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.Administrator)
            .addBooleanOption(o => o.setName("fix").setDescription("Attempt auto-remediation where possible").setRequired(false))
            .addBooleanOption(o => o.setName("dry_run").setDescription("Preview remediation without changing roles").setRequired(false)),
        new discord_js_1.SlashCommandBuilder().setName("ticketsanity").setDescription("Admin: audit ticket store integrity and channel consistency")
            .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.Administrator)
            .addBooleanOption(o => o.setName("fix").setDescription("Attempt auto-remediation where possible").setRequired(false)),
        new discord_js_1.SlashCommandBuilder().setName("ticketops").setDescription("Admin: inspect ticket runtime lock and dedupe telemetry")
            .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.Administrator),
        new discord_js_1.SlashCommandBuilder().setName("ticket").setDescription("Open a private support ticket")
            .addStringOption(o => o.setName("reason").setDescription("Short reason for your ticket").setRequired(false))
            .addStringOption(o => o.setName("priority").setDescription("Ticket priority").setRequired(false)
            .addChoices({ name: "Low", value: "low" }, { name: "Normal", value: "normal" }, { name: "High", value: "high" })),
        new discord_js_1.SlashCommandBuilder().setName("reportintake").setDescription("Admin: file a formal user report")
            .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.Administrator)
            .addUserOption(o => o.setName("user").setDescription("User being reported").setRequired(true))
            .addStringOption(o => o.setName("summary").setDescription("Short report summary").setRequired(true).setMaxLength(120))
            .addStringOption(o => o.setName("details").setDescription("Detailed report context").setRequired(false).setMaxLength(900))
            .addStringOption(o => o.setName("evidence").setDescription("Evidence links or references").setRequired(false).setMaxLength(500)),
        new discord_js_1.SlashCommandBuilder().setName("ticketintake").setDescription("Open the private support ticket form"),
        new discord_js_1.SlashCommandBuilder().setName("ticketforce").setDescription("Open a ticket and bypass duplicate/KB deflection checks")
            .addStringOption(o => o.setName("reason").setDescription("Short reason for your ticket").setRequired(true))
            .addStringOption(o => o.setName("priority").setDescription("Ticket priority").setRequired(false)
            .addChoices({ name: "Low", value: "low" }, { name: "Normal", value: "normal" }, { name: "High", value: "high" })),
        new discord_js_1.SlashCommandBuilder().setName("ticketpanel").setDescription("Post the support ticket panel in this channel")
            .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.ManageChannels),
        new discord_js_1.SlashCommandBuilder().setName("reportprofile").setDescription("Admin: view a user's report profile")
            .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.Administrator)
            .addUserOption(o => o.setName("user").setDescription("User to inspect").setRequired(true)),
        new discord_js_1.SlashCommandBuilder().setName("claimticket").setDescription("Claim a tracked ticket as an official handler")
            .addChannelOption(o => o.setName("ticket_channel").setDescription("Optional ticket channel (use when running outside ticket)").addChannelTypes(discord_js_1.ChannelType.GuildText).setRequired(false))
            .addStringOption(o => o.setName("ticket_channel_id").setDescription("Optional ticket channel ID when channel picker does not show it").setRequired(false)),
        new discord_js_1.SlashCommandBuilder().setName("ticketassign").setDescription("Assign a tracked ticket to an official handler")
            .addUserOption(o => o.setName("user").setDescription("Assignee").setRequired(true))
            .addChannelOption(o => o.setName("ticket_channel").setDescription("Optional ticket channel (use when running outside ticket)").addChannelTypes(discord_js_1.ChannelType.GuildText).setRequired(false))
            .addStringOption(o => o.setName("ticket_channel_id").setDescription("Optional ticket channel ID when channel picker does not show it").setRequired(false)),
        new discord_js_1.SlashCommandBuilder().setName("tickettransfer").setDescription("Transfer a tracked ticket to an official Ticket Handler")
            .addUserOption(o => o.setName("user").setDescription("New handler").setRequired(true))
            .addChannelOption(o => o.setName("ticket_channel").setDescription("Optional ticket channel").addChannelTypes(discord_js_1.ChannelType.GuildText).setRequired(false))
            .addStringOption(o => o.setName("ticket_channel_id").setDescription("Optional ticket channel ID").setRequired(false)),
        new discord_js_1.SlashCommandBuilder().setName("ticketreassign").setDescription("Reassign a tracked ticket to an official Ticket Handler")
            .addUserOption(o => o.setName("user").setDescription("New handler").setRequired(true))
            .addChannelOption(o => o.setName("ticket_channel").setDescription("Optional ticket channel").addChannelTypes(discord_js_1.ChannelType.GuildText).setRequired(false))
            .addStringOption(o => o.setName("ticket_channel_id").setDescription("Optional ticket channel ID").setRequired(false)),
        new discord_js_1.SlashCommandBuilder().setName("ticketunclaim").setDescription("Return an active ticket to the unassigned queue")
            .addChannelOption(o => o.setName("ticket_channel").setDescription("Optional ticket channel").addChannelTypes(discord_js_1.ChannelType.GuildText).setRequired(false))
            .addStringOption(o => o.setName("ticket_channel_id").setDescription("Optional ticket channel ID").setRequired(false)),
        new discord_js_1.SlashCommandBuilder().setName("ticketstatus").setDescription("Set ticket workflow status")
            .addStringOption(o => o.setName("status").setDescription("Workflow status").setRequired(true)
            .addChoices({ name: "responded", value: "responded" }, { name: "waiting_user", value: "waiting_user" }, { name: "escalated", value: "escalated" }))
            .addChannelOption(o => o.setName("ticket_channel").setDescription("Optional ticket channel (use when running outside ticket)").addChannelTypes(discord_js_1.ChannelType.GuildText).setRequired(false))
            .addStringOption(o => o.setName("ticket_channel_id").setDescription("Optional ticket channel ID when channel picker does not show it").setRequired(false)),
        new discord_js_1.SlashCommandBuilder().setName("reopenticket").setDescription("Reopen an archived ticket back into active workflow (handler/admin only)")
            .addStringOption(o => o.setName("reason").setDescription("Reason for reopening").setRequired(false))
            .addChannelOption(o => o.setName("ticket_channel").setDescription("Optional ticket channel (use when running outside ticket)").addChannelTypes(discord_js_1.ChannelType.GuildText).setRequired(false))
            .addStringOption(o => o.setName("ticket_channel_id").setDescription("Optional ticket channel ID when channel picker does not show it").setRequired(false)),
        new discord_js_1.SlashCommandBuilder().setName("closeticket").setDescription("Archive the current ticket to hold queue (handler/admin only)")
            .addStringOption(o => o.setName("reason").setDescription("Archive reason").setRequired(false))
            .addChannelOption(o => o.setName("ticket_channel").setDescription("Optional ticket channel (use when running outside ticket)").addChannelTypes(discord_js_1.ChannelType.GuildText).setRequired(false))
            .addStringOption(o => o.setName("ticket_channel_id").setDescription("Optional ticket channel ID when channel picker does not show it").setRequired(false)),
        new discord_js_1.SlashCommandBuilder().setName("resolveticket").setDescription("Permanently resolve an archived ticket (handler/admin only)")
            .addStringOption(o => o.setName("reason").setDescription("Final resolution reason").setRequired(false))
            .addChannelOption(o => o.setName("ticket_channel").setDescription("Optional ticket channel (use when running outside ticket)").addChannelTypes(discord_js_1.ChannelType.GuildText).setRequired(false))
            .addStringOption(o => o.setName("ticket_channel_id").setDescription("Optional ticket channel ID when channel picker does not show it").setRequired(false)),
        new discord_js_1.SlashCommandBuilder().setName("ticketconfig").setDescription("Configure ticket categories/log channel")
            .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.Administrator)
            .addChannelOption(o => o.setName("category").setDescription("Ticket category").addChannelTypes(discord_js_1.ChannelType.GuildCategory).setRequired(false))
            .addChannelOption(o => o.setName("archive_category").setDescription("Archive hold category").addChannelTypes(discord_js_1.ChannelType.GuildCategory).setRequired(false))
            .addChannelOption(o => o.setName("log_channel").setDescription("Ticket log channel").addChannelTypes(discord_js_1.ChannelType.GuildText).setRequired(false))
            .addIntegerOption(o => o.setName("reopen_window_hours").setDescription("Reopen window after archive (hours)").setRequired(false))
            .addStringOption(o => o.setName("export_webhook").setDescription("Optional webhook URL for resolved ticket exports").setRequired(false)),
        new discord_js_1.SlashCommandBuilder().setName("tickets").setDescription("List currently open tickets")
            .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.ManageChannels),
        new discord_js_1.SlashCommandBuilder().setName("ticketanalytics").setDescription("Admin: ticket response/resolution medians and category insights")
            .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.Administrator),
        new discord_js_1.SlashCommandBuilder().setName("reportqueue").setDescription("Staff: view active report cases only")
            .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.ManageChannels),
        new discord_js_1.SlashCommandBuilder().setName("reportresolve").setDescription("Admin: close an open report case on a user")
            .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.Administrator)
            .addUserOption(o => o.setName("user").setDescription("User whose open report should be closed").setRequired(true))
            .addStringOption(o => o.setName("action").setDescription("Disposition taken").setRequired(true)
            .addChoices({ name: "warned", value: "warned" }, { name: "muted", value: "muted" }, { name: "kicked", value: "kicked" }, { name: "banned", value: "banned" }, { name: "no_action", value: "no_action" }, { name: "insufficient_evidence", value: "insufficient_evidence" }))
            .addStringOption(o => o.setName("reason").setDescription("Resolution summary").setRequired(false))
            .addIntegerOption(o => o.setName("report_id").setDescription("Optional specific report ID for this user (defaults to newest open)").setRequired(false)),
        new discord_js_1.SlashCommandBuilder().setName("reportanalytics").setDescription("Admin: analytics for report cases only")
            .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.Administrator),
        new discord_js_1.SlashCommandBuilder().setName("reportsearch").setDescription("Staff: search report cases by owner, status, and text")
            .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.ManageChannels)
            .addStringOption(o => o.setName("query").setDescription("Search text in report reason/notes").setRequired(false))
            .addUserOption(o => o.setName("owner").setDescription("Filter by reporter").setRequired(false))
            .addStringOption(o => o.setName("status").setDescription("Filter by lifecycle status").setRequired(false)
            .addChoices({ name: "open", value: "open" }, { name: "claimed", value: "claimed" }, { name: "archived", value: "archived" }, { name: "resolved", value: "resolved" }))
            .addIntegerOption(o => o.setName("page").setDescription("Result page number").setRequired(false))
            .addIntegerOption(o => o.setName("page_size").setDescription("Results per page (5-20)").setRequired(false)),
        new discord_js_1.SlashCommandBuilder().setName("magicslots").setDescription("Play Magic Slots: 6 reels, enchanted symbols, and ultra bonus spin chances")
            .addIntegerOption(o => o.setName("bet").setDescription("Single spin bet").setRequired(true)),
        new discord_js_1.SlashCommandBuilder().setName("ticketworkload").setDescription("Admin: handler workload and SLA risk distribution")
            .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.Administrator)
            .addStringOption(o => o.setName("status").setDescription("Filter workflow status").setRequired(false).addChoices({ name: "new", value: "new" }, { name: "responded", value: "responded" }, { name: "waiting_user", value: "waiting_user" }, { name: "escalated", value: "escalated" }))
            .addStringOption(o => o.setName("priority").setDescription("Filter priority").setRequired(false).addChoices({ name: "low", value: "low" }, { name: "normal", value: "normal" }, { name: "high", value: "high" }))
            .addStringOption(o => o.setName("category").setDescription("Filter category").setRequired(false).addChoices({ name: "general", value: "general" }, { name: "bug", value: "bug" }, { name: "billing", value: "billing" }, { name: "appeal", value: "appeal" }, { name: "account", value: "account" }, { name: "report", value: "report" })),
        new discord_js_1.SlashCommandBuilder().setName("ticketnote").setDescription("Add a private handler note to a ticket")
            .addStringOption(o => o.setName("note").setDescription("Private internal note").setRequired(true))
            .addChannelOption(o => o.setName("ticket_channel").setDescription("Optional ticket channel").addChannelTypes(discord_js_1.ChannelType.GuildText).setRequired(false))
            .addStringOption(o => o.setName("ticket_channel_id").setDescription("Optional channel ID").setRequired(false)),
        new discord_js_1.SlashCommandBuilder().setName("tickettimeline").setDescription("View private timeline and notes for a ticket")
            .addChannelOption(o => o.setName("ticket_channel").setDescription("Optional ticket channel").addChannelTypes(discord_js_1.ChannelType.GuildText).setRequired(false))
            .addStringOption(o => o.setName("ticket_channel_id").setDescription("Optional channel ID").setRequired(false)),
        new discord_js_1.SlashCommandBuilder().setName("ticketmerge").setDescription("Merge a child ticket into a parent ticket")
            .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.ManageChannels)
            .addIntegerOption(o => o.setName("parent_ticket_id").setDescription("Parent ticket id").setRequired(true))
            .addIntegerOption(o => o.setName("child_ticket_id").setDescription("Child ticket id").setRequired(true)),
        new discord_js_1.SlashCommandBuilder().setName("ticketlink").setDescription("Link the current ticket as a child of another ticket")
            .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.ManageChannels)
            .addIntegerOption(o => o.setName("parent_ticket_id").setDescription("Parent ticket id").setRequired(true))
            .addChannelOption(o => o.setName("ticket_channel").setDescription("Optional ticket channel").addChannelTypes(discord_js_1.ChannelType.GuildText).setRequired(false))
            .addStringOption(o => o.setName("ticket_channel_id").setDescription("Optional channel ID").setRequired(false)),
        new discord_js_1.SlashCommandBuilder().setName("ticketexport").setDescription("Admin: export resolved ticket data to configured webhook")
            .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.Administrator)
            .addIntegerOption(o => o.setName("limit").setDescription("Number of tickets to export (1-50)").setRequired(false)),
        new discord_js_1.SlashCommandBuilder().setName("ticketretention").setDescription("Admin: configure retention and purge resolved ticket history")
            .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.Administrator)
            .addIntegerOption(o => o.setName("days").setDescription("Retention days for resolved tickets").setRequired(false))
            .addBooleanOption(o => o.setName("purge_now").setDescription("Run purge immediately").setRequired(false)),
        new discord_js_1.SlashCommandBuilder().setName("giveaway").setDescription("Admin: create a button-entry giveaway")
            .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.Administrator)
            .addStringOption(o => o.setName("prize").setDescription("Prize title").setRequired(true))
            .addStringOption(o => o.setName("duration").setDescription("Duration like 30m, 6h, 2d").setRequired(true))
            .addIntegerOption(o => o.setName("winners").setDescription("Number of winners").setRequired(false))
            .addStringOption(o => o.setName("description").setDescription("Optional giveaway description").setRequired(false))
            .addChannelOption(o => o.setName("channel").setDescription("Channel to post giveaway in").addChannelTypes(discord_js_1.ChannelType.GuildText).setRequired(false))
            .addRoleOption(o => o.setName("role_required").setDescription("Optional role required to enter").setRequired(false))
            .addRoleOption(o => o.setName("mention_role").setDescription("Optional role mention for the giveaway alert").setRequired(false))
            .addUserOption(o => o.setName("mention_user").setDescription("Optional user mention for the giveaway alert").setRequired(false))
            .addBooleanOption(o => o.setName("ping_everyone").setDescription("Mention everyone when posting the giveaway").setRequired(false)),
        new discord_js_1.SlashCommandBuilder().setName("itemgiveaway").setDescription("Admin: create a raid-item giveaway with automatic reward delivery")
            .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.Administrator)
            .addStringOption(o => o.setName("item").setDescription("Raid item id").setRequired(true).setAutocomplete(true))
            .addIntegerOption(o => o.setName("quantity").setDescription("Quantity each winner receives").setRequired(true))
            .addStringOption(o => o.setName("duration").setDescription("Duration like 30m, 6h, 2d").setRequired(true))
            .addIntegerOption(o => o.setName("winners").setDescription("Number of winners").setRequired(false))
            .addStringOption(o => o.setName("title").setDescription("Optional display title override").setRequired(false))
            .addStringOption(o => o.setName("description").setDescription("Optional giveaway description").setRequired(false))
            .addChannelOption(o => o.setName("channel").setDescription("Channel to post giveaway in").addChannelTypes(discord_js_1.ChannelType.GuildText).setRequired(false))
            .addRoleOption(o => o.setName("role_required").setDescription("Optional role required to enter").setRequired(false))
            .addRoleOption(o => o.setName("mention_role").setDescription("Optional role mention for the giveaway alert").setRequired(false))
            .addUserOption(o => o.setName("mention_user").setDescription("Optional user mention for the giveaway alert").setRequired(false))
            .addBooleanOption(o => o.setName("ping_everyone").setDescription("Mention everyone when posting the giveaway").setRequired(false)),
        new discord_js_1.SlashCommandBuilder().setName("raidgiveawaypanel").setDescription("Post the admin raid-item giveaway panel in this channel")
            .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.ManageChannels),
        new discord_js_1.SlashCommandBuilder().setName("giveawayedit").setDescription("Admin: extend or shorten an active giveaway")
            .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.Administrator)
            .addIntegerOption(o => o.setName("id").setDescription("Giveaway id").setRequired(true))
            .addStringOption(o => o.setName("duration").setDescription("Adjustment like 30m, 6h, 2d, -15m").setRequired(true)),
        new discord_js_1.SlashCommandBuilder().setName("giveawayend").setDescription("Admin: end an active giveaway immediately")
            .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.Administrator)
            .addIntegerOption(o => o.setName("id").setDescription("Giveaway id").setRequired(true)),
        new discord_js_1.SlashCommandBuilder().setName("giveawayreroll").setDescription("Admin: reroll winners for a finished giveaway")
            .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.Administrator)
            .addIntegerOption(o => o.setName("id").setDescription("Giveaway id").setRequired(true)),
        new discord_js_1.SlashCommandBuilder().setName("giveawaylist").setDescription("Admin: list recent giveaways")
            .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.Administrator),
        new discord_js_1.SlashCommandBuilder().setName("staff").setDescription("Staff desk: case history, checklists, knowledge base, settings, and health"),
        new discord_js_1.SlashCommandBuilder().setName("setmodlog").setDescription("Set the moderation log channel")
            .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.Administrator)
            .addChannelOption(o => o.setName("channel").setDescription("Log channel").addChannelTypes(discord_js_1.ChannelType.GuildText).setRequired(true)),
        new discord_js_1.SlashCommandBuilder().setName("setlockdown").setDescription("Set the protected lockdown channel")
            .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.Administrator)
            .addChannelOption(o => o.setName("channel").setDescription("Lockdown channel").addChannelTypes(discord_js_1.ChannelType.GuildText).setRequired(true)),
        new discord_js_1.SlashCommandBuilder().setName("lockdownnotice").setDescription("Post a loud caution notice in the lockdown channel")
            .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.Administrator),
        new discord_js_1.SlashCommandBuilder().setName("modconfig").setDescription("Show moderation configuration")
            .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.Administrator),
        new discord_js_1.SlashCommandBuilder().setName("warn").setDescription("Warn a member and record a case")
            .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.Administrator)
            .addUserOption(o => o.setName("user").setDescription("Member to warn").setRequired(true))
            .addStringOption(o => o.setName("reason").setDescription("Reason for warning").setRequired(true)),
        new discord_js_1.SlashCommandBuilder().setName("warnings").setDescription("View warnings for a user")
            .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.Administrator)
            .addUserOption(o => o.setName("user").setDescription("User").setRequired(true)),
        new discord_js_1.SlashCommandBuilder().setName("clearwarnings").setDescription("Clear all warnings for a user")
            .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.Administrator)
            .addUserOption(o => o.setName("user").setDescription("User").setRequired(true)),
        new discord_js_1.SlashCommandBuilder().setName("tempban").setDescription("Ban a user temporarily")
            .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.Administrator)
            .addUserOption(o => o.setName("user").setDescription("User to ban").setRequired(true))
            .addStringOption(o => o.setName("duration").setDescription("e.g. 30m, 6h, 2d").setRequired(true))
            .addStringOption(o => o.setName("reason").setDescription("Reason").setRequired(false)),
        new discord_js_1.SlashCommandBuilder().setName("purge").setDescription("Bulk delete recent messages")
            .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.Administrator)
            .addIntegerOption(o => o.setName("amount").setDescription("2-100 messages").setRequired(true))
            .addUserOption(o => o.setName("user").setDescription("Only delete messages from this user").setRequired(false)),
        new discord_js_1.SlashCommandBuilder().setName("announce").setDescription("Admin: post a custom embed announcement")
            .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.Administrator)
            .addStringOption(o => o.setName("title").setDescription("Embed title").setRequired(true))
            .addStringOption(o => o.setName("description").setDescription("Embed description").setRequired(true))
            .addStringOption(o => o.setName("color").setDescription("Hex color like #22c55e or 22c55e").setRequired(false))
            .addStringOption(o => o.setName("footer").setDescription("Optional footer text").setRequired(false))
            .addStringOption(o => o.setName("image_url").setDescription("Optional image URL").setRequired(false))
            .addChannelOption(o => o.setName("channel").setDescription("Target channel (defaults to current channel)").addChannelTypes(discord_js_1.ChannelType.GuildText).setRequired(false))
    ];
}
