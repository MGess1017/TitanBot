import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { PROMOTION_VERSIONS, scorePromotionAnswers } from "../features/promotionQuestions";
import { PromotionStore } from "../features/promotions";
import { buildFnCreditEmbed, buildFnCreditScore, FnCreditStore } from "../features/fnCredit";
import { buildShopPayload } from "../features/profileHub";
import { COSMETICS, defaultCosmeticState } from "../game/cosmetics";
import { flushJsonWrites } from "./jsonPersistence";

async function runPromotionTests(): Promise<void> {
    assert.equal(PROMOTION_VERSIONS.length, 7);
    const ids = new Set<string>();
    for (const version of PROMOTION_VERSIONS) {
        assert.equal(version.questions.length, 30);
        for (const question of version.questions) {
            assert.equal(ids.has(question.id), false, "question IDs must be unique across versions");
            ids.add(question.id);
            assert.equal(question.options.length, 4);
            assert.equal(new Set(question.options).size, 4);
            assert.ok(question.answerIndex >= 0 && question.answerIndex <= 3);
            assert.ok(question.prompt.length >= 15);
        }
        const perfect = scorePromotionAnswers(version.id, version.questions.map(question => question.answerIndex));
        assert.deepEqual(perfect, { score: 30, total: 30, qualified: true });
        const twentyFour = scorePromotionAnswers(version.id, version.questions.map((question, index) => index < 24 ? question.answerIndex : (question.answerIndex + 1) % 4));
        assert.equal(twentyFour.qualified, false);
    }
    assert.equal(ids.size, 210);
    assert.equal(PROMOTION_VERSIONS[5].label, "Version 6 • Math Fundamentals");
    assert.equal(PROMOTION_VERSIONS[6].label, "Version 7 • World History");
    assert.match(PROMOTION_VERSIONS[5].questions[0].prompt, /15%/);
    assert.match(PROMOTION_VERSIONS[6].questions[0].prompt, /Magna Carta/);
    for (const version of PROMOTION_VERSIONS.slice(5)) {
        for (const question of version.questions) {
            assert.equal(question.options[question.answerIndex].trim().length > 0, true);
            assert.equal(new Set(question.options.map(option => option.trim().toLowerCase())).size, 4);
        }
    }

    const directory = fs.mkdtempSync(path.join(os.tmpdir(), "titan-promotion-"));
    try {
        const promotionFile = path.join(directory, "promotions.json");
        const store = new PromotionStore(promotionFile);
        const guildId = "1491266115933048914";
        const candidateId = "222222222222222222";
        const ownerId = "402639384756879360";
        const attempt = store.start(guildId, candidateId, ownerId, 1000, maximum => maximum - 1);
        assert.equal(attempt.versionId, 1);
        assert.deepEqual([...attempt.questionOrder].sort((a, b) => a - b), Array.from({ length: 30 }, (_, index) => index));
        assert.equal(attempt.optionOrders.length, 30);
        assert.ok(attempt.optionOrders.every(order =>
            order.length === 4 && [...order].sort((a, b) => a - b).join(",") === "0,1,2,3"));
        const questions = PROMOTION_VERSIONS[0].questions;
        for (let index = 0; index < 25; index++) store.answer(attempt.id, candidateId, index, questions[index].answerIndex);
        for (let index = 25; index < 30; index++) store.answer(attempt.id, candidateId, index, (questions[index].answerIndex + 1) % 4);
        const pending = store.submit(attempt.id, candidateId, 2000);
        assert.equal(pending.score, 25);
        assert.equal(pending.status, "pending");
        assert.throws(() => store.decide(attempt.id, ownerId, true, null, ""), /rank/i);
        const approved = store.decide(attempt.id, ownerId, true, "Admiral", "Approved by owner");
        assert.equal(approved.status, "approved");
        assert.equal(approved.rank, "Admiral");
        await flushJsonWrites();
        assert.equal(new PromotionStore(promotionFile).get(attempt.id)?.score, 25);
        const luckyCandidateId = "222222222222222223";
        const golden = store.start(guildId, luckyCandidateId, ownerId, 3000, () => 0);
        assert.equal(golden.goldenTicket, true);
        assert.equal(golden.status, "pending");
        assert.equal(golden.versionId, 0);
        assert.equal(golden.qualified, true);
        assert.equal(golden.answers.every(answer => answer === null), true);
        assert.throws(() => store.answer(golden.id, luckyCandidateId, 0, 0), /no longer active/i);
        const approvedGolden = store.decide(golden.id, ownerId, true, "Initiate", "Owner discretion");
        assert.equal(approvedGolden.goldenTicket, true);
        assert.equal(approvedGolden.rank, "Initiate");

        const creditFile = path.join(directory, "credit.json");
        const credit = new FnCreditStore(creditFile);
        credit.record({
            id: "a1", guildId, userId: candidateId, actorId: ownerId,
            kind: "warning", reason: "Spam", at: 3000
        });
        const report = {
            userId: candidateId, username: "Candidate", joinedAt: Date.now() - 100 * 86_400_000,
            xp: 2_000_000, achievements: 12, dailyStreak: 10, voiceMinutes: 900,
            warningCount: 1, openReports: 0, resolvedReports: 0, actionCount: 1,
            supportRating: 4.8, supportTickets: 5, recentActions: credit.forUser(guildId, candidateId)
        };
        const score = buildFnCreditScore(report);
        assert.ok(score.score >= 0 && score.score <= 100);
        assert.ok(score.stars >= 1 && score.stars <= 5);
        assert.match(buildFnCreditEmbed(report).data.title || "", /FN Credit/);
    } finally {
        fs.rmSync(directory, { recursive: true, force: true });
    }

    const cosmetics = defaultCosmeticState();
    cosmetics.owned.push(...COSMETICS.filter(item => item.kind === "badge").map(item => item.id));
    const badgePayload = buildShopPayload(cosmetics, 100_000, "badge", 1);
    const optionHasEmojiValue = badgePayload.components.some(row =>
        (row.components || []).some(component =>
            component.type === 3 && (component.options || []).some(option =>
                option.emoji !== undefined)));
    assert.equal(optionHasEmojiValue, false, "select options must not use unsupported cosmetic emoji metadata");
}

void runPromotionTests().then(() => {
    console.log("Promotion and FN Credit tests passed");
}).catch(error => {
    console.error(error);
    process.exitCode = 1;
});
