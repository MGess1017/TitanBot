"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.TEMP_VOICE_PANEL_BUTTON_ID = exports.TEMP_VOICE_PANEL_CHANNEL_NAME = exports.TEMP_VOICE_CATEGORY_ID = exports.STORE_MANAGER_USER_ID = exports.STORE_CHANNEL_ID = exports.STORE_ADMIN_CHANNEL_ID = exports.STAFF_WORKSPACE_USER_IDS = exports.OWNER_PANEL_USER_IDS = exports.BOT_OWNER_USER_ID = exports.OWNER_PANEL_CHANNEL_ID = exports.STAFF_EMBED_CHANNEL_ID = exports.ROLE_SELECTOR_CHANNEL_ID = exports.LFG_POST_CHANNEL_ID = exports.LFG_PANEL_CHANNEL_ID = exports.PLAYER_COUNT_CHANNEL_ID = exports.JOIN_WELCOME_CHANNEL_ID = exports.TICKET_TRANSCRIPT_DIR = exports.TICKET_DATA_FILE = exports.OPS_DEAD_LETTER_FILE = exports.METRICS_DATA_FILE = exports.BALANCE_TELEMETRY_FILE = exports.EVENT_LOG_FILE = exports.POINTS_BACKUP_FILE = exports.POINTS_DATA_FILE = exports.MAX_XP_ROLE_THRESHOLD = exports.XP_ROLE_METRICS_FILE = exports.XP_ROLE_DEAD_LETTER_FILE = exports.XP_ROLE_DATA_FILE = exports.GIVEAWAY_DATA_FILE = exports.TRADE_DATA_FILE = exports.MOD_DATA_FILE = exports.MIN_RAID_BET = exports.MIN_BET = exports.PREFIX = exports.BACKUP_STALE_WARNING_MS = exports.UNCLAIMED_TICKET_AUTO_CLOSE_MS = exports.HEALTH_WATCHDOG_INTERVAL_MS = exports.WEEKLY_BALANCE_REPORT_MS = exports.DAILY_HEALTH_REPORT_MS = exports.RAID_COOLDOWN_MS = exports.MESSAGE_XP_GAIN = exports.ENABLE_STARTUP_DEPLOYMENT_SUMMARY = exports.ENABLE_STARTUP_AUTOPANELS = exports.STRICT_ENV_REQUIRED = exports.OPS_ALERT_WEBHOOK_URL = exports.HEALTH_REPORT_CHANNEL_ID = exports.ACTIVITY_CHANNEL_ID = exports.DISCORD_GUILD_ID = exports.WHATS_NEW_CHANNEL_ID = exports.CHECKPOINT_CARD_CHANNEL_ID = void 0;
exports.MAX_CLOSED_GIVEAWAYS = exports.CLOSED_GIVEAWAY_RETENTION_MS = exports.MAX_CLOSED_TRADES = exports.CLOSED_TRADE_RETENTION_MS = exports.MOD_LOG_EVENT_RETENTION_MS = exports.TICKET_CREATE_LOCK_MAX_AGE_MS = exports.OPS_ALERT_RETENTION_MS = exports.IN_MEMORY_STATE_PRUNE_INTERVAL_MS = exports.CASINO_ACTION_RATE_LIMIT_WINDOW_MS = exports.COMMAND_RATE_LIMIT_WINDOW_MS = exports.COMMAND_IDEMPOTENCY_WINDOW_MS = exports.OPS_ALERT_COOLDOWN_MS = exports.ARMY_ICON_URL = exports.SUPPORT_REVIEW_FILE = exports.TICKET_EXPORT_WEBHOOK_URL = exports.WHATS_NEW_FILE = exports.ANTI_RAID_INCIDENT_FILE = exports.KNOWLEDGE_BASE_FILE = exports.BOT_SETTINGS_FILE = exports.DEPLOYMENT_SUMMARY_CHANNEL_ID = exports.MOD_LOG_CHANNEL_ID = exports.WELCOME_PANEL_CHANNEL_ID = exports.BOT_FEATURE_BRIEF_CHANNEL_ID = exports.REPORT_LOG_CHANNEL_ID = exports.REPORT_ADMIN_PANEL_CHANNEL_ID = exports.GIVEAWAY_CHANNEL_ID = exports.REPORT_PANEL_CHANNEL_ID = exports.PERMANENT_TICKET_PANEL_CHANNEL_ID = exports.TICKET_DEFAULT_CATEGORY_ID = exports.TICKET_HANDLER_ROLE_ID = exports.SELF_ROLE_SELECTOR_ROLES = exports.VOICE_XP_REMAINDER_TTL_MS = exports.VOICE_XP_TICK_MS = void 0;
// Environment-driven channel/role IDs, data file paths, and tuning constants.
const discord_js_1 = require("discord.js");
const path_1 = __importDefault(require("path"));
require("./env");
const env_1 = require("./env");
const paths_1 = require("./paths");
exports.CHECKPOINT_CARD_CHANNEL_ID = process.env.CHECKPOINT_CARD_CHANNEL_ID || "1567414626273202286";
exports.WHATS_NEW_CHANNEL_ID = process.env.WHATS_NEW_CHANNEL_ID || "1554331042293485649";
exports.DISCORD_GUILD_ID = process.env.DISCORD_GUILD_ID || "";
exports.ACTIVITY_CHANNEL_ID = process.env.DISCORD_ACTIVITY_CHANNEL_ID || "";
exports.HEALTH_REPORT_CHANNEL_ID = process.env.HEALTH_REPORT_CHANNEL_ID || exports.ACTIVITY_CHANNEL_ID || "";
exports.OPS_ALERT_WEBHOOK_URL = process.env.OPS_ALERT_WEBHOOK_URL || "";
exports.STRICT_ENV_REQUIRED = (0, env_1.readEnvFlag)("STRICT_ENV_REQUIRED", false);
exports.ENABLE_STARTUP_AUTOPANELS = (0, env_1.readEnvFlag)("ENABLE_STARTUP_AUTOPANELS", true);
exports.ENABLE_STARTUP_DEPLOYMENT_SUMMARY = (0, env_1.readEnvFlag)("ENABLE_STARTUP_DEPLOYMENT_SUMMARY", true);
exports.MESSAGE_XP_GAIN = 100;
exports.RAID_COOLDOWN_MS = 5 * 1000;
exports.DAILY_HEALTH_REPORT_MS = 24 * 60 * 60 * 1000;
exports.WEEKLY_BALANCE_REPORT_MS = 7 * 24 * 60 * 60 * 1000;
exports.HEALTH_WATCHDOG_INTERVAL_MS = 10 * 60 * 1000;
exports.UNCLAIMED_TICKET_AUTO_CLOSE_MS = 30 * 60 * 1000;
exports.BACKUP_STALE_WARNING_MS = 7 * 24 * 60 * 60 * 1000;
exports.PREFIX = "$";
exports.MIN_BET = 1;
exports.MIN_RAID_BET = 10;
exports.MOD_DATA_FILE = path_1.default.resolve(paths_1.BOT_SRC_DIR, "../src/data/moderation.json");
exports.TRADE_DATA_FILE = path_1.default.resolve(paths_1.BOT_SRC_DIR, "../src/data/trades.json");
exports.GIVEAWAY_DATA_FILE = path_1.default.resolve(paths_1.BOT_SRC_DIR, "../src/data/giveaways.json");
exports.XP_ROLE_DATA_FILE = path_1.default.resolve(paths_1.BOT_SRC_DIR, "../src/data/xp-roles.json");
exports.XP_ROLE_DEAD_LETTER_FILE = path_1.default.resolve(paths_1.BOT_SRC_DIR, "../src/data/xp-role-dead-letter.json");
exports.XP_ROLE_METRICS_FILE = path_1.default.resolve(paths_1.BOT_SRC_DIR, "../src/data/xp-role-metrics.json");
exports.MAX_XP_ROLE_THRESHOLD = 500000000;
exports.POINTS_DATA_FILE = path_1.default.resolve(paths_1.BOT_SRC_DIR, "../src/data/points.json");
exports.POINTS_BACKUP_FILE = `${exports.POINTS_DATA_FILE}.bak`;
exports.EVENT_LOG_FILE = path_1.default.resolve(paths_1.BOT_SRC_DIR, "../src/data/events.jsonl");
exports.BALANCE_TELEMETRY_FILE = path_1.default.resolve(paths_1.BOT_SRC_DIR, "../src/data/balance-telemetry.json");
exports.METRICS_DATA_FILE = path_1.default.resolve(paths_1.BOT_SRC_DIR, "../src/data/runtime-metrics.json");
exports.OPS_DEAD_LETTER_FILE = path_1.default.resolve(paths_1.BOT_SRC_DIR, "../src/data/ops-alert-dead-letter.jsonl");
exports.TICKET_DATA_FILE = path_1.default.resolve(paths_1.BOT_SRC_DIR, "../src/data/tickets.json");
exports.TICKET_TRANSCRIPT_DIR = path_1.default.resolve(paths_1.BOT_SRC_DIR, "../src/data/ticket-transcripts");
const DEFAULT_TICKET_HANDLER_ROLE_ID = "1506184638207361145";
const DEFAULT_TICKET_DEFAULT_CATEGORY_ID = "1523411322430296228";
const DEFAULT_PERMANENT_TICKET_PANEL_CHANNEL_ID = "1506119505720377434";
const DEFAULT_REPORT_PANEL_CHANNEL_ID = DEFAULT_PERMANENT_TICKET_PANEL_CHANNEL_ID;
const DEFAULT_GIVEAWAY_CHANNEL_ID = "1535059013912363008";
const DEFAULT_REPORT_ADMIN_PANEL_CHANNEL_ID = "1535132577059307583";
const DEFAULT_REPORT_LOG_CHANNEL_ID = "1535135958788341770";
const DEFAULT_BOT_FEATURE_BRIEF_CHANNEL_ID = "1528998695624773714";
const DEFAULT_WELCOME_PANEL_CHANNEL_ID = "";
exports.JOIN_WELCOME_CHANNEL_ID = "1562377046389166121";
exports.PLAYER_COUNT_CHANNEL_ID = "1527571592320651285";
exports.LFG_PANEL_CHANNEL_ID = "1527571592320651285";
exports.LFG_POST_CHANNEL_ID = "1570579425832214568";
exports.ROLE_SELECTOR_CHANNEL_ID = "1578327971503149157";
exports.STAFF_EMBED_CHANNEL_ID = "1569627148736659466";
exports.OWNER_PANEL_CHANNEL_ID = "1569954324136722562";
exports.BOT_OWNER_USER_ID = "402639384756879360";
exports.OWNER_PANEL_USER_IDS = ["807001514287169587", "402639384756879360"];
exports.STAFF_WORKSPACE_USER_IDS = [
    "402639384756879360",
    "982100681471176735",
    "1517355213940457516",
    "807001514287169587"
];
exports.STORE_ADMIN_CHANNEL_ID = "1569956286181937274";
exports.STORE_CHANNEL_ID = "1569955515205685329";
exports.STORE_MANAGER_USER_ID = "807001514287169587";
exports.TEMP_VOICE_CATEGORY_ID = "1523417152441421888";
exports.TEMP_VOICE_PANEL_CHANNEL_NAME = "create-your-vc";
exports.TEMP_VOICE_PANEL_BUTTON_ID = "temporary_vc:create";
exports.VOICE_XP_TICK_MS = 15000;
exports.VOICE_XP_REMAINDER_TTL_MS = 24 * 60 * 60 * 1000;
exports.SELF_ROLE_SELECTOR_ROLES = [
    { id: "1523420005708861632", label: "Role ID number 1", buttonId: "self_role_selector:role_one", style: discord_js_1.ButtonStyle.Success },
    { id: "1491494698798551192", label: "Role ID number 2", buttonId: "self_role_selector:role_two", style: discord_js_1.ButtonStyle.Secondary, emoji: "🟨" },
    { roleName: "Rs3", label: "Rs3", buttonId: "self_role_selector:rs3", style: discord_js_1.ButtonStyle.Primary }
];
const DEFAULT_MOD_LOG_CHANNEL_ID = "1529643338041659573";
const DEFAULT_DEPLOYMENT_SUMMARY_CHANNEL_ID = "1534712078089060583";
exports.TICKET_HANDLER_ROLE_ID = process.env.TICKET_HANDLER_ROLE_ID || DEFAULT_TICKET_HANDLER_ROLE_ID;
exports.TICKET_DEFAULT_CATEGORY_ID = process.env.TICKET_DEFAULT_CATEGORY_ID || DEFAULT_TICKET_DEFAULT_CATEGORY_ID;
exports.PERMANENT_TICKET_PANEL_CHANNEL_ID = process.env.PERMANENT_TICKET_PANEL_CHANNEL_ID || DEFAULT_PERMANENT_TICKET_PANEL_CHANNEL_ID;
exports.REPORT_PANEL_CHANNEL_ID = process.env.REPORT_PANEL_CHANNEL_ID || DEFAULT_REPORT_PANEL_CHANNEL_ID;
exports.GIVEAWAY_CHANNEL_ID = process.env.GIVEAWAY_CHANNEL_ID || DEFAULT_GIVEAWAY_CHANNEL_ID;
exports.REPORT_ADMIN_PANEL_CHANNEL_ID = process.env.REPORT_ADMIN_PANEL_CHANNEL_ID || DEFAULT_REPORT_ADMIN_PANEL_CHANNEL_ID;
exports.REPORT_LOG_CHANNEL_ID = process.env.REPORT_LOG_CHANNEL_ID || DEFAULT_REPORT_LOG_CHANNEL_ID;
exports.BOT_FEATURE_BRIEF_CHANNEL_ID = process.env.BOT_FEATURE_BRIEF_CHANNEL_ID || DEFAULT_BOT_FEATURE_BRIEF_CHANNEL_ID;
exports.WELCOME_PANEL_CHANNEL_ID = process.env.WELCOME_PANEL_CHANNEL_ID || DEFAULT_WELCOME_PANEL_CHANNEL_ID;
exports.MOD_LOG_CHANNEL_ID = process.env.MOD_LOG_CHANNEL_ID || DEFAULT_MOD_LOG_CHANNEL_ID;
exports.DEPLOYMENT_SUMMARY_CHANNEL_ID = process.env.DEPLOYMENT_SUMMARY_CHANNEL_ID || DEFAULT_DEPLOYMENT_SUMMARY_CHANNEL_ID;
exports.BOT_SETTINGS_FILE = path_1.default.resolve(paths_1.BOT_SRC_DIR, "../src/data/bot-settings.json");
exports.KNOWLEDGE_BASE_FILE = path_1.default.resolve(paths_1.BOT_SRC_DIR, "../src/data/knowledge-base.json");
exports.ANTI_RAID_INCIDENT_FILE = path_1.default.resolve(paths_1.BOT_SRC_DIR, "../src/data/anti-raid-incidents.json");
exports.WHATS_NEW_FILE = path_1.default.resolve(paths_1.BOT_SRC_DIR, "../src/data/whats-new.json");
exports.TICKET_EXPORT_WEBHOOK_URL = process.env.TICKET_EXPORT_WEBHOOK_URL || "";
exports.SUPPORT_REVIEW_FILE = path_1.default.resolve(paths_1.BOT_SRC_DIR, "../src/data/support-reviews.json");
exports.ARMY_ICON_URL = "https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1fa96.png";
exports.OPS_ALERT_COOLDOWN_MS = 60 * 1000;
exports.COMMAND_IDEMPOTENCY_WINDOW_MS = Math.max(0, Number(process.env.COMMAND_IDEMPOTENCY_WINDOW_MS || 15000));
exports.COMMAND_RATE_LIMIT_WINDOW_MS = 1500;
exports.CASINO_ACTION_RATE_LIMIT_WINDOW_MS = 1200;
exports.IN_MEMORY_STATE_PRUNE_INTERVAL_MS = 5 * 60 * 1000;
exports.OPS_ALERT_RETENTION_MS = Math.max(15 * 60 * 1000, exports.OPS_ALERT_COOLDOWN_MS * 4);
exports.TICKET_CREATE_LOCK_MAX_AGE_MS = 5 * 60 * 1000;
exports.MOD_LOG_EVENT_RETENTION_MS = 2 * 60 * 1000;
exports.CLOSED_TRADE_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;
exports.MAX_CLOSED_TRADES = 2000;
exports.CLOSED_GIVEAWAY_RETENTION_MS = 60 * 24 * 60 * 60 * 1000;
exports.MAX_CLOSED_GIVEAWAYS = 1000;
