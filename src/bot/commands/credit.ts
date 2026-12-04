import { BOT_OWNER_USER_ID } from "../core/config";
import { appendAuditEvent } from "../core/audit";
import { buildGuildFnCreditReport } from "../core/fnCredit";
import type { CommandHandlerMap } from "./registry";

export const fnCreditCommands: CommandHandlerMap = {
    fncredit: async interaction => {
        if (interaction.user.id !== BOT_OWNER_USER_ID) throw new Error("FN Credit backend access is Owner-only.");
        if (!interaction.guild) throw new Error("FN Credit is available only inside the server.");
        const user = interaction.options.getUser("user", true);
        appendAuditEvent("fn_credit_viewed", {
            actorId: interaction.user.id, guildId: interaction.guild.id, targetUserId: user.id
        });
        return JSON.stringify({
            embed: (await buildGuildFnCreditReport(interaction.guild, user)).toJSON()
        });
    }
};
