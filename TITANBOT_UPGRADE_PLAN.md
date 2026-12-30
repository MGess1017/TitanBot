# TitanBot Upgrade Plan

## Guardrails

- [x] AP is locked. Do not modify commands, permissions, balances, thresholds, transactions, storage, logs, embeds, or shared mutation paths affecting AP.
- [x] Preserve PMC, Pet, FN Token$, ticket, report, and other player data.
- [x] Preserve existing working commands and backward compatibility.
- [x] Use focused changes, no broad rewrites, safe migrations only, no silent economy changes.
- [x] Explicit GitHub push completed on 2026-12-30 at `4949f75` after full verification and owner authorization.
- [x] Explicit PM2 deployment completed on 2026-12-30; Discord login, slash registration and brand asset startup checks passed.

## Audit Inventory

- [x] Commands/events/UI: 100 registered slash commands, 109 reachable command paths, 82 interaction IDs covered by contract checks.
- [x] Persistence: queued atomic JSON snapshots/backups plus transactional SQLite pets and durable quota/ticket stores.
- [x] Core systems: PMC/raids, pets/followers, casinos/economy, tickets/reports/appeals, moderation, XP/roles, giveaways, communities, shops, cosmetics, feeds, owner/staff tools.
- [x] Runtime: PM2 single process, startup/shutdown hooks, async boundaries, metrics, data checks, full runtime suites.
- [x] AP boundary: `modPoints`, `addPoints`, `/points`, `/addpoints`, owner `modPoints` corrections, badge thresholds, and AP-based `/ban` authorization are locked.

## Priority Roadmap

### Batch 1 — Safe Integrity Guards

- [x] Fail startup before Discord registration when the slash catalog exceeds 100 commands.
- [x] Add an AP immutability contract that protects AP paths without changing behavior.
- [x] Reject unsafe/non-integer casino wager values before settlement.
- [x] Require ticket channel/guild access before allowing a user to watch a private ticket.

### Batch 2 — Tickets & Reports

- [x] Make transcript retention rollback-safe and restrict cleanup to committed, in-directory transcript paths.
- [x] Keep report/ticket evidence limits explicit and preserve persisted structured references.
- [x] Verified staff-only reopen authorization and hardened archived state behavior at the shared SLA boundary.
- [x] Align archived-ticket SLA behavior and analytics category source.

### Batch 3 — Economy & Casino Reliability

- [x] Make invalid token helper amounts and unsafe balance changes fail explicitly with no state change.
- [x] Settle quick, table, slot, crash, and interactive blackjack games through rollback-safe transactions.
- [x] Make shop purchase/sale inventory and token changes transactional; preserve all current prices.

### Batch 4 — Pets & Followers

- [x] Compensate token debit/credit when pet trade completion is interrupted.
- [x] Verify duplicate/stale battle and trade state transitions are rejected.
- [x] Verified distinct FN Pet Trophy Room, Boss Trophy Case, and Follower: Sir Gru labels.
- [x] No PMC/Pet progression resets or schema migrations.

### Batch 5 — PMC / Raid

- [x] Reject invalid, unowned, and wrong-kind raid loadouts.
- [x] Preserve duplicate-claim protection beyond 500 reward receipts and reject unsafe rewards atomically.
- [x] Command Hub goal routes provide presentation-only next-action guidance.
- [x] Preserve 50,000 progression, prestige, milestones, and raid balance.

### Batch 6 — UI / Operations

- [x] Verified Home / Back / Refresh navigation is consistently applied to Command Hub workspaces.
- [x] Add direct raid, pet, shop, daily, and casino goal routes from Command Hub.
- [x] Verified readiness health reporting, backup recovery, retry, and shutdown flush tests.
- [x] Kept the current PM2/VPS startup shape unchanged.

### Batch 7 — Casino, Raid, PMC, Pet & UI Content

- [x] Centralize casino odds, slot weights/paytables, profiles, session summaries, and contribution-accounting labels.
- [x] Add private opt-in `/casino limits` controls and reject wagers that exceed self-set maximum-wager or daily-loss budgets.
- [x] Add restart-safe blackjack settlement receipts and duplicate settlement rejection.
- [x] Add deterministic presentation-only raid rotations, weather, extraction objectives, rare contacts, and cooperative challenges.
- [x] Add cosmetic PMC commendations, seasonal goals, collection goals, and read-only `/pmc` profile comparison.
- [x] Add durable daily Pet training streaks and compact Sir Gru role missions while keeping Pets and followers separate.
- [x] Add shared compact owner/error/loading and reward-summary UI helpers.

### Batch 8 — Adaptive Holiday Brand System

- [x] Add automatic calendar themes for eleven major US holiday windows, including December 26-January 5 New Year fireworks.
- [x] Preserve and migrate legacy Brand Studio settings with automatic/manual mode and rollback-safe backups.
- [x] Resolve seasonal logos, banners, emojis and colors at render time so theme changes do not require a restart.
- [x] Add active/upcoming holiday status plus pause/re-enable controls to Owner Brand Studio.
- [x] Expose Holiday Brand Studio directly in the private Command Hub dashboard for configured owners only.
- [x] Keep automatic and manual theme changes presentation-only, with no AP, reward, odds or progression changes.

### Batch 9 — Seasonal B3AR Art Collection

- [x] Add ten optimized animated seasonal B3AR logo/GIF variants covering major holiday windows.
- [x] Add a dedicated 24-frame New Year / Independence Day fireworks banner with layered animated bursts and trails.
- [x] Map each automatic holiday window to its matching mascot, banner, emoji and palette.
- [x] Document the distinct effect of palette, logo and banner controls directly in Patch 071.
- [x] Keep every generated mascot below Discord's 256 KB animated emoji limit and make art regeneration deterministic.

### Batch 10 — Living B3AR Outfit System

- [x] Replace reused Santa-based seasonal silhouettes with ten genuinely redesigned outfits and headgear variants.
- [x] Add breathing animation and theme-specific particles, stars, petals, clovers, hearts, leaves, sparks and fireworks.
- [x] Add seven richer multi-color seasonal palettes while retaining the 25-option Discord selector limit.
- [x] Show the active theme, B3AR outfit and automatic/manual mode directly in the owner Command Hub dashboard.
- [x] Keep Christmas Santa styling seasonal-only and reserve the Santa hat for the Christmas window.
- [x] Full `npm run verify:all` passed after the living-skin and palette expansion on 2026-12-30.

### Batch 11 — Raid UX & Owned Gear Selection

- [x] Add private owned-item selectors for Repair, Insure, Craft, Upgrade and Dismantle, preserving exact Item ID fallback.
- [x] Add owned weapon and armor selectors to the Loadout workflow while retaining name/ID compatibility in the final form.
- [x] Restructure `/raidintel` into five labeled planning sections without removing any map, forecast, condition, mastery, loadout or tactical data.
- [x] Restructure raid route decisions around safe, high-risk and current-route outcomes.
- [x] Restructure final raid reports into seven numbered phases while preserving outcome, route, boss, reward, loot, unlock and tactical details.
- [x] Full `npm run verify:all` passed after the owned gear picker and raid UX restructure on 2026-12-30.

### Emergency Recovery — XP Role Floors

- [x] Stopped PM2 before recovery to prevent concurrent writes.
- [x] Verified 25 human members had live Discord XP tier roles while disk XP had fallen to zero.
- [x] Restored each affected member to the conservative minimum XP required by the highest role currently held.
- [x] Preserved every higher existing XP value, skipped bot accounts, and verified zero AP or unrelated field changes.
- [x] Created a pre-recovery `points.json` snapshot and added a dry-run-first repeatable recovery command.
- [x] Restored exact December 16 leaderboard totals for GzaWizZ, FN LaW, CupOfIce, FN zThumps, pesticid3s, Kawasaki, Unknown Exit, Sciptling, LeKerm and Highkey FENT; existing later-higher floors were preserved.
- [x] Added an XP-only high-water journal with startup stale-snapshot reconciliation and authoritative owner-correction handling.
- [x] Added optional role synchronization to the recovery command for exact restored tier assignments.

### Emergency Recovery — Pet SQLite Sanctuary

- [x] Stopped PM2 before pet recovery and identified an empty local 4 KB database paired with a valid 237 KB but already-overwritten backup.
- [x] Recovered the authoritative VPS snapshot containing 209 pets, 72 prior eggs, 479 archive entries, 309 ancestors, battles, trades, hatchery settings, showcase state and cosmetic progress.
- [x] Merged both newer local post-reset eggs by ID, producing 209 pets and 74 eggs without duplication.
- [x] Verified the restored Rimefang Beast, selected pets, recent pets, collection claims, hatchery state and SQLite integrity.
- [x] Added fail-closed pet startup/backup demotion guards and a dry-run-first recovery command with atomic archive plus WAL/SHM preservation.

## Important Findings

- Startup over-limit slash catalogs now fail closed before registration: `src/bot.ts`.
- Shutdown flush timeout and PM2 timeout are currently bounded differently: `src/bot.ts`, `ecosystem.config.cjs`.
- Casino wager validation now rejects non-safe/non-integer amounts at the boundary: `src/bot/casino/ui.ts`.
- Ticket watcher actions now require the ticket's own guild/channel: `src/bot/interactions/tickets.ts`.
- Pet token transfer and pet trade completion span separate state systems and need interruption tests: `src/bot/core/pets.ts`.
- Transcript retention now commits ticket deletion before removing a verified transcript path: `src/bot/tickets/store.ts`, `src/services/ticketTranscript.ts`.
- Archived tickets no longer continue accruing resolution SLA breaches, while analytics uses persisted intake categories: `src/services/ticketState.ts`, `src/services/ticketAnalytics.ts`.
- Token helpers and casino/shop transactions reject invalid or unsafe amounts without silently losing player state.
- Pet trade payment is compensated when SQLite completion fails; stale battle/trade completion remains rejected.
- Raid loadouts enforce owned gear slots, and universal reward receipts preserve durable duplicate protection.

## Verification Record

- [x] Baseline build/contract/data/runtime suite previously passed.
- [x] Build passed after Batch 1.
- [x] Contract, AP, regression, casino, and onboarding tests passed after Batch 1.
- [x] Full runtime regression passed after Batch 1.
- [x] AP contract verification passed: label, 1,000 threshold, badge levels, and `/points` remain unchanged.
- [x] Build, contract checks, AP contract, focused ticket tests, and full runtime regression passed after Batch 2.
- [x] Focused economy, casino, pet, raid, inventory, Command Hub, persistence, and health tests passed after Batches 3-6.
- [x] Combined build, AP/contract/regression verification, and the full runtime suite passed after all six batches.
- [x] Final strict health verification passed build, contracts, AP, data integrity, premium regression, and every runtime test group on 2026-12-29.
- [x] Full `npm run verify:all` passed after Batch 7 on 2026-12-30, including build, AP/command contracts, data integrity, premium checks, preflight and every runtime test group.
- [x] Full `npm run verify:all` passed after Batch 8 on 2026-12-30, including holiday date, owner automation and Command Hub integration checks.
- [x] PM2 remained online beyond the 20-second minimum uptime after the credential-corrected restart.
- [x] Full `npm run verify:all` passed after the Batch 9 seasonal-art collection on 2026-12-30.
- [ ] Live boot smoke is blocked by the locally configured Discord token being rejected as invalid; no credential or production change was attempted.

## Deferred / Conflict Log

- No AP changes, integrations, rewards, refactors, or schema changes permitted.
- No payout table, token value, pet/PMC progression, or economy price changes in these safe batches.
- No automatic GitHub push or deployment was performed; the verified push and PM2 restart were explicit owner-authorized actions.
- Discord live login verification requires a valid local `DISCORD_TOKEN`; the strict preflight and code-level boot path were otherwise verified.
- Batch 7 raid and PMC additions are presentation/derived-record features only; no loot, XP, AP, prestige, level-cap, or token calculations changed.
