"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.client = void 0;
// The shared discord.js client instance.
const discord_js_1 = require("discord.js");
const componentsV2_1 = require("../ui/componentsV2");
exports.client = new discord_js_1.Client({
    partials: [discord_js_1.Partials.Message],
    intents: [
        discord_js_1.GatewayIntentBits.Guilds,
        discord_js_1.GatewayIntentBits.GuildMembers,
        discord_js_1.GatewayIntentBits.GuildMessages,
        discord_js_1.GatewayIntentBits.MessageContent,
        discord_js_1.GatewayIntentBits.GuildVoiceStates
    ]
});
(0, componentsV2_1.installComponentsV2)(exports.client.rest);
