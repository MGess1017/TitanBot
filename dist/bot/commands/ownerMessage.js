"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ownerMessageCommands = void 0;
const audit_1 = require("../core/audit");
exports.ownerMessageCommands = {
    botmessage: async (interaction) => {
        if (!interaction.guild)
            throw new Error("This command can only be used in a server.");
        const guild = await interaction.guild.fetch();
        if (guild.ownerId !== interaction.user.id)
            throw new Error("Only the current Discord server owner can send messages through the bot.");
        const content = interaction.options.getString("message", true);
        const selectedUser = interaction.options.getUser("user");
        const userId = interaction.options.getString("user_id");
        const selectedChannel = interaction.options.getChannel("channel");
        if (!content.trim() || content.length > 2000)
            throw new Error("Enter a message between 1 and 2,000 characters.");
        if (Number(Boolean(selectedUser)) + Number(Boolean(userId)) + Number(Boolean(selectedChannel)) !== 1) {
            throw new Error("Choose exactly one destination: user, user_id, or channel.");
        }
        if (userId && !/^\d{17,20}$/.test(userId))
            throw new Error("Enter a valid Discord user ID.");
        const payload = { content, allowedMentions: { parse: [] } };
        if (selectedChannel) {
            const channel = await guild.channels.fetch(selectedChannel.id);
            if (!channel || !channel.isTextBased() || !("send" in channel)) {
                throw new Error("The selected channel is unavailable or cannot receive messages.");
            }
            const sent = await channel.send(payload);
            (0, audit_1.appendAuditEvent)("owner_message_sent", {
                actorId: interaction.user.id, guildId: guild.id, destination: "channel", destinationId: channel.id, messageId: sent.id
            });
            return `Message sent to <#${channel.id}>.`;
        }
        let user = selectedUser;
        if (!user) {
            if (!userId)
                throw new Error("Choose a user to message.");
            user = await interaction.client.users.fetch(userId);
        }
        const sent = await user.send(payload);
        (0, audit_1.appendAuditEvent)("owner_message_sent", {
            actorId: interaction.user.id, guildId: guild.id, destination: "dm", destinationId: user.id, messageId: sent.id
        });
        return `Direct message sent to ${user.tag || user.id}.`;
    }
};
