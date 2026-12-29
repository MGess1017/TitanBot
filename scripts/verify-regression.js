/* eslint-disable no-console */
require("ts-node/register/transpile-only");

const { buildSlashCommands } = require("../src/commands/slashCatalog");
const { RAID_MAP_CHOICES, RAID_CONDITIONS } = require("../src/raid/domain");
const { MODERATOR_ACCESS_POINT_THRESHOLD } = require("../src/features/moderationCases");
const { readBotSource } = require("./lib/bot-source");

const source = readBotSource();

const adminCommands = [
  "addpoints",
  "timeout",
  "kick",
  "setmodlog",
  "modconfig",
  "warn",
  "warnings",
  "clearwarnings",
  "tempban",
  "purge",
  "health",
  "incident",
  "xpverify",
  "rolesanity",
  "ticketsanity",
  "announce",
  "reportintake",
  "reportprofile",
  "reportanalytics"
];

const failures = [];

const slashCommands = buildSlashCommands({
  raidConditionChoices: RAID_CONDITIONS.map(condition => ({ name: condition.label, value: condition.key })),
  raidMapChoices: RAID_MAP_CHOICES
});
const slashByName = new Map(slashCommands.map(command => [command.name, command.toJSON()]));

for (const name of adminCommands) {
  const slash = slashByName.get(name);
  if (!slash || !slash.default_member_permissions) {
    failures.push(`Slash command '${name}' is missing Administrator default permission.`);
  }

  const runtimeGate = new RegExp(`${name}\\s*:\\s*async\\s+interaction\\s*=>\\s*\\{[\\s\\S]{0,240}?requireAdministrator\\(interaction\\)`);
  if (!runtimeGate.test(source)) {
    failures.push(`Handler '${name}' is missing runtime requireAdministrator(interaction) guard.`);
  }
}

const banSlash = slashByName.get("ban");
if (!banSlash || banSlash.default_member_permissions) {
  failures.push("Slash command 'ban' must be runtime-authorized instead of hidden by Administrator default permission.");
}
const banReason = banSlash?.options?.find(option => option.name === "reason");
if (!banReason?.required || banReason.max_length !== 500) {
  failures.push("Slash command 'ban' must require a 1-500 character accountability reason.");
}
if (!/ban\s*:\s*async\s+interaction\s*=>\s*\{[\s\S]{0,1200}?authorizeModerationAction\(interaction,\s*target\.id,\s*"ban"\)/.test(source)) {
  failures.push("Handler 'ban' is missing the AP-aware runtime authorization gate.");
}
if (MODERATOR_ACCESS_POINT_THRESHOLD !== 1_000) {
  failures.push("AP moderation threshold must remain 1,000 Access Points.");
}
if (!/throw new Error\(`Slash command count \$\{slashCommands\.length\} exceeds Discord's 100-command guild limit\.`\)/.test(source)) {
  failures.push("Startup must fail closed when the slash command catalog exceeds Discord's 100-command limit.");
}

const legacyPatterns = [
  { re: /setName\("setmodrole"\)/, label: "legacy setmodrole slash command" },
  { re: /\bsetmodrole\s*:\s*async\s+interaction\s*=>/, label: "legacy setmodrole handler" },
  { re: /\bmodRoleId\b/, label: "legacy modRoleId state" },
  { re: /Access Points threshold/, label: "legacy threshold moderation reason text" }
];

for (const pattern of legacyPatterns) {
  if (pattern.re.test(source)) {
    failures.push(`Found ${pattern.label}.`);
  }
}

if (failures.length > 0) {
  console.error("Regression verification failed.");
  for (const item of failures) console.error(`- ${item}`);
  process.exit(1);
}

console.log("Regression verification passed.");
console.log(`- Admin command guards checked: ${adminCommands.length + 1}`);
console.log(`- Legacy overlap checks: ${legacyPatterns.length}`);
