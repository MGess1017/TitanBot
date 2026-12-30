// Environment-driven channel/role IDs, data file paths, and tuning constants.
import { ButtonStyle } from "discord.js";
import path from "path";
import "./env";
import { readEnvFlag } from "./env";
import { BOT_SRC_DIR } from "./paths";

export const CHECKPOINT_CARD_CHANNEL_ID = process.env.CHECKPOINT_CARD_CHANNEL_ID || "1567414626273202286";

export const WHATS_NEW_CHANNEL_ID = process.env.WHATS_NEW_CHANNEL_ID || "1554331042293485649";
export const IGN_GAMES_NEWS_CHANNEL_ID = process.env.IGN_GAMES_NEWS_CHANNEL_ID || "1578535522488549550";
export const TARKOV_NEWS_CATEGORY_ID = process.env.TARKOV_NEWS_CATEGORY_ID || "1523417152441421888";
export const X_API_BEARER_TOKEN = process.env.X_API_BEARER_TOKEN || "";

export const DISCORD_GUILD_ID = process.env.DISCORD_GUILD_ID || "";
export const ACTIVITY_CHANNEL_ID = process.env.DISCORD_ACTIVITY_CHANNEL_ID || "";
export const HEALTH_REPORT_CHANNEL_ID = process.env.HEALTH_REPORT_CHANNEL_ID || ACTIVITY_CHANNEL_ID || "";
export const OPS_ALERT_WEBHOOK_URL = process.env.OPS_ALERT_WEBHOOK_URL || "";
export const STRICT_ENV_REQUIRED = readEnvFlag("STRICT_ENV_REQUIRED", false);
export const ENABLE_STARTUP_AUTOPANELS = readEnvFlag("ENABLE_STARTUP_AUTOPANELS", true);
export const ENABLE_STARTUP_DEPLOYMENT_SUMMARY = readEnvFlag("ENABLE_STARTUP_DEPLOYMENT_SUMMARY", true);
export const MESSAGE_XP_GAIN = 100;
export const RAID_COOLDOWN_MS = 5 * 1000;
export const DAILY_HEALTH_REPORT_MS = 24 * 60 * 60 * 1000;
export const WEEKLY_BALANCE_REPORT_MS = 7 * 24 * 60 * 60 * 1000;
export const HEALTH_WATCHDOG_INTERVAL_MS = 10 * 60 * 1000;
export const UNCLAIMED_TICKET_AUTO_CLOSE_MS = 30 * 60 * 1000;
export const BACKUP_STALE_WARNING_MS = 7 * 24 * 60 * 60 * 1000;
export const PREFIX = "$";
export const MIN_BET = 1;
export const MIN_RAID_BET = 10;
export const MOD_DATA_FILE = path.resolve(BOT_SRC_DIR, "../src/data/moderation.json");
export const TRADE_DATA_FILE = path.resolve(BOT_SRC_DIR, "../src/data/trades.json");
export const GIVEAWAY_DATA_FILE = path.resolve(BOT_SRC_DIR, "../src/data/giveaways.json");
export const XP_ROLE_DATA_FILE = path.resolve(BOT_SRC_DIR, "../src/data/xp-roles.json");
export const XP_ROLE_DEAD_LETTER_FILE = path.resolve(BOT_SRC_DIR, "../src/data/xp-role-dead-letter.json");
export const XP_ROLE_METRICS_FILE = path.resolve(BOT_SRC_DIR, "../src/data/xp-role-metrics.json");
export const MAX_XP_ROLE_THRESHOLD = 500_000_000;
export const POINTS_DATA_FILE = path.resolve(BOT_SRC_DIR, "../src/data/points.json");
export const POINTS_BACKUP_FILE = `${POINTS_DATA_FILE}.bak`;
export const XP_HIGH_WATER_FILE = path.resolve(BOT_SRC_DIR, "../src/data/xp-high-water.json");
export const EVENT_LOG_FILE = path.resolve(BOT_SRC_DIR, "../src/data/events.jsonl");
export const BALANCE_TELEMETRY_FILE = path.resolve(BOT_SRC_DIR, "../src/data/balance-telemetry.json");
export const METRICS_DATA_FILE = path.resolve(BOT_SRC_DIR, "../src/data/runtime-metrics.json");
export const OPS_DEAD_LETTER_FILE = path.resolve(BOT_SRC_DIR, "../src/data/ops-alert-dead-letter.jsonl");
export const TICKET_DATA_FILE = path.resolve(BOT_SRC_DIR, "../src/data/tickets.json");
export const TICKET_TRANSCRIPT_DIR = path.resolve(BOT_SRC_DIR, "../src/data/ticket-transcripts");
const DEFAULT_TICKET_HANDLER_ROLE_ID = "1506184638207361145";
const DEFAULT_TICKET_DEFAULT_CATEGORY_ID = "1523411322430296228";
const DEFAULT_PERMANENT_TICKET_PANEL_CHANNEL_ID = "1506119505720377434";
const DEFAULT_REPORT_PANEL_CHANNEL_ID = DEFAULT_PERMANENT_TICKET_PANEL_CHANNEL_ID;
const DEFAULT_GIVEAWAY_CHANNEL_ID = "1535059013912363008";
const DEFAULT_REPORT_ADMIN_PANEL_CHANNEL_ID = "1535132577059307583";
const DEFAULT_REPORT_LOG_CHANNEL_ID = "1535135958788341770";
const DEFAULT_BOT_FEATURE_BRIEF_CHANNEL_ID = "1528998695624773714";
const DEFAULT_WELCOME_PANEL_CHANNEL_ID = "";
export const JOIN_WELCOME_CHANNEL_ID = "1562377046389166121";
export const MEMBER_JOIN_LOG_CHANNEL_ID = "1586228520051282110";
export const MEMBER_JOIN_LOG_FILE = path.resolve(BOT_SRC_DIR, "../src/data/member-joins.json");
export const PLAYER_COUNT_CHANNEL_ID = "1527571592320651285";
export const LFG_PANEL_CHANNEL_ID = "1527571592320651285";
export const LFG_POST_CHANNEL_ID = "1570579425832214568";
export const ROLE_SELECTOR_CHANNEL_ID = "1578327971503149157";
export const STAFF_EMBED_CHANNEL_ID = "1569627148736659466";
export const OWNER_PANEL_CHANNEL_ID = "1569954324136722562";
export const BOT_OWNER_USER_ID = "402639384756879360";
export const OWNER_PANEL_USER_IDS: readonly string[] = ["807001514287169587", "402639384756879360"];
export const STAFF_WORKSPACE_USER_IDS: readonly string[] = [
    "402639384756879360",
    "982100681471176735",
    "1517355213940457516",
    "807001514287169587"
];
export const STORE_ADMIN_CHANNEL_ID = "1569956286181937274";
export const STORE_CHANNEL_ID = "1569955515205685329";
export const STORE_MANAGER_USER_ID = "807001514287169587";
export const TEMP_VOICE_CATEGORY_ID = "1523417152441421888";
export const TEMP_VOICE_PANEL_CHANNEL_NAME = "create-your-vc";
export const TEMP_VOICE_PANEL_BUTTON_ID = "temporary_vc:create";
export const VOICE_XP_TICK_MS = 15_000;
export const VOICE_XP_REMAINDER_TTL_MS = 24 * 60 * 60 * 1000;
export type SelfRoleSelectorRole = {
    id?: string;
    roleName?: string;
    label: string;
    buttonId: string;
    style: ButtonStyle;
    emoji?: string;
};
export const SELF_ROLE_SELECTOR_ROLES: readonly SelfRoleSelectorRole[] = [
    { id: "1523420005708861632", label: "Role ID number 1", buttonId: "self_role_selector:role_one", style: ButtonStyle.Success },
    { id: "1491494698798551192", label: "Role ID number 2", buttonId: "self_role_selector:role_two", style: ButtonStyle.Secondary, emoji: "🟨" },
    { roleName: "Rs3", label: "Rs3", buttonId: "self_role_selector:rs3", style: ButtonStyle.Primary }
];
const DEFAULT_MOD_LOG_CHANNEL_ID = "1529643338041659573";
const DEFAULT_DEPLOYMENT_SUMMARY_CHANNEL_ID = "1534712078089060583";
export const TICKET_HANDLER_ROLE_ID = process.env.TICKET_HANDLER_ROLE_ID || DEFAULT_TICKET_HANDLER_ROLE_ID;
export const TICKET_DEFAULT_CATEGORY_ID = process.env.TICKET_DEFAULT_CATEGORY_ID || DEFAULT_TICKET_DEFAULT_CATEGORY_ID;
export const PERMANENT_TICKET_PANEL_CHANNEL_ID = process.env.PERMANENT_TICKET_PANEL_CHANNEL_ID || DEFAULT_PERMANENT_TICKET_PANEL_CHANNEL_ID;
export const REPORT_PANEL_CHANNEL_ID = process.env.REPORT_PANEL_CHANNEL_ID || DEFAULT_REPORT_PANEL_CHANNEL_ID;
export const GIVEAWAY_CHANNEL_ID = process.env.GIVEAWAY_CHANNEL_ID || DEFAULT_GIVEAWAY_CHANNEL_ID;
export const REPORT_ADMIN_PANEL_CHANNEL_ID = process.env.REPORT_ADMIN_PANEL_CHANNEL_ID || DEFAULT_REPORT_ADMIN_PANEL_CHANNEL_ID;
export const REPORT_LOG_CHANNEL_ID = process.env.REPORT_LOG_CHANNEL_ID || DEFAULT_REPORT_LOG_CHANNEL_ID;
export const BOT_FEATURE_BRIEF_CHANNEL_ID = process.env.BOT_FEATURE_BRIEF_CHANNEL_ID || DEFAULT_BOT_FEATURE_BRIEF_CHANNEL_ID;
export const WELCOME_PANEL_CHANNEL_ID = process.env.WELCOME_PANEL_CHANNEL_ID || DEFAULT_WELCOME_PANEL_CHANNEL_ID;
export const MOD_LOG_CHANNEL_ID = process.env.MOD_LOG_CHANNEL_ID || DEFAULT_MOD_LOG_CHANNEL_ID;
export const DEPLOYMENT_SUMMARY_CHANNEL_ID = process.env.DEPLOYMENT_SUMMARY_CHANNEL_ID || DEFAULT_DEPLOYMENT_SUMMARY_CHANNEL_ID;
export const BOT_SETTINGS_FILE = path.resolve(BOT_SRC_DIR, "../src/data/bot-settings.json");
export const BRAND_SETTINGS_FILE = path.resolve(BOT_SRC_DIR, "../src/data/brand-settings.json");
export const KNOWLEDGE_BASE_FILE = path.resolve(BOT_SRC_DIR, "../src/data/knowledge-base.json");
export const ANTI_RAID_INCIDENT_FILE = path.resolve(BOT_SRC_DIR, "../src/data/anti-raid-incidents.json");
export const WHATS_NEW_FILE = path.resolve(BOT_SRC_DIR, "../src/data/whats-new.json");
export const IGN_GAMES_NEWS_CURSOR_FILE = path.resolve(BOT_SRC_DIR, "../src/data/ign-games-news-cursor.json");
export const TARKOV_NEWS_CURSOR_FILE = path.resolve(BOT_SRC_DIR, "../src/data/tarkov-news-cursors.json");
export const CLAN_CHANNEL_ID = process.env.CLAN_CHANNEL_ID || "1578542074599571627";
export const CLAN_CATEGORY_ID = process.env.CLAN_CATEGORY_ID || "1578541904214360266";
export const CLAN_DATA_FILE = path.resolve(BOT_SRC_DIR, "../src/data/clans.json");
export const PROMOTION_CATEGORY_ID = process.env.PROMOTION_CATEGORY_ID || "1526813836005474434";
export const PROMOTION_DATA_FILE = path.resolve(BOT_SRC_DIR, "../src/data/promotions.json");
export const FN_CREDIT_DATA_FILE = path.resolve(BOT_SRC_DIR, "../src/data/fn-credit.json");
export const TICKET_EXPORT_WEBHOOK_URL = process.env.TICKET_EXPORT_WEBHOOK_URL || "";
export const SUPPORT_REVIEW_FILE = path.resolve(BOT_SRC_DIR, "../src/data/support-reviews.json");
export const OPS_ALERT_COOLDOWN_MS = 60 * 1000;
export const COMMAND_IDEMPOTENCY_WINDOW_MS = Math.max(0, Number(process.env.COMMAND_IDEMPOTENCY_WINDOW_MS || 15000));
export const COMMAND_RATE_LIMIT_WINDOW_MS = 1500;
export const CASINO_ACTION_RATE_LIMIT_WINDOW_MS = 1200;
export const IN_MEMORY_STATE_PRUNE_INTERVAL_MS = 5 * 60 * 1000;
export const OPS_ALERT_RETENTION_MS = Math.max(15 * 60 * 1000, OPS_ALERT_COOLDOWN_MS * 4);
export const TICKET_CREATE_LOCK_MAX_AGE_MS = 5 * 60 * 1000;
export const MOD_LOG_EVENT_RETENTION_MS = 2 * 60 * 1000;
export const CLOSED_TRADE_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;
export const MAX_CLOSED_TRADES = 2000;
export const CLOSED_GIVEAWAY_RETENTION_MS = 60 * 24 * 60 * 60 * 1000;
export const MAX_CLOSED_GIVEAWAYS = 1000;
