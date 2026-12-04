import { EmbedBuilder } from "discord.js";
import { queueJsonWrite, readJsonSnapshot } from "../runtime/jsonPersistence";

export type FnCreditActionKind = "timeout" | "kick" | "ban" | "tempban" | "warning" | "report_resolved" | "unban";
export type FnCreditAction = {
    id: string;
    guildId: string;
    userId: string;
    actorId: string;
    kind: FnCreditActionKind;
    reason: string;
    at: number;
};
type FnCreditSnapshot = { schemaVersion: 1; actions: FnCreditAction[] };

function parseSnapshot(raw: unknown): FnCreditSnapshot | null {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    const value = raw as { schemaVersion?: unknown; actions?: unknown };
    if (value.schemaVersion !== 1 || !Array.isArray(value.actions)) return null;
    return {
        schemaVersion: 1,
        actions: value.actions.filter((item): item is FnCreditAction => Boolean(
            item && typeof item === "object"
            && typeof (item as FnCreditAction).id === "string"
            && typeof (item as FnCreditAction).guildId === "string"
            && typeof (item as FnCreditAction).userId === "string"
            && typeof (item as FnCreditAction).actorId === "string"
            && typeof (item as FnCreditAction).kind === "string"
            && typeof (item as FnCreditAction).reason === "string"
            && Number.isSafeInteger((item as FnCreditAction).at)
        )).slice(-10_000)
    };
}

export class FnCreditStore {
    private snapshot: FnCreditSnapshot;

    constructor(private readonly filePath: string) {
        this.snapshot = readJsonSnapshot(filePath, parseSnapshot, { schemaVersion: 1, actions: [] });
    }

    record(action: FnCreditAction): void {
        this.snapshot.actions.push(action);
        this.snapshot.actions = this.snapshot.actions.slice(-10_000);
        queueJsonWrite(this.filePath, this.snapshot);
    }

    forUser(guildId: string, userId: string): FnCreditAction[] {
        return this.snapshot.actions.filter(action => action.guildId === guildId && action.userId === userId)
            .sort((a, b) => b.at - a.at).map(action => structuredClone(action));
    }
}

export type FnCreditReportInput = {
    userId: string;
    username: string;
    joinedAt: number | null;
    xp: number;
    achievements: number;
    dailyStreak: number;
    voiceMinutes: number;
    warningCount: number;
    openReports: number;
    resolvedReports: number;
    actionCount: number;
    supportRating: number | null;
    supportTickets: number;
    recentActions: FnCreditAction[];
};

export function buildFnCreditScore(input: FnCreditReportInput): {
    score: number; stars: number; band: string; positive: string[]; negative: string[];
} {
    const positive: string[] = [];
    const negative: string[] = [];
    let score = 72;
    const tenureDays = input.joinedAt ? Math.max(0, Math.floor((Date.now() - input.joinedAt) / 86_400_000)) : 0;
    if (tenureDays >= 90) { score += 5; positive.push(`${tenureDays} days of membership`); }
    if (input.achievements >= 10) { score += 5; positive.push(`${input.achievements} achievements`); }
    if (input.xp >= 1_000_000) { score += 6; positive.push("1M+ server XP"); }
    if (input.voiceMinutes >= 500) { score += 4; positive.push(`${input.voiceMinutes.toLocaleString()} voice minutes`); }
    if (input.dailyStreak >= 7) { score += 3; positive.push(`${input.dailyStreak}-day activity streak`); }
    if (input.supportRating !== null) {
        score += Math.round((input.supportRating - 3) * 4);
        positive.push(`${input.supportRating.toFixed(2)}/5 support rating`);
    }
    if (input.supportTickets >= 5) { score += Math.min(5, Math.floor(input.supportTickets / 5)); }
    if (input.warningCount) { score -= input.warningCount * 8; negative.push(`${input.warningCount} warning(s)`); }
    if (input.openReports) { score -= input.openReports * 7; negative.push(`${input.openReports} open report(s)`); }
    if (input.resolvedReports) { score -= input.resolvedReports * 3; negative.push(`${input.resolvedReports} resolved report(s)`); }
    if (input.actionCount) { score -= input.actionCount * 5; negative.push(`${input.actionCount} recorded action(s)`); }
    const bounded = Math.max(0, Math.min(100, Math.round(score)));
    const stars = Math.max(1, Math.min(5, Math.ceil(bounded / 20)));
    const band = ["Critical risk", "High concern", "Mixed history", "Good standing", "Excellent standing"][stars - 1];
    if (!negative.length) positive.push("No recorded adverse actions");
    return { score: bounded, stars, band, positive, negative };
}

export function starsForFnCredit(stars: number): string {
    return `${"★".repeat(stars)}${"☆".repeat(5 - stars)}`;
}

export function buildFnCreditEmbed(input: FnCreditReportInput): EmbedBuilder {
    const result = buildFnCreditScore(input);
    const color = [0xef4444, 0xf97316, 0xeab308, 0x22c55e, 0x38bdf8][result.stars - 1];
    const recent = input.recentActions.slice(0, 8).map(action =>
        `• ${action.kind.toUpperCase()} — <t:${Math.floor(action.at / 1000)}:R> — ${action.reason.slice(0, 80)}`).join("\n") || "No recorded moderation actions.";
    return new EmbedBuilder()
        .setColor(color)
        .setTitle(`FN Credit • ${input.username}`)
        .setDescription(`**${starsForFnCredit(result.stars)}**\n**${result.band}** • Score **${result.score}/100**`)
        .addFields(
            { name: "Member Activity", value: [
                `Server XP: **${input.xp.toLocaleString()}**`,
                `Voice: **${input.voiceMinutes.toLocaleString()} min**`,
                `Achievements: **${input.achievements.toLocaleString()}**`,
                `Activity streak: **${input.dailyStreak} day(s)**`,
                `Joined: ${input.joinedAt ? `<t:${Math.floor(input.joinedAt / 1000)}:D>` : "Unknown"}`
            ].join("\n"), inline: true },
            { name: "Conduct Record", value: [
                `Warnings: **${input.warningCount}**`,
                `Open reports: **${input.openReports}**`,
                `Resolved reports: **${input.resolvedReports}**`,
                `Adverse actions: **${input.actionCount}**`,
                `Support: **${input.supportRating === null ? "No rating" : `${input.supportRating.toFixed(2)}/5`}**`
            ].join("\n"), inline: true },
            { name: "Positive Signals", value: result.positive.map(item => `• ${item}`).join("\n") || "No positive signals yet.", inline: false },
            { name: "Risk Signals", value: result.negative.map(item => `• ${item}`).join("\n") || "No adverse signals.", inline: false },
            { name: "Recent Actions", value: recent.slice(0, 1024), inline: false }
        )
        .setFooter({ text: "OWNER-ONLY INTERNAL CREDIT REPORT • A review aid, not an automatic disciplinary decision" })
        .setTimestamp();
}
