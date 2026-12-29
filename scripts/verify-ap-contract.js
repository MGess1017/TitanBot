/* eslint-disable no-console */
require("ts-node/register/transpile-only");

const { OWNER_VALUE_FIELDS } = require("../src/game/ownerControls");
const { MODERATOR_ACCESS_POINT_THRESHOLD } = require("../src/features/moderationCases");
const { getAccessPointBadge } = require("../src/bot/pmc/visuals");
const { getPoints } = require("../src/utils");
const { buildSlashCommands } = require("../src/commands/slashCatalog");
const { RAID_MAP_CHOICES, RAID_CONDITIONS } = require("../src/raid/domain");

const errors = [];
const check = (condition, message) => {
  if (!condition) errors.push(message);
};

check(OWNER_VALUE_FIELDS.modPoints === "Access Points", "Owner field label for modPoints changed.");
check(MODERATOR_ACCESS_POINT_THRESHOLD === 1000, "AP moderation threshold changed from 1,000.");
check(
  getAccessPointBadge(0).label.startsWith("Recruit")
  && getAccessPointBadge(250).label.startsWith("Operator")
  && getAccessPointBadge(500).label.startsWith("Veteran")
  && getAccessPointBadge(1000).label.startsWith("Elite"),
  "Access Point badge thresholds changed."
);

const pointsCommand = buildSlashCommands({
  raidConditionChoices: RAID_CONDITIONS.map(condition => ({ name: condition.label, value: condition.key })),
  raidMapChoices: RAID_MAP_CHOICES
}).find(command => command.name === "points");
check(Boolean(pointsCommand), "The /points AP read command is missing.");
check(typeof getPoints === "function", "AP read function changed.");

if (errors.length) {
  console.error("AP contract verification failed.");
  for (const error of errors) console.error(`- ${error}`);
  process.exit(1);
}

console.log("AP contract verification passed.");
console.log("- AP label, threshold, badge levels, and public read command remain unchanged.");
