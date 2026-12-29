// The shared discord.js client instance.
import { Client, GatewayIntentBits, Partials } from "discord.js";
import { installComponentsV2 } from "../ui/componentsV2";

export const client = new Client({
    partials: [Partials.Message],
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildVoiceStates
    ]
});

installComponentsV2(client.rest);
