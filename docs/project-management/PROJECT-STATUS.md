# Golden Record — Project Status

Snapshot dated Nov 28, 2026 (CT), Sprint 3 closeout.

`main` is the source of truth at `88de9f3` (PR #28 merge, Nov 28, 2026). Sprint 3 merges on `main` (Nov 28, 2026): PR #26 (`8fa871a`, Sprint 2 closeout docs), PR #27 (`88fe6f2`, S3-03 Render `healthCheckPath`, `import_batch` `UPDATE` grant, hosted RLS verification), and PR #28 (`88de9f3`, S3-04 Express JSON error handler). `render.yaml` sets `branch: main` (D-020).

Numbers marked "reported" were not run by PM. They are labeled UNVERIFIED. Nothing here is a new PM measurement. The S2-00 numbers were run by Antigravity in Aaron's terminal and reported to PM.

## Dashboard

| | |
|---|---|
| Health | Green on `main` (`88de9f3`): Jest 47 suites (753 passed, 0 failed, 1 skipped via `--runInBand`), Vitest 11 files (39 of 39). Hosted Neon schema, `import_batch` `UPDATE` grant, and hosted RLS verified; Render `/health` check active; synthetic demo data confirmed live. |
| Current milestone | Commercial demo on the existing engine. |
| Current sprint | Sprint 3, hosted demo — **COMPLETED Nov 28, 2026**. **Recommend PROCEED to Sprint 4** (pending Aaron's approval). |
| `main` | `88de9f3`. Render deploys this branch. |
| Sprint 0 tasks | 7 of 7 COMPLETED. |
| Sprint 1 tasks | 7 of 7 COMPLETED (Nov 18, 2026). |
| Sprint 1.5 | COMPLETED Nov 27, 2026, closed by Aaron at 11:29 PM CT (D-030). Carried-in S1.5-07 and S1.5-09 completed in Sprint 2 via PR #23. |
| Pulled forward | Operator authorization (D-024): built and merged (PR #17, PR #18). Aaron's confirmation of the move is not recorded (D-025). Hosted `migration_021` and `migration_022` done; `import_batch.data_removed_at`, nullable `conflict_queue.confidence_score`, and `UPDATE` on `import_batch` applied by hand (D-032). |
| Sprint 2 | 8 of 8 tasks COMPLETED (S2-00 through S2-06b, PR #21–#25). |
| Sprint 3 | 5 of 5 tasks COMPLETED (S3-01 through S3-05, PR #27–#28). |
| Blockers | None. Open/deferred items recorded below. |
| Next action | Aaron's approval to proceed to Sprint 4. |

## What is done

| Piece | State |
|---|---|
| PR #13 (Sprint 1 report and demo examples) | Merged Nov 18, 2026 (`d547a06`). |
| Direct commits to `main` | Nov 20–21, 2026 CT: `52a99f0` retrieval requirements, `a651d44` one-edit surname retrieval, `bad944d` Decision 6, `644cecd` Decisions 3 and 6 reconciled, `756a6eb` nickname retrieval and first-name conflict. |
| PR #15 (false-merge holds) | Merged Nov 21, 2026, 10:56 PM CT (`f332b97`). 14 files. Risky exact-email and exact-name cases now open a review instead of a hard match. Retrieval adds candidates and does not decide. |
| PR #16 (fixtures only) | Merged Nov 27, 2026, 9:23 PM CT (merge `04eb817`, branch commit `b80b60b`). 2 files, 12 edits: 7 cases in `level2-cases.json` and 5 scenarios in `benchmarkCases.js`, all moved to the review outcome. `src/` untouched. `same-name-one-birthday-matches` was left unchanged on purpose. |
| PR #17 (operator authorization) | Merged Nov 27, 2026, 9:31 PM CT (merge `855997e`, branch commit `d60aff0`). 34 files, 1 commit. Operator roles, admin-only operator management, a block that stops integrations from confirming, rejecting, or unmerging, and audit attribution. Adds `migrations/migration_021.sql`. Does not touch the resolver, the matcher, or the evaluation fixtures. |
| PR #18 (admin safety fixes) | Merged Nov 27, 2026, 9:50 PM CT (merge `7737475b9bf5e725e43faea70c7aa2f9637d7d72`, branch commit `fd6cd3d`). 6 files, +490 −3. Adds `migrations/migration_022.sql` (earliest-created active operator becomes admin in any org with no active admin, by `created_at`, then `id`), last-admin protection, `scripts/promoteOperator.js`, and a generic duplicate-email error. Reported Jest 739 passed and 1 skipped (Antigravity, not verified). Touches no resolver, fixtures, or project docs. |
| PR #19 (Sprint 1.5 closeout docs) | Merged Nov 27, 2026, 11:20 PM CT (merge `15c52f9565c5f6771032686191d99c8614bd2b98`, branch commit `4cab1a2`). 3 files (`TASK-BOARD.md`, `PROJECT-STATUS.md`, `DECISION-LOG.md`), +270 −96. Docs only. |
| S2-00 (baseline on `15c52f9`) | COMPLETED Nov 27, 2026. Run by Antigravity in Aaron's terminal. Reported, not re-run by PM. Numbers below. Commands are in `SPRINT-TRACKER.md`. |
| Hosted `migration_021` and `migration_022` | Reported run with zero errors. The only org's only operator (Aaron's account) was promoted to admin: 1 active operator, 1 active admin. `/health` 200. Aaron relayed Antigravity's report. Not verified by PM. |
| PR #14 (older copy of the failure analysis) | Still open. Not merged. The file on `main` is newer. Aaron decides whether to close it. Open PRs: #14 and #6. |
| PR #20 (Sprint 1.5 closeout & S2-00 baseline docs) | Merged Nov 28, 2026 (`091850f`). |
| PR #21 (S2-03 Overview summary counts + S2-02 tests) | Merged Nov 28, 2026 (`848c3bb`). Adds `GET /v1/dashboard/summary`, four summary boxes on Overview, and automated tests for closed-review reviewer email and integration API key enforcement. |
| PR #22 (S2-04 Dashboard export score & signals) | Merged Nov 28, 2026 (`80f33cd`). Dashboard export `/v1/dashboard/exports/fans` adds `confidence_score`, plain-text `signals_matched`, `matched_with_fan_id`, and `review_status` (20 columns); integration API `/v1/export/fans` stays at 16 columns (D-031). |
| PR #23 (S2-06a D-023 multi-candidate engine + `migration_023`) | Merged Nov 28, 2026 (`349b525`). Adds `migrations/migration_023.sql` (`conflict_queue.confidence_score` nullable), stable lookup `ORDER BY` (S1.5-09), D-023 escalation before Path A including exact email, D-026 Option A candidate storage, D-027 `NULL` + `not_scored: true`, and null-safe readers. |
| PR #24 + PR #25 (S2-06b multi-candidate review screen) | PR #24 (`0f16a29`, into S2-06a branch) and follow-up PR #25 (`84e5e7c`, into `main`), merged Nov 28, 2026. Shows all candidates with score / `"Not scored"`, plain-word signals, hold reason, and `candidate_fan_id` confirm swap. |
| Hosted database manual updates (Nov 28, 2026) | `import_batch.data_removed_at` added by hand (`migration_020.sql` was NOT run because it would drop newer audit event types from `021`/`022`). `conflict_queue.confidence_score` made nullable by hand (matches `migration_023.sql`; verified `is_nullable = YES`). `UPDATE` on `import_batch` granted to `golden_record_app` by hand. |
| Hosted RLS check | **COMPLETED (Nov 28, 2026, PR #27 `88fe6f2`).** Verified on a temporary Neon branch (`rls-check`, deleted afterward): all 16 tenant tables have RLS enabled and forced, `golden_record_app` has no `BYPASSRLS`, cross-org reads returned `0` rows (`fan`, `import_batch`, `conflict_queue`, `audit_log`), and unset org errored with `"invalid input syntax for type uuid"`. Also added `healthCheckPath: /health` in `render.yaml` (confirmed in Render settings). |
| S3-04 (Express JSON error handler) | **COMPLETED (Nov 28, 2026, PR #28 `88de9f3`).** Added global 4-arg Express error handler as the last `app.use` in `index.js` returning clean `{ "error": "internal_error" }` JSON (status 500 or error's `< 500` status) without stack traces or request-body logging, with Jest coverage in `tests/routes/errorHandler.test.js`. |
| S3-05 (Hosted end-to-end check) | **COMPLETED (Nov 28, 2026).** 200-record synthetic dataset from Nov 14 is loaded on hosted; Aaron confirmed Overview, Imported records, Review queue, and Exports all show data. Re-upload replay finding logged as `BL-05` (P2). |
| S4-02 (Demo UI polish) | **COMPLETED (Nov 30, 2026, PR #30 merged to `main`).** 7 display-only frontend fixes across ReviewDetail, ReviewList, Overview, Exports, and `reviewFields`: deduplicated merged field values, single post-action status banner, hidden empty post-merge New record column, plain-language review header with confidence in words, consistent plain status labels (`Merged`, `Kept separate`, `Merge undone`), friendly Exports wake-up/retry banner, and "View completed" opening all completed decisions together. Vitest 12 files (47 passed); Jest 47 suites (753 passed, 1 skipped). No engine, API, or schema changes. |
| S4-02b (Review queue list wording) | **COMPLETED (Nov 30, 2026, PR #31 open on `s4-02b-review-queue-wording`).** Display-only follow-up to PR #30: renamed Review queue's `Server score` column to `Confidence` using `confidenceLabel` plain words (`Low confidence`, `Medium confidence`, `High confidence`, `Not scored`), and simplified the Review queue header copy. Vitest 12 files (48 passed); Jest 47 suites (753 passed, 1 skipped). No engine, API, or schema changes. |
| Dashboard | `web/` is on `main` with Overview (including 4 summary boxes), Imports, Records, Reviews (including multi-candidate D-023 view and `"Not scored"`), Exports (20-column dashboard CSV), and Account. |

## Numbers

Sprint 3 closeout on `main` `88de9f3` (Nov 28, 2026):

| | Value | Notes |
|---|---|---|
| Jest | 47 of 47 suites. 753 passed, 0 failed, 1 skipped (754). | Run with `FIRESTORE_SYNC=off npx jest --forceExit --runInBand` (parallel run hit 2 transient `BL-03` flakes). |
| Vitest | 11 files, 39 of 39 passed, 0 failed, 0 skipped. | `npm --prefix web test`. |
| 60-scenario benchmark (current) | 60 scenarios. 0 policy mismatches. Precision **0.875** (14 TP, 2 FP). Recall **0.7368** (14 TP, 5 FN). F1 0.8. 32 reviews. | Matches S2-00 and S2-06a. |
| 60-scenario benchmark (older Sprint 1 reported) | Precision **90.5%** (`0.9048`), Recall **79.2%** (`0.7917`), 0 policy mismatches, 27 reviews. | Pre-Sprint 1.5 baseline. Does not match current numbers (0.875 / 0.7368); both are recorded here and neither is changed. |
| 360-row set, outcomes | new 220, replay 5, review 117, import_error 10, auto_merge 8 (360 total). | Reported by Antigravity. Not independently verified. |
| 360-row set, identity | False merges 0. Missed matches 0. Reviews 117 of 185 (82 same person, 35 different people, 0 wrong target). Found 90 of 99. Automatic decisions 8, all correct. | Reported by Antigravity. Not independently verified. Same as the after-PR #15 record, so PR #16, #17, #18 and #19 did not move it. |
| Hash pin | `eval/syntheticMetrics.js` pins `EXPECTED.import_results_sha256` to the S1-04 file (`33afd385...`). The fresh import hashed `865f6d1e...`. | Metrics were computed through the exported `joinRows` and `evaluate`, with no file edits. Backlog item BL-01 (P2). No change now. |
| Working tree | Report files restored. Tree clean. | Reported by Antigravity. |
| Earlier numbers | After PR #15: Jest 720 passed, 8 failed, 1 skipped; benchmark 5 mismatches. After PR #16: Jest 728 passed, 1 skipped (reported). PR #17 branch: 733 passed, 1 skipped (reported). PR #18: 739 passed, 1 skipped (reported). | Superseded by S2-00 above. |
| Sprint 1 baseline | 698 passed, 1 skipped. 60 scenarios, 0 mismatches, precision 0.9048, recall 0.7917, 27 reviews. 19 false merges, 13 missed matches. | Recorded in `SPRINT-TRACKER.md`. |

Rules that still hold: 8/8 means every automatic decision that is left was correct. It does not mean the hard cases were solved. They are in the 117 reviews. The rule of three on a perfect 8 is 3/8. All data is synthetic.

## Decisions since the last snapshot (D-023 to D-030)

All in `DECISION-LOG.md`.

| ID | One line | State |
|---|---|---|
| D-023 | Several exact-name candidates with a DOB conflict go to Path D. No automatic match, even on an exact email. | Policy approved Nov 23, 2026, 2:33 PM CT. Implementation approved Nov 27, 2026, 9:39 PM CT, reported by Systems Architect, not verified. |
| D-024 | Operator authorization. | As merged in PR #17. PM added a note. |
| D-025 | Authorization pulled forward from Sprint 3. | PENDING Aaron's confirmation. |
| D-026 | Held-review Decision 2 is Option A: candidates live inside the `conflict_queue` record. No new table. One small migration allowed (`migration_023`: make `confidence_score` nullable). | Reported approved, not verified. Migration allowance: Aaron, Nov 27, 2026, 9:46 PM CT, relayed by Systems Architect. |
| D-027 | A hold that was never scored stores a null `confidence_score` plus a `not_scored` flag, never 0. | Reported approved, not verified. The column conflict is settled by the D-026 migration. |
| D-028 | Resolver and review-screen work added to Sprint 2. | Reported approved, not verified. Scope change. |
| D-029 | Hold on the hosted run of `migration_021` and `migration_022` until the admin result is Aaron. Rule: earliest-created active operator per org becomes admin (`created_at`, then `id`). | Rule reported by Systems Architect, not verified. `migration_022` is merged (PR #18). Hosted run reported done, admin result is Aaron's account (reported, not verified by PM). Open: Render sign-in, and the lock call sites. |
| D-030 | Sprint 1.5 is closed. S1.5-07 and S1.5-09 carry into Sprint 2. | APPROVED by Aaron, Nov 27, 2026, 11:29 PM CT ("close sprint 1.5"). |

The held-review Decisions 1, 2, and 3 are not defined in the repo. The only repo mention is `tasks/handoff.md`. Decision 1 is PR #16's title. Decision 2 is Option A as reported. Decision 3, and questions Q2 to Q6, have no reported answer.

## Open

- Reviewer email on a closed review and integration API key check: covered by automated tests in PR #21 (still open for live hosted spot-check if desired).
- Advisory-lock call sites: confirm all three call sites use the same key (`hashtext('operator_org_' + org_id)`).
- Aaron: confirm the authorization pull-forward (D-025).
- Repo visibility: `AFranklin30/golden-record` is currently public (`private: false`).
- Held-review Decision 3 (and Q2–Q6): status not reported.
- Aaron: PR #17 open questions 1 and 3 (integration reads, demo init admin), and decide on closing stale PR #14.
- Backlog (not scheduled): `BL-01` (P2, optional/updatable hash pin in `eval/syntheticMetrics.js`); `BL-05` (P2, don't create empty import batch on full CSV replay and show `"All rows were already imported."`); `BL-02` (P3, hide deactivated operators); `BL-03` (P3, flaky Jest parallel-worker failures); `BL-04` (P3, `"Likely duplicates found"` label counts every flagged pair including kept-separate ones).
- Deferred from Sprint 3 (not needed for Sprint 4 demos): allow re-importing a file after its earlier import is hidden; password reset; integration key minting on hosted; login-specific rate limit; CSRF `Origin`/`Referer` check; `schema_migrations` tracking table (details in `SCOPE-AND-BACKLOG.md`).
- No CI workflow in the repo (`.github` is absent).
- The README path C sentence is still wrong (README says the existing fan is returned). Do not change the resolver to match it.

## Entry gates for Sprint 2

All MET as of Nov 27, 2026.

| Gate | State |
|---|---|
| Aaron closes Sprint 1.5 | MET. Closed Nov 27, 2026, 11:29 PM CT (D-030). |
| Operator authorization merged with green tests | MET. PR #17 and PR #18 merged. Tests green per S2-00 (reported). |
| `main` green | MET per S2-00 on `15c52f9` (reported by Antigravity; not re-run by PM). |
| Benchmark summary recorded on current `main` | MET. S2-00. |

Hosted gate for Sprint 3: `migration_022` merged: met. Hosted `021` and `022` run: reported done. Still open: Render sign-in and the lock call sites.

## Risks

- **Hosted run is a report, not a check by PM.** The hosted run of `migration_021` and `migration_022` (zero errors, Aaron's account is the one admin, `/health` 200) was relayed from Antigravity. PM cannot see the hosted database or service. A real dashboard sign-in on Render is still needed.
- **Advisory-lock key.** Operator creation and deactivation use `pg_advisory_xact_lock(hashtext('operator_org_' + org_id))` per PR #18's body. PM did not read the code. If one of the three call sites uses another key, two admin changes could run at the same time.
- **Resolver work in Sprint 2.** S2-06a changes the matcher on the email path and the name path. The benchmark and the 360-row results can move. The S2-00 baseline is recorded: 0 policy mismatches, 32 reviews, 0 false merges, 117 reviews of 185, 8 automatic decisions. S2-06a must show no new false merges.
- **Null scores reach every reader of `confidence_score`.** The migration makes the column nullable. Any reader that assumes a number can break. S2-06a lists them and tests each. PM checked only `src/routes/dashboard.js`, not the other readers.
- **Flaky scenario.** `same-name-one-birthday-matches` depends on an unordered lookup. It can fail on a later run with no code change. It passed in the S2-00 run. It is carried into S2-06a (S1.5-09).
- **Pending D-023 fixtures.** S1.5-07 is carried over. Until the pending fixtures are live tests, the exact-email bypass case has no live test.
- **Hash pin.** The metrics script cannot run end to end on a fresh import until BL-01 is done. Metrics were computed through exported functions, so the numbers are usable, but it is a manual step.
- **Scope record.** D-025 (authorization pulled forward) is not confirmed by Aaron. Operator management sits next to the "multi-tenant admin product" exclusion in `SCOPE-AND-BACKLOG.md`.
- **Repo visibility.** GitHub's API shows `AFranklin30/golden-record` with `private: false`. The task brief calls it private. Check the setting in GitHub.

## Unverified

- Every Jest and Vitest number above except the old Sprint 1 baseline. S2-00's 739 passed and 1 skipped, Vitest 34 of 34, and the benchmark and 360-row results were run by Antigravity and reported. PM did not re-run them.
- The hosted run of `migration_021` and `migration_022` and its result.
- The Nov 27 approvals relayed by Systems Architect (D-023 amendment, D-026, D-027, D-028), Aaron's 9:46 PM CT migration quote, and the `migration_022` rule.
- Whether the live Render service runs `15c52f9`.
- Whether any code that reads `conflict_queue.signals_matched` can handle a candidate list. PM did not read that code.

## Earlier audit

The corrected test run, the corrected benchmark, the original audit, and the finding table from the Nov 16, 2026 version of this file are in git history for this file. `SPRINT-TRACKER.md` keeps the Sprint 1 and Sprint 1.5 run records. They are not repeated here.
