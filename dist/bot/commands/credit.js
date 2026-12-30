"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.fnCreditCommands = void 0;
const config_1 = require("../core/config");
const audit_1 = require("../core/audit");
const fnCredit_1 = require("../core/fnCredit");
exports.fnCreditCommands = {
    fncredit: async (interaction) => {
        if (interaction.user.id !== config_1.BOT_OWNER_USER_ID)
            throw new Error("FN Credit backend access is Owner-only.");
        if (!interaction.guild)
            throw new Error("FN Credit is available only inside the server.");
        const user = interaction.options.getUser("user", true);
        (0, audit_1.appendAuditEvent)("fn_credit_viewed", {
            actorId: interaction.user.id, guildId: interaction.guild.id, targetUserId: user.id
        });
        return JSON.stringify({
            embed: (await (0, fnCredit_1.buildGuildFnCreditReport)(interaction.guild, user)).toJSON()
        });
    }
};
