# Golden Record — Task Board

Updated Nov 28, 2026 (CT) for Sprint 3 closeout (pending Aaron's approval to proceed to Sprint 4). Status values: NOT STARTED, IN PROGRESS, BLOCKED, COMPLETED, DEFERRED, CARRIED TO SPRINT 2.

Source of truth is `main` at `88de9f3` (PR #28 merge, Nov 28, 2026). Sprint 3 PRs merged on Nov 28, 2026: PR #27 (`88fe6f2`, S3-03 Render `healthCheckPath`, `import_batch` `UPDATE` grant record, hosted RLS verification) and PR #28 (`88de9f3`, S3-04 Express global JSON error handler). Sprint 2 PRs merged earlier on Nov 28, 2026: PR #20–#26.

Sizes are planning sizes, not measured time. S is a focused slice. M is a main slice. L is more than one main slice.

## Sprint 0

| ID | Description | Priority | Status | Size | Depends on | Acceptance |
|---|---|---|---|---|---|---|
| S0-01 | Inventory `main` at `7fa878d`. | P0 | COMPLETED | M | — | Kept as the record of the stale audit. |
| S0-02 | Jest on `main`. | P0 | COMPLETED | M | S0-01 | 541 passed, 46 failed, 1 skipped, 588 total. Not the latest commit. |
| S0-03 | 9-row harness on `main`. | P0 | COMPLETED | S | S0-01 | Precision 0.75, recall 1. Not the 60-scenario benchmark. |
| S0-04 | Customer-data check. Do not copy records. | P0 | COMPLETED | S | — | No customer rows in the working tree. History still has the deleted script. |
| S0-05 | First docs. | P0 | COMPLETED | M | S0-01–S0-04 | Superseded by S0-07. |
| S0-07 | Re-audit `cc83b1b` and correct these docs. | P0 | COMPLETED | M | S0-05 | Jest 691/1/692 and benchmark 60 / 0 mismatches / 0.9048 / 0.7917 are in `PROJECT-STATUS.md` with the command. |
| S0-06 | Aaron approves the MVP scope in `SCOPE-AND-BACKLOG.md` as written. | P0 | COMPLETED | S | S0-07 | Approved Nov 16, 2026. Recorded as D-019. |

## Already on `main` (reuse, not new Sprint 1 work)

| Piece | Where | What it does not do |
|---|---|---|
| 60-scenario benchmark | `eval/fixtures/benchmarkCases.js`, `eval/benchmark.js`, `tests/eval.benchmark.test.js`, `eval/reports/benchmark-report.md` | It is 60 resolver scenarios, not 200 customer rows. The test rewrites `eval/reports/benchmark-report.md` and `.json`. |
| 200-row builder | `scripts/buildSyntheticDemoCsv.js` | Writes `demo/synthetic-customers-200.csv` (80 originals, 5 same-email copies, 10 nicknames, 10 spellings, 20 same-name different emails, 15 name+birthday+zip with no email, 60 different first name and birthday). The default run still checks those lookalikes with `scoreMatch`. `node scripts/buildSyntheticDemoCsv.js --labels` writes `demo/synthetic-ground-truth-v2.json` for Set A plus Set B and does not call the resolver. |
| Importer | `importCustomers` in `src/modules/customerImport.js` | This is the engine run for a CSV. Sprint 1 uses it. It is not a new adapter. |
| Firestore skip | `firestoreSyncEnabled()` in `src/modules/resolverEngine.js`, and the credential rejection handler in `index.js` | The Jest suite did not need a flag. `node scripts/seedDemoOrg.js` still exited on the household child write, because `household.js` calls Firestore outside `index.js`. Rerun that script with `node --unhandled-rejections=warn`. |

`*.csv` is gitignored. The 200-row CSV and the 160-row extension stay local. `demo/synthetic-200-ground-truth.json` is the first label file. `demo/synthetic-ground-truth-v2.json` is the 360-row file.

## Sprint 1 — COMPLETED Nov 18, 2026, started Nov 16, 2026

Do not change `eval/fixtures/benchmarkCases.js`, `eval/benchmark.js` metric rules, or the matcher. Do not overwrite `eval/reports/benchmark-report.md`.

Nov 16, 2026, about 1:04 PM CT. Aaron approved expanding the labeled set from 200 rows to 360 before any engine run (D-021). Set A stays the original 200 rows. Set B adds 160 rows, 80 anchor-and-probe cases. The spec is `docs/evaluation/synthetic-dataset-spec.md`.

Nov 16, 2026, about 3:09 PM CT. Aaron approved S1-04. All 360 rows were imported through `importCustomers` and the raw results were recorded. S1-05 then measured that import against identity truth. S1-06 and S1-07 were completed Nov 18, 2026. Sprint 1.5, Matching Quality Fixes, was approved the same day (D-022). Its tasks are in the Sprint 1.5 section below.

| ID | Description | Priority | Status | Size | Depends on | Deliverable | Acceptance |
|---|---|---|---|---|---|---|---|
| S1-01 | Re-run the existing 60-scenario benchmark on `main` and record the result. | P0 | COMPLETED | S | S0-06 | A note of the command and the summary next to the committed report. Recorded in `SPRINT-TRACKER.md`. The report files were restored. | `tests/eval.benchmark.test.js` passes. Summary stays 60 scenarios, 0 policy mismatches, precision 0.9048, recall 0.7917, 27 reviews. No matcher or fixture edit. |
| S1-02 | Save ground truth for the 200-row mix the script already builds. | P0 | COMPLETED | M | S1-01 | `demo/synthetic-200-ground-truth.json`, then `demo/synthetic-ground-truth-v2.json` after D-021. | Every labeled row has identity truth and a policy-expected outcome. Set A keeps its 200 rows. Set B adds the 17 scenarios. Labels are not inferred from an engine run. |
| S1-03 | Generate the CSV by running the existing script. | P0 | COMPLETED | S | S1-02 | `demo/synthetic-customers-200.csv` on disk. The `--labels` rebuild also writes the gitignored Set B CSV. | The script prints 200 Set A rows. The Set A hash matches the manifest, so the buckets stay 80, 5, 10, 10, 20, 15, 60. The import read every row. No real person is in the file. |
| S1-04 | Run those rows through `importCustomers` in a fresh org. | P0 | COMPLETED | M | S1-03 | `eval/reports/synthetic-360-import-results.json`, regenerated by `eval/syntheticImport.js`. | All 360 rows are attempted. Set A, then Set B anchors, then Set B probes. The process stays up if Firestore has no credentials. Recorded in `SPRINT-TRACKER.md`. |
| S1-05 | Measure the import with the same split the 60-scenario report uses. | P0 | COMPLETED | M | S1-01, S1-04 | `docs/evaluation/s1-05-metric-definitions.md`, `eval/syntheticMetrics.js`, `eval/reports/synthetic-360-metrics.json`, `eval/reports/synthetic-360-metrics-report.md`. | Automatic decisions are hard matches and path B. Reviews are counted as review volume and are not folded into precision or recall. False matches and missed matches are named from the ground truth. The 60-scenario summary is unchanged. Recorded in `SPRINT-TRACKER.md`. |
| S1-06 | Write a second reproducible report. | P0 | COMPLETED | S | S1-05 | `eval/reports/synthetic-200-report.md` (new file). | A second person can regenerate it from the script, the label file, and the documented import command. `benchmark-report.md` is still the 60-scenario report. |
| S1-07 | Pick four demo examples from that run. | P1 | COMPLETED | S | S1-05 | A short list: one exact duplicate, one clear non-match, one review, one ambiguous case. | Each line cites the row, the ground-truth label, the path, and the score from S1-04. |

## Sprint 1.5 — COMPLETED Nov 27, 2026, closed by Aaron at 11:29 PM CT, started Nov 18, 2026

Sprint 1.5, Matching Quality Fixes, was approved Nov 18, 2026 (D-022). Aaron closed it on Nov 27, 2026 at 11:29 PM CT, in his own words in chat: "close sprint 1.5". The closeout is D-030.

Two tasks are not completed. They carry into Sprint 2: S1.5-07 (the D-023 docs and pending fixtures) is a dependency of S2-06a, and S1.5-09 (stable lookup order) is acceptance item 9 of S2-06a. They are marked CARRIED TO SPRINT 2, not COMPLETED.

The S1.5 IDs are checked against GitHub. Only S1.5-03 and S1.5-05 were on this board before the Nov 27 draft. The other IDs and titles come from PM planning notes and the commit history. They are not defined anywhere else in the repo.

| ID | Description | Priority | Status | Depends on | Deliverable | Result |
|---|---|---|---|---|---|---|
| S1.5-01 | Record the approved policy decisions in the failure analysis. | P0 | COMPLETED | D-022 | `docs/engineering/sprint-1.5-failure-analysis.md` on `main` | The file is on `main` through direct commits `bad944d`, `644cecd`, and `756a6eb` (Nov 20–21, 2026 CT). Pull request #14 (the Cursor agent's version of this file, opened Nov 18) is still open and is not merged. It is older than the file on `main`. Aaron decides whether to close it. |
| S1.5-02 | Record the candidate-retrieval requirements and the one-edit surname retrieval (Decision 5B). | P0 | COMPLETED | S1.5-01 | `docs/engineering/candidate-retrieval-requirements-draft.md` (`52a99f0`), `src/modules/resolverEngine.js` (`a651d44`) | Both are direct commits to `main` on Nov 20, 2026 CT. PM did not re-read the code in this draft. |
| S1.5-03 | Put the approved false-merge rules in the matcher. | P0 | COMPLETED | Decision 3, Decision 6, Decision 1, nickname retrieval | `src/modules/resolverEngine.js`, `tests/modules/sprint15.falseMerge.test.js` | Exact email plus a conflicting first name, exact name with a missing birthday, and exact name with equal birthdays and no incoming email open a review. A listed nickname and an exact full name can retrieve a candidate. Retrieval does not hard-match. Merged as PR #15 on Nov 21, 2026, 10:56 PM CT (`f332b97`). |
| S1.5-04 | One test per new rule, and the policy doc updated to match the matcher. | P0 | COMPLETED | S1.5-03 | `tests/modules/sprint15.falseMerge.test.js`, `docs/engineering/matching-policy.md` | Part of PR #15. This ID is a PM label from planning notes, not defined in the repo. |
| S1.5-05 | Re-run the 360-row import and the S1-05 metrics. | P0 | COMPLETED | S1.5-03 | `eval/reports/sprint-1.5-rerun-report.md` | Pooled precision 8/8, recall 8/8, false merges 0, missed matches 0, reviews 117/185, found 90/99. The 19 false merges and 13 missed matches are reviews. No new false merge and no new miss. The 60-scenario benchmark was 5 policy mismatches, precision 0.875, recall 0.7368, 32 reviews. Jest was 720 passed, 8 failed, 1 skipped. These numbers were measured right after PR #15. They come before PR #16 and PR #17, and the repo shows no re-run since. |
| S1.5-06 | Review and update the project docs for the closeout. | P0 | COMPLETED | S1.5-05, S1.5-08 | `TASK-BOARD.md`, `PROJECT-STATUS.md`, `DECISION-LOG.md` | Merged as PR #19, "docs: Sprint 1.5 closeout draft and Sprint 2 tasks" (branch commit `4cab1a2`), Nov 27, 2026, 11:20 PM CT, merge commit `15c52f9565c5f6771032686191d99c8614bd2b98`. 3 files, +270 −96. This closeout update is the next docs pull request. |
| S1.5-07 | Reconcile policy docs and pending fixtures for D-023 (Decision 2 clarification: multiple exact-name candidates with a DOB conflict). Docs and fixtures only. | P0 | CARRIED TO SPRINT 2 | D-023. Do not depend on, or edit, the PR #15 fixture work, which PR #16 finished. | Updated policy wording in `docs/engineering/matching-policy.md`, `docs/engineering/sprint-1.5-failure-analysis.md`, and `docs/engineering/candidate-retrieval-requirements-draft.md`, plus a pending Decision 2 fixture file that includes the mandatory exact-email-match case. Size: M. | Acceptance: the approved rule and seven clarifications are recorded without replacing the earlier section-11 Decision 2 (missing birthday / Decision 6). New fixtures cover cases (a)–(f), including the must-have exact-email bypass case, with Path D, one provisional fan, one pending conflict-queue record, all exact-name candidates preserved with scores and signals, and per-candidate dispositions from {would_match, vetoed_dob_conflict, needs_review, not_eligible}. Those fixtures are marked pending so they do not add new Jest failures. No resolver, schema, or UI change in this task. Since Nov 27 (D-023 amendment), S2-06a turns these fixtures into live tests. Not completed when Sprint 1.5 closed (Aaron, Nov 27, 2026, 11:29 PM CT). It carries into Sprint 2 as a dependency of S2-06a (D-030). |
| S1.5-08 | Reconcile the stale fixture expectations left by PR #15. | P0 | COMPLETED | S1.5-03 | `eval/fixtures/level2-cases.json` (7 cases), `eval/fixtures/benchmarkCases.js` (5 scenarios) | Done by PR #16 ("Held-review Decision 1: fixture reconciliation (fixtures only)"), merged Nov 27, 2026, 9:23 PM CT. Branch commit `b80b60b`, merge commit `04eb817`. It changed 2 files, 12 edits. The 8 failing Jest tests from PR #15 are covered by those edits. `src/` is untouched. Identity labels are unchanged. The PR reports 11 suites run: 245 passed and 8 failed before, 253 passed and 0 failed after (1 skipped). The full suite was not run on that branch. The scenario `same-name-one-birthday-matches` was left unchanged on purpose. This ID is a PM label, not defined in the repo. |
| S1.5-09 | Give the same-name lookup a stable order so `same-name-one-birthday-matches` does not depend on an unordered query. | P1 | CARRIED TO SPRINT 2 | S1.5-08 | A stable `ORDER BY` in the lookup in `src/modules/resolverEngine.js`. | The only matcher change approved for this item. S2-06a rewrites how several same-name candidates are handled and may replace it. Aaron decides whether to keep this as its own task. Until S2-06a lands, that scenario can fail on a later run with no code change. Not completed when Sprint 1.5 closed. It carries into S2-06a as acceptance item 9 (D-030). |

## Pulled forward: operator authorization (D-024, D-025)

Built ahead of its planned place. Aaron's confirmation of the pull-forward is not recorded (D-025). Not part of Sprint 1.5 or Sprint 2 as first planned.

| ID | Description | Priority | Status | Depends on | Deliverable | Result |
|---|---|---|---|---|---|---|
| AUTH-01 | Operator roles, operator management, integration boundary, audit attribution. | P0 | COMPLETED | D-024 | PR #17, "Operator authorization, management, and audit attribution (D-024)" | Merged Nov 27, 2026, 9:31 PM CT, merge commit `855997e`. 34 files. Adds `migrations/migration_021.sql`. Test numbers in the PR body, unverified by PM: Jest 733 passed, 0 failed, 1 skipped (44 suites); web Vitest 34 passed (10 files); web build succeeded. |
| AUTH-02 | `migration_022`: give every existing org an admin after `migration_021`. | P0 | COMPLETED (merged; hosted run reported done; two checks open) | AUTH-01 | PR #18, "Admin safety fixes: migration_022 backfill, last-admin protection, recovery CLI, generic 409". | Merged Nov 27, 2026, 9:50 PM CT. Merge commit `7737475b9bf5e725e43faea70c7aa2f9637d7d72`. Branch commit `fd6cd3d`. 6 files, +490 −3: `migrations/migration_022.sql`, `docs/engineering/hosted-database-contract.md`, `scripts/promoteOperator.js`, `src/modules/operatorAuth.js`, `src/routes/dashboard.js`, `tests/routes/adminSafety.test.js`. Rule, reported by Systems Architect: each org's earliest-created active operator becomes admin, ordered by `created_at`, then `id`. PR #18 reported Jest 739 passed and 1 skipped, reported by Antigravity, not independently verified. It also adds last-admin protection, a recovery CLI, and a generic duplicate-email error. **Hosted run, reported done (Nov 27, 2026): `migration_021` and `migration_022` ran on the hosted database with zero errors. The only org's only operator, Aaron's account, was promoted to admin: 1 active operator, 1 active admin. `/health` returned 200.** Aaron relayed this from Antigravity. Not verified by PM. Still open: (1) dashboard sign-in on Render, (2) check that all three advisory-lock call sites use the same key. PM did not read the code. |
| AUTH-03 | Aaron answers the open questions from PR #17. | P1 | NOT STARTED | AUTH-01 | A written answer for each, logged in `DECISION-LOG.md`. | (1) Which read routes integrations keep. (3) Whether the demo init operator becomes the first admin. Question 2 (the last-admin case) is handled in code by PR #18, merged. Question 4 (migration number clash) is closed: the held-review Decision 2 migration is `migration_023` (D-026). |

## Sprint 2 — show the decisions — COMPLETED Nov 28, 2026 (pending Aaron's approval to proceed to Sprint 3), started Nov 27, 2026

Plan source: `PROJECT-PLAN.md`, Sprint 2. Reused the existing `web/` dashboard. No new UI stack. All 8 Sprint 2 tasks (S2-00 through S2-06b) are COMPLETED as of Nov 28, 2026.

Scope change (D-028): the plan said no matcher changes. Aaron's approval of the D-023 implementation (reported by Systems Architect, Nov 27, 2026, 9:39 PM CT, not verified by PM) added resolver work in S2-06a. No threshold change was made. One small migration was added (D-026): `migrations/migration_023.sql` makes `conflict_queue.confidence_score` nullable.

Size L is more than one main slice. It is a planning size, not a measurement.

### Entry gates

All MET as of Nov 27, 2026.

| Gate | Status |
|---|---|
| Aaron closes Sprint 1.5 | MET. Aaron closed it Nov 27, 2026, 11:29 PM CT (D-030). |
| Operator authorization merged with green tests | MET. PR #17 (`855997e`) and the follow-up PR #18 (`7737475`) are merged. Tests are green on `main` per S2-00, reported by Antigravity, not independently re-run by PM. |
| `main` is green | MET per S2-00, reported: Jest 739 passed, 0 failed, 1 skipped; Vitest 34 of 34; web build ok. Reported by Antigravity, not independently re-run by PM. |
| Benchmark summary recorded on current `main` | MET. S2-00 recorded it on `15c52f9`. |

### Ready now (after the entry gates)

| ID | Description | Priority | Status | Size | Depends on | Deliverable | Acceptance |
|---|---|---|---|---|---|---|---|
| S2-00 | Run and record the baseline on current `main`: the 60-scenario benchmark, a full Jest run, and the 360-row re-run. This is also the benchmark the Sprint 1.5 closeout needs. | P0 | COMPLETED Nov 27, 2026 | S | Entry gates | A note of each command and its summary in `SPRINT-TRACKER.md`. | The 60-scenario summary is recorded (last recorded after PR #15: 5 policy mismatches, precision 0.875, recall 0.7368, 32 reviews; NOT YET RUN on `7737475`). The 360-row numbers are recorded for comparison (last recorded: false merges 0, missed 0, reviews 117/185, found 90/99, 8 automatic, all correct). The Jest total is recorded, and it replaces the unverified 728 and 733. The test rewrites `eval/reports/benchmark-report.md` and `.json`. Restore them with `git checkout -- eval/reports` unless Aaron wants new reports. No matcher or fixture edit. Order: `scripts/resetLocalDb.sh`, then `node --unhandled-rejections=warn scripts/seedDemoOrg.js`, then build `web/`, then `npx jest --forceExit`. **Result, Nov 27, 2026, on `main` `15c52f9`. Run by Antigravity in Aaron's terminal. Results reported by Antigravity, not independently re-run by PM.** Jest: 45 of 45 suites, 739 passed, 0 failed, 1 skipped (740). Vitest: 10 files, 34 of 34. Web build: ok. 60-scenario benchmark: 60 scenarios, 0 policy mismatches, precision 0.875 (14 true positives, 2 false positives), recall 0.7368 (14 true positives, 5 false negatives), 32 reviews. 360-row set: outcomes new 220, replay 5, review 117, import_error 10, auto_merge 8. False merges 0. Missed matches 0. Reviews 117 of 185 (82 same person, 35 different people, 0 wrong target). Found 90 of 99. Automatic decisions 8, all correct. The report files were restored and the working tree was clean. Commands and notes are in `SPRINT-TRACKER.md`. One note: `eval/syntheticMetrics.js` pins `EXPECTED.import_results_sha256` to the S1-04 file (`33afd385...`). The fresh import hashes to `865f6d1e...`. So the metrics were computed through the exported `joinRows` and `evaluate`, with no file edits. See BL-01. |
| S2-01 | Browser-check the built dashboard against a seeded synthetic demo org: results, likely duplicates, review queue list, completed decisions. | P0 | COMPLETED Nov 28, 2026 | S | Entry gates | Confirmed by Aaron on the hosted site (`golden-record.onrender.com`). | Each screen loaded after adding missing `import_batch.data_removed_at` by hand on hosted Neon (`migration_020` was not run; see D-032). |
| S2-02 | Verify confirm, reject, and unmerge end to end. | P0 | COMPLETED Nov 28, 2026 | S | S2-01 | Confirmed by Aaron on the hosted site; automated follow-up tests landed in PR #21. | Confirm, reject, and unmerge verified. Reviewer email on a closed review and integration API key check (`403` on conflict-review actions, `401` on `/v1/dashboard/*`) are covered by automated tests in PR #21 (still listed in open checks for live browser confirmation). |
| S2-03 | Summary metrics view. | P1 | COMPLETED Nov 28, 2026 (PR #21) | M | S2-01 | `GET /v1/dashboard/summary` in `src/routes/dashboard.js` and 4 summary boxes in `web/src/features/home/Overview.tsx` (merged as PR #21, `848c3bb`). | Shows Total records, Likely duplicates found, Reviews still waiting, and Reviews completed. Includes backend RLS/count test and `Overview.test.tsx`. Backlog note (BL-04): "Likely duplicates found" label counts every flagged pair, including kept-separate ones. |
| S2-04 | Decide whether the fan export gets score and signal columns. | P2 | COMPLETED Nov 28, 2026 (PR #22) | S | Aaron's decision | Decision by Aaron (D-031): dashboard export `/v1/dashboard/exports/fans` adds `confidence_score`, `signals_matched` (plain text), `matched_with_fan_id`, and `review_status` (20 columns); integration API export `/v1/export/fans` stays at 16 columns. Merged as PR #22 (`80f33cd`). | All 16 existing columns and order preserved; tests in `tests/routes/export.test.js` verify both the 20-column dashboard export and the unchanged 16-column API export. |
| S2-05 | Run the web tests (Vitest) and record the result. | P1 | COMPLETED Nov 28, 2026 | S | — | Recorded: Vitest 11 files, 39 of 39 passed on `main` (`84e5e7c`). | All web unit tests run and pass (`npm --prefix web test`). |
| S2-06a | Resolver: build D-023. The record-level rule for several exact-name candidates with a DOB conflict, stored in `conflict_queue`. Includes one small migration so a never-scored hold can store a null score. | P0 | COMPLETED Nov 28, 2026 (PR #23) | L | S2-00, D-023, D-026, D-027 | `migrations/migration_023.sql`, `src/modules/resolverEngine.js`, null-safe readers in `src/routes/conflicts.js` and `src/routes/export.js`, `docs/API_CONTRACT.md`, `docs/engineering/matching-policy.md`, and `tests/modules/d023.multiCandidate.test.js` (merged as PR #23, `349b525`). | Stable `ORDER BY` added (completes S1.5-09); D-023 evaluated before Path A including exact email; all qualifying exact-name candidates stored inside `conflict_queue.signals_matched` (D-026 Option A); `confidence_score = NULL` + `not_scored: true` on never-scored holds (D-027). 60-scenario benchmark: 0 policy mismatches, precision 0.875, recall 0.7368, 32 reviews. Hosted DB `conflict_queue.confidence_score` made nullable by hand (Nov 28, 2026). |
| S2-06b | Review screen: show every candidate for a D-023 review, with score, signals, disposition, and the veto trigger. Extend the existing review detail. | P0 | COMPLETED Nov 28, 2026 (PR #24 + PR #25) | M | S2-06a | `src/routes/dashboard.js`, `src/routes/conflicts.js`, `web/src/features/reviews/ReviewDetail.tsx`, `ReviewList.tsx`, `reviewFields.ts`, plus Jest & Vitest tests. Merged into S2-06a branch via PR #24 (`0f16a29`) and into `main` via follow-up PR #25 (`84e5e7c`). | Lists all D-023 candidates with score (or "Not scored"), plain-word matched signals, hold reason/birthday conflict badge, and radio pick sending `candidate_fan_id` to `POST /v1/conflicts/:id/confirm` (atomic swap + confirm in one transaction, 400 on invalid id). Plain 2-record reviews unchanged. |

### Carried in from Sprint 1.5

| ID | Description | Priority | Status | Where it lands |
|---|---|---|---|---|
| S1.5-07 | D-023 policy docs and pending fixtures (including the exact-email bypass case). Docs and fixtures only. | P0 | COMPLETED Nov 28, 2026 (via PR #23) | Superseded by live D-023 tests (`tests/modules/d023.multiCandidate.test.js`) and `docs/engineering/matching-policy.md` update in S2-06a (PR #23). |
| S1.5-09 | Stable lookup order for the same-name lookup. | P1 | COMPLETED Nov 28, 2026 (via PR #23) | Implemented in `src/modules/resolverEngine.js` (`ORDER BY il.first_seen_at ASC, il.fan_id ASC, il.id ASC`) as part of S2-06a (PR #23). |

### Backlog (not scheduled)

| ID | Description | Priority | Status | Size | Depends on | Deliverable | Acceptance |
|---|---|---|---|---|---|---|---|
| BL-01 | Make the hash pin in `eval/syntheticMetrics.js` optional or updatable. | P2 | NOT STARTED | S | — | A small change to `EXPECTED.import_results_sha256` handling in `eval/syntheticMetrics.js`. No change now. | The metrics script can run on a fresh import without editing the file. It still reports when the hash differs from the S1-04 file (`33afd385...`). Reason: the Nov 27, 2026 S2-00 import hashed to `865f6d1e...`, so the script's `main()` could not run, and the metrics were computed through `joinRows` and `evaluate`. |
| BL-02 | Hide deactivated operators in the operator list UI. | P3 | NOT STARTED | S | — | Filter or toggle in `web/src/features/account/Account.tsx`. | Deactivated operators are hidden by default (or behind a toggle) so active staff stay prominent. |
| BL-03 | Investigate flaky Jest suites seen once (parallel-worker session failures). | P3 | NOT STARTED | S | — | Root-cause and stabilize `dashboardSession.test.js`, `adminSafety.test.js`, and `dashboardRecords.test.js` under parallel Jest workers. | Seen once during S2-04 follow-up; passed cleanly on immediate re-run. |
| BL-04 | Clarify `"Likely duplicates found"` label on Overview. | P3 | NOT STARTED | S | — | Copy or filter adjustment on `web/src/features/home/Overview.tsx` / `GET /v1/dashboard/summary`. | Currently counts every flagged pair in `conflict_queue`, including pairs later kept separate (`rejected`). Decide whether to rename the label or exclude rejected pairs. |
| BL-05 | Prevent empty import batch on full CSV replay and show `"All rows were already imported."` | P2 | NOT STARTED | S | — | Guard in `src/modules/customerImport.js` + banner in `web/src/features/imports/ImportNew.tsx`. | Re-uploading an already-imported CSV does not create a 0-row `import_batch` and displays `"All rows were already imported."` (Found in S3-05, Nov 28, 2026). |

### Deferred (post–Sprint 3)

- **Allow re-importing a file after its earlier import is hidden** (`DEFERRED`) — `data_removed_at` hides fans but keeps `import_row.row_key` rows intact.
- **Sprint 3 audit items (`DEFERRED`, not needed for Sprint 4 buyer demos):** password reset (single-operator demo), integration key minting on hosted (dashboard-only demo), login-specific rate limit (100 req/min limiter covers demo), CSRF `Origin`/`Referer` check (`SameSite=Lax` + exact `CORS_ORIGIN` in place), and `schema_migrations` table (hosted schema verified at `001`–`023`, no Sprint 4 migrations planned).

### Held

Nothing is held on a decision now (unchanged at the Sprint 1.5 closeout). S2-06 was held for held-review Decisions 2 and 3 and D-023. Decision 2 is settled as Option A with one small migration (D-026), and D-023 implementation is approved (D-023 amendment), so S2-06 is ready and is split into S2-06a and S2-06b. Both are reported approvals, not verified by PM.

Not reported: the status of held-review Decision 3 and of Q2 to Q6. They are defined outside the repo. No Sprint 2 task above is written to depend on them. Systems Architect should confirm that none of them changes S2-06a or S2-06b.

## Sprint 3 — hosted demo — COMPLETED Nov 28, 2026 (pending Aaron's approval to proceed to Sprint 4)

Gate: `migration_022` (AUTH-02, PR #18) merged — **MET**. Hosted database updates completed (Nov 27–28, 2026): `migration_021` and `migration_022` applied; `import_batch.data_removed_at` added by hand (`migration_020` not run); `conflict_queue.confidence_score` made nullable by hand (`migration_023`); `UPDATE` on `import_batch` granted to `golden_record_app` by hand.

| ID | Description | Priority | Status | Size | Evidence / Acceptance |
|---|---|---|---|---|---|
| S3-01 | Hosted schema and grants check + hand-applied `UPDATE` grant on `import_batch`. | P0 | COMPLETED Nov 28, 2026 | S | Reported verified on Neon; `GRANT UPDATE ON import_batch TO golden_record_app` applied by hand; recorded in `docs/engineering/hosted-database-contract.md` and `tests/routes/tenantIsolation.test.js` (PR #27, `88fe6f2`). |
| S3-02 | Hosted RLS verification on a temporary Neon branch (`rls-check`). | P0 | COMPLETED Nov 28, 2026 | S | Verified on temporary Neon branch `rls-check` (deleted afterward): all 16 tenant tables RLS enabled & forced, `golden_record_app` has no `BYPASSRLS`, cross-org reads saw `0` rows (`fan`, `import_batch`, `conflict_queue`, `audit_log`), unset org errored `"invalid input syntax for type uuid"`; recorded in PR #27 (`88fe6f2`). |
| S3-03 | Add `healthCheckPath: /health` to `render.yaml` and confirm in Render settings. | P0 | COMPLETED Nov 28, 2026 | S | `GET /health` confirmed unauthenticated 200 without tenant queries; `healthCheckPath: /health` added in PR #27 (`88fe6f2`) and confirmed in Render settings. |
| S3-04 | Global Express JSON error handler (`index.js`) with Jest coverage. | P0 | COMPLETED Nov 28, 2026 | S | Final 4-arg `app.use(errorHandler)` returns `{ "error": "internal_error" }` (500 or `< 500` status) without stack traces or request-body logging; covered by `tests/routes/errorHandler.test.js` (PR #28, `88de9f3`). |
| S3-05 | Hosted end-to-end demo check on 200-record synthetic dataset. | P0 | COMPLETED Nov 28, 2026 | M | Nov 14 200-record synthetic dataset is loaded on hosted; Aaron confirmed Overview, Imported records, Review queue, and Exports all show data. Re-upload replay bug logged as `BL-05` (P2). |

Still open (non-blocking for Sprint 4): advisory-lock call sites check (all 3 call sites use `operator_org_${orgId}`, confirmed in Sprint 3 audit), D-025 confirmation, repo visibility (`private: false`), held-review Decision 3, and live browser check of reviewer email + integration key (automated tests in PR #21). `PROJECT-PLAN.md` still says "apply migrations `001`–`020`" (`main` has `001`–`023`).

## Sprint 4 — demo readiness

| ID | Description | Priority | Status | Size | Evidence / Acceptance |
|---|---|---|---|---|---|
| S4-02 | Demo UI polish (7 display-only frontend fixes: deduplicated merged field values, single post-action status banner, hide empty post-merge New record column, plain-language review header with confidence in words, consistent plain status labels, friendly Exports wake-up/retry banner, and "View completed" opening merged/kept separate/merge undone together). | P1 | COMPLETED Nov 30, 2026 | S | PR #30 (`s4-02-demo-ui-polish`, merged to `main`). Vitest: 12 files, 47 passed. Jest (`--runInBand`): 47 suites, 753 passed, 1 skipped (754 total). No engine, API shape, or schema changes. |
| S4-02b | Review queue list wording follow-up: rename "Server score" column to "Confidence" using `confidenceLabel` plain words (`Low confidence`, `Medium confidence`, `High confidence`, `Not scored`), and simplify the Review queue header copy. | P1 | COMPLETED Nov 30, 2026 | XS | PR #31 (`s4-02b-review-queue-wording`, open against `main`). Vitest: 12 files, 48 passed. Jest (`--runInBand`): 47 suites, 753 passed, 1 skipped (754 total). No engine, API shape, or schema changes. |

## Counts

Sprint 0: 7 tasks, 7 COMPLETED.
Sprint 1: 7 tasks, 7 COMPLETED. Sprint status is COMPLETED as of Nov 18, 2026. The second report is `eval/reports/synthetic-200-report.md`. The four demo picks are in `docs/demo/demo-examples.md`.
Sprint 1.5: 9 tasks. 7 COMPLETED in Sprint 1.5 (S1.5-01 to S1.5-06, S1.5-08); 2 carried to Sprint 2 and COMPLETED via PR #23 (S1.5-07, S1.5-09). Sprint status is COMPLETED as of Nov 27, 2026, closed by Aaron at 11:29 PM CT.
Pulled forward (operator authorization): 3 tasks. 2 COMPLETED (AUTH-01, AUTH-02). 1 NOT STARTED (AUTH-03).
Sprint 2: 8 tasks, 8 COMPLETED (S2-00 through S2-06b). COMPLETED Nov 28, 2026.
Sprint 3: 5 tasks, 5 COMPLETED (S3-01 through S3-05). COMPLETED Nov 28, 2026; recommend **PROCEED to Sprint 4** pending Aaron's approval. Backlog: 5 items (`BL-01`, `BL-05` P2; `BL-02`, `BL-03`, `BL-04` P3).
Sprint 4: S4-02 (PR #30, merged) and S4-02b (PR #31, open against `main`) COMPLETED Nov 30, 2026.
