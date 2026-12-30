"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.bankingCommands = void 0;
const clans_1 = require("../core/clans");
const audit_1 = require("../core/audit");
const metrics_1 = require("../core/metrics");
const banking_1 = require("../economy/banking");
exports.bankingCommands = {
    banking: async (interaction) => {
        if (!interaction.guild)
            throw new Error("Banking is available only in a server.");
        const guild = interaction.guild;
        const actorId = interaction.user.id;
        const action = interaction.options.getString("action", true);
        const store = (0, clans_1.getClanStore)();
        let clan = store.forUser(guild.id, actorId);
        if (action === "status") {
            const state = (0, banking_1.bankingStatus)(guild.id, actorId, clan);
            const cooldown = (at) => at > Date.now() ? `<t:${Math.ceil(at / 1000)}:R>` : "Ready";
            const latest = state.personal.history.slice(-3).reverse().map(row => `${row.actorId === actorId ? "Attacked" : "Defended"} ${row.kind}: ${row.success ? "attacker won" : "attacker failed"}, ${row.amount.toLocaleString()} FN Token$ (<t:${Math.floor(row.at / 1000)}:R>)`).join("\n") || "No raids yet.";
            const clanRecent = state.treasury ? [
                ...(state.treasury.transfers || []).map(row => ({ at: row.at, text: `${row.direction} ${row.amount.toLocaleString()} by <@${row.actorId}>` })),
                ...state.treasury.history.map(row => ({ at: row.at, text: `${row.target === `clan:${clan?.id}` ? "defended" : "attacked"}: ${row.success ? "attacker won" : "attacker failed"}, ${row.amount.toLocaleString()} FN Token$` }))
            ].sort((a, b) => b.at - a.at).slice(0, 3).map(row => `${row.text} (<t:${Math.floor(row.at / 1000)}:R>)`).join("\n") || "No treasury activity yet." : "";
            return `**Personal**\nWallet: ${state.wallet.toLocaleString()} • Bank: ${state.bank.toLocaleString()}\nRaids: ${state.personal.enabled ? "Opted in" : "Opted out"}\nBank cooldown: ${cooldown(state.personal.bankReadyAt)} • Wallet cooldown: ${cooldown(state.personal.walletReadyAt)}`
                + (clan && state.treasury ? `\n\n**${clan.name} [${clan.tag}] treasury**\nBalance: ${state.treasury.balance.toLocaleString()} • Raids: ${state.treasury.enabled ? "Opted in" : "Opted out"} • Bank cooldown: ${cooldown(state.treasury.bankReadyAt)}\n${clanRecent}` : "")
                + `\n\n**Recent personal raids**\n${latest}`;
        }
        if (action === "personal_on" || action === "personal_off") {
            (0, banking_1.setPersonalRaidEnabled)(guild.id, actorId, action === "personal_on");
            return `Personal bank raids and wallet PvP are ${action === "personal_on" ? "enabled" : "disabled"} for this server.`;
        }
        if (action === "clan_on" || action === "clan_off") {
            const revision = await store.flushStable();
            if (!store.isRevision(revision))
                throw new Error("Clan data changed. Please retry.");
            clan = store.forUser(guild.id, actorId);
            if (!clan)
                throw new Error("Join a clan first.");
            (0, banking_1.setClanRaidEnabled)(clan, actorId, action === "clan_on");
            return `Clan bank raids are ${action === "clan_on" ? "enabled" : "disabled"} for ${clan.name}.`;
        }
        if (action === "deposit" || action === "withdraw") {
            const revision = await store.flushStable();
            if (!store.isRevision(revision))
                throw new Error("Clan data changed. Please retry.");
            clan = store.forUser(guild.id, actorId);
            if (!clan)
                throw new Error("Join a clan first.");
            const amount = interaction.options.getInteger("amount");
            if (amount === null)
                throw new Error("Enter an amount.");
            const result = (0, banking_1.transferClanFunds)(clan, actorId, amount, action);
            (0, audit_1.appendAuditEvent)("clan_treasury_transfer", { guildId: guild.id, clanId: clan.id, actorId, action, amount });
            return `${action === "deposit" ? "Deposited" : "Withdrew"} ${amount.toLocaleString()} FN Token$.\nWallet: ${result.wallet.toLocaleString()} • Clan treasury: ${result.treasury.toLocaleString()}`;
        }
        if (action !== "bank_raid" && action !== "wallet_raid")
            throw new Error("Choose a valid banking action.");
        const targetUser = interaction.options.getUser("user");
        const targetTag = interaction.options.getString("clan_tag")?.trim().toUpperCase();
        if (Number(Boolean(targetUser)) + Number(Boolean(targetTag)) !== 1)
            throw new Error("Choose exactly one target: user or clan_tag.");
        const asClan = interaction.options.getBoolean("as_clan") || false;
        if (asClan && !clan)
            throw new Error("Join a clan before raiding as a clan.");
        if (targetUser?.bot)
            throw new Error("Bot accounts cannot participate in raids.");
        if (targetUser)
            await guild.members.fetch(targetUser.id);
        if (asClan || targetTag) {
            const revision = await store.flushStable();
            if (!store.isRevision(revision))
                throw new Error("Clan data changed. Please retry.");
        }
        clan = store.forUser(guild.id, actorId);
        if (asClan && !clan)
            throw new Error("You are no longer in a clan.");
        const targetClan = targetTag ? store.list(guild.id).find(item => item.tag === targetTag) : null;
        if (targetTag && !targetClan)
            throw new Error("No clan with that tag was found in this server.");
        const target = targetUser ? { kind: "player", userId: targetUser.id }
            : targetClan ? { kind: "clan", clan: targetClan } : null;
        if (!target)
            throw new Error("Choose a raid target.");
        const receipt = (0, banking_1.conductBankRaid)({ guildId: guild.id, actorId, attackerClan: asClan ? clan : null,
            target, kind: action === "wallet_raid" ? "wallet" : "bank" });
        (0, audit_1.appendAuditEvent)("bank_raid", { guildId: guild.id, ...receipt });
        const notifyId = target.kind === "player" ? target.userId : target.clan.leaderId;
        (0, metrics_1.runAsyncWithBoundary)("bankRaidNotification", async () => {
            const recipient = await interaction.client.users.fetch(notifyId);
            await recipient.send({
                content: `Your ${target.kind === "clan" ? "clan treasury" : receipt.kind} was raided in **${guild.name}**. The attacker ${receipt.success ? `won ${receipt.amount.toLocaleString()} FN Token$` : "failed"}. Use \`/banking action:View banking status\` for recent activity.`,
                allowedMentions: { parse: [] }
            });
        });
        return `**${receipt.success ? "Raid succeeded" : "Raid failed"}**\nSuccess chance: ${(receipt.chance * 100).toFixed(1)}%\nLoot: ${receipt.amount.toLocaleString()} FN Token$${asClan ? " to your clan treasury" : " to your wallet"}.\nReceipt: \`${receipt.id}\``;
    }
};
