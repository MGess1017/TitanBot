// The merged slash command handler map. Add new command groups here.
import { type CommandHandlerMap } from "./registry";
import { generalCommands } from "./general";
import { adminCommands } from "./admin";
import { staffTicketCommands, ticketReportCommands } from "./tickets";
import { giveawayCommands } from "./giveaways";
import { raidEconomyCommands } from "./raids";
import { casinoCommands } from "./casino";
import { moderationSlashCommands } from "./moderation";
import { fnCreditCommands } from "./credit";
import { petCommands } from "./pets";
import { ownerMessageCommands } from "./ownerMessage";
import { bankingCommands } from "./banking";

export const commandHandlers: CommandHandlerMap = {
    ...generalCommands,
    ...adminCommands,
    ...ticketReportCommands,
    ...giveawayCommands,
    ...staffTicketCommands,
    ...raidEconomyCommands,
    ...casinoCommands,
    ...moderationSlashCommands,
    ...fnCreditCommands,
    ...petCommands,
    ...ownerMessageCommands,
    ...bankingCommands
};
