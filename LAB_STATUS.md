# Public CI Lab — Status

**Status: OPERATIONAL — first public GitHub Actions smoke run passed.**

## Scope
This repository is an isolated public smoke-test laboratory. It validates only standard Python and Node.js runtimes and dependency-free sample tests. It does not test or certify private Bazaar Iran application code, Mission 324, production readiness, databases, external APIs, or model quality.

## Baseline and source
- Repository: `soheildanesh1980-droid/bazaar-iran-ci-lab`
- Branch: `main`
- Owner-provided baseline: `b39d52daa7b16986f7c9303eb40aca187c1f5f95`
- Baseline rechecked before changes: matched exactly.
- Implementation commit validated by CI: `6643a49fe3c42c3d93a5a853643cf464610c0017`
- Files changed from the baseline: `.github/workflows/ci.yml`, `tests/test_smoke.py`, `tests/node-smoke.test.js`, `README.md`, `LAB_STATUS.md`.
- Source of tests: authored independently for this public lab; no private repository was cloned, read, or accessed.

## Runtime and test results
- Runner label: `ubuntu-latest`; observed image: `ubuntu-26.04`.
- Python: `3.13.18`.
- Python command: `python -m unittest discover -s tests -v`.
- Python result: **3 tests passed, 0 failures**.
- Node.js: `v24.24.0`.
- Node command: `node --test tests/node-smoke.test.js`.
- Node result: **3 tests passed, 0 failures, 0 skipped**.
- Dependencies: Python and Node.js standard libraries only.
- Both test suites and their subprocess exit-code checks completed successfully.

## GitHub Actions workflow
- Workflow: `Public CI`, path `.github/workflows/ci.yml`, state active.
- Events: push to `main`, pull requests targeting `main`, and `workflow_dispatch`.
- Permissions: `contents: read` only.
- Job timeout: 10 minutes.
- Checkout: `actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1` (v7.0.1), `persist-credentials: false`.
- Python setup: `actions/setup-python@6d4fd22b20465ccc0f7354476588e8df7c9ca0e0` (v7.1.0).
- Node setup: `actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce`.
- The three pins were checked against their official upstream GitHub repositories; their commit signatures were valid.
- Node package-manager caching is explicitly disabled with `package-manager-cache: false`; no Python cache is configured.
- No third-party actions, artifact upload, or cache action is used.

## Verified GitHub Actions execution
- Run 1: `51642294364` — success on implementation setup commit `318ed4f4c5c7c5b376002cf1e95b1c04d43bfe39`.
- Run 2: `51642378713` — **success** on validated implementation commit `6643a49fe3c42c3d93a5a853643cf464610c0017`.
- Run 2 URL: https://github.com/soheildanesh1980-droid/bazaar-iran-ci-lab/actions/runs/51642378713
- Run 2 job: `Python and Node.js smoke tests` — completed / success.
- Logs confirm Python 3.13.18, Node.js 24.24.0, three successful tests in each runtime, `package-manager-cache: false`, and no test failures.

## Security and cost controls
- No private repository was accessed, cloned, or copied.
- No private source code, Git history, internal documents, user data, personal data, PAT, or private-repository token was added.
- Workflow permissions are restricted to `contents: read`; checkout credential persistence is disabled.
- GitHub-hosted standard `ubuntu-latest` runner only; no larger runner.
- No external paid service, application secret, custom token, artifact, or cache configured.
- GitHub's current billing documentation states standard GitHub-hosted runners in public repositories are free; larger runners are billed. This workflow uses the standard public-repository runner.
- Actual account billing is controlled by GitHub settings; this workflow was configured for **$0 incremental Actions runner cost**.

## Limitations
- This stage proves only that the public lab can provision the requested runtimes and run its sample tests on GitHub-hosted CI.
- It does not validate Bazaar Iran private code, Mission 324, integrations, the real model, or production deployment.
- `workflow_dispatch` is present in the workflow definition; a manual dispatch was not required because the push-triggered runs completed successfully.

## Next step
Use this public lab only for explicitly owner-approved, non-confidential, standalone tests. Before importing any project-specific test or code, review and approve its contents for public release. Keep the private repository as the source of truth.


## Final post-documentation verification
- Final pre-verification HEAD: `382c400ef3dfd6973b579fa9365c84fe7bb48b0d`.
- GitHub Actions run on that exact SHA: `51642528588` — completed successfully.
- Run URL: https://github.com/soheildanesh1980-droid/bazaar-iran-ci-lab/actions/runs/51642528588
- Job `Python and Node.js smoke tests`: success; all setup and test steps completed successfully.
- Logs confirm Python 3.13.18, 3 Python tests, Node.js 24.24.0, 3 Node tests, zero test failures, standard `ubuntu-26.04` runner image, checkout credentials persistence disabled, and Node package-manager caching disabled.
- The run produced zero artifacts.

 
## Stage 2 — independent synthetic functional test harness

**Status: PASS — GitHub Actions completed successfully on the implementation commit.**

- Implementation SHA tested: `7808507b4579ac1b4375ed3a83a42f7d8c60442e`.
- Workflow run: `51643342635`.
- Run URL: https://github.com/soheildanesh1980-droid/bazaar-iran-ci-lab/actions/runs/51643342635
- Runner: standard `ubuntu-latest`; Python `3.13.18`; Node.js `24.24.0`.
- Python: **11 tests passed**, 0 failures.
- Node.js: **5 tests passed**, 0 failures, 0 skipped.
- Total: **16 tests passed**, 0 failures.
- The Python suite checks Persian text normalization, intent detection, multi-turn context retention, city/price/bedroom/purpose filtering, synthetic fixture/API validation, invalid JSON and invalid API shape handling, safe error responses, and lossless text chunking.
- The Node suite checks runtime and standard library availability, the shared JSON contract, and real Node-to-Python subprocess interoperability using synthetic Persian conversation input and a mocked API error payload.
- Data source: `tests/fixtures/synthetic-listings.json`; every fixture is explicitly marked synthetic.
- No external network calls, real database, API keys, private repository access, private code, personal data, or secrets are used.
- Streaming scope: chunk generation and reconstruction are simulated in-process. This does **not** implement or certify live model-token streaming, HTTP streaming, or SSE.
- API scope: API behavior is simulated using local fixture data; no real API service is called.
- The existing CI workflow was reused; no new paid service, dependency, runner type, cache, artifact, or additional permission was introduced.
- Limitations: this validates only the generic public test harness. It does not test the private Bazaar Iran application, Mission 324, its model, integrations, or production readiness.

### Stage 2 files
- Added `tests/contracts/lab-contract.json`.
- Added `tests/fixtures/synthetic-listings.json`.
- Added `tests/integration/conversation_engine.py` and package marker.
- Added `tests/test_integration.py`.
- Extended `tests/node-smoke.test.js` with cross-runtime tests.
- README updated with test scope and execution commands.

### Next step for Mission 324
Recreate the relevant test patterns inside the private repository's authorized environment using its own code and non-public CI. Do not copy private source, internal prompts, private fixtures, or project memory into this public lab. Any future public test must be generic, synthetic, and independently reviewed before publication.


## Stage 3 — independent HTTP/SSE and Chromium browser verification (2026-12-24)

**Status: PASS — public GitHub Actions completed successfully on the experiment branch.**

- Public repository: `soheildanesh1980-droid/bazaar-iran-ci-lab` (independent public test laboratory only).
- Branch: `experiment/mission-324-sse-browser-20261224`.
- Tested head SHA: `83f07adb94afa7ddd6b045dd537ac3cf0f28a169`.
- Public draft PR: [#1 — independent incremental SSE browser experiment](https://github.com/soheildanesh1980-droid/bazaar-iran-ci-lab/pull/1).
- Workflow run for the verified final experiment head: [51651215708 — Public CI](https://github.com/soheildanesh1980-droid/bazaar-iran-ci-lab/actions/runs/51651215708).
- An earlier passing run, `51651013086`, is retained as historical execution evidence but is not the final-head citation.
- Runner: standard GitHub-hosted `ubuntu-latest`; no larger runner, cache, artifact, paid service, private-repository token, or private repository checkout.
- Job `Python and Node.js smoke tests`: **SUCCESS**. Existing Python and Node smoke suites completed successfully; Python compileall and JavaScript syntax checks also completed successfully.
- Job `Chromium browser test for incremental HTTP SSE`: **SUCCESS**. Playwright `1.66.1` and Chromium installation completed; the browser test passed.
- Browser assertions covered HTTP 200 and `text/event-stream`, first visible text delta before completion, final reconstructed text `سلام از آزمایشگاه`, completion state, and zero page errors.
- The HTTP/SSE server and browser page are newly authored generic lab examples using synthetic text. No private Bazaar Iran source, repository history, project memory, credentials, personal data, private endpoint, Qwen weights, or model credentials were transferred or used.
- Interpretation: this verifies a generic incremental HTTP/SSE-to-DOM browser pattern in the public lab. It does **not** verify the private application's frontend/backend integration, real Qwen inference, or Mission 324 Browser E2E.
- Private Mission 324 real-Qwen Browser E2E and private Build/CI remain **NOT_RUN / NOT_VERIFIED**. The private Actions freeze through 2026-12-31 remains in force for the private repository; the public-lab run does not override it.
- Public PR #1 remains **OPEN / DRAFT / UNMERGED**. Public `main` and private repository were not modified by the test-code experiment.


## Stage 4 — Extended HTTP/SSE and Browser Failure Coverage (2026-12-24)

- Tested implementation SHA: `f2b8bcf252bdcc39ec154356692235bbb56cfe98`.
- PR-triggered run: [51657051553](https://github.com/soheildanesh1980-droid/bazaar-iran-ci-lab/actions/runs/51657051553) — COMPLETED / SUCCESS.
- Push-triggered run: [51657046530](https://github.com/soheildanesh1980-droid/bazaar-iran-ci-lab/actions/runs/51657046530) — COMPLETED / SUCCESS.
- Python: 11/11; Node.js: 9/9; Chromium: 7/7; static validation: 5 Python, 6 JavaScript, 1 HTML, 1 CSS, 1 Shell.
- Browser scenarios cover interim DOM updates, ordered deltas, duplicate suppression, Persian UTF-8 across split bytes, HTTP 503, timeout, abrupt disconnect, truncated final frame, and sequence gaps. The two expected Chromium network diagnostics (HTTP 503 and incomplete chunked encoding on the deliberate disconnect case) are explicitly allowlisted; page errors and unexpected Console errors still fail.
- An earlier test commit `a7148a4a61018e4e2b56bdc494a7c5445a062ccd` had two assertion failures because those expected network diagnostics were treated as unexpected Console errors. The test assertion was narrowed in the tested SHA above; the seven Browser cases then passed.
- All fixtures and payloads are synthetic. No private repository contents, Git history, Qwen weights, secrets, or private evidence are used. This CI result is not proof of real Qwen streaming in the private product.
- This status-only record is added after the tested SHA; it changes no code and is not itself covered by a new CI run. The two run IDs above remain tied to the exact implementation SHA shown at the top.


## Stage 5 — Repository-boundary path correction and re-verified head (2026-12-25)

- Earlier head `5cb7121d` run [51697503182](https://github.com/soheildanesh1980-droid/bazaar-iran-ci-lab/actions/runs/51697503182) **FAILED**: `tests/test_platform_contracts.py` resolved `ROOT` to the `tests/` directory, so the contract/fixture paths and the repo-root boundary scan were wrong for the GitHub checkout layout.
- Correction commit `45c0355b` ("fix(lab): complete repository boundary path correction") resolves contract/fixture paths under `tests/` and scans the true repository root. It changes no product or private material.
- Head `45c0355b18ffbf097a917a8e51cf3a181e40eb75` re-verified on standard GitHub-hosted runners:
  - push run [51697622825](https://github.com/soheildanesh1980-droid/bazaar-iran-ci-lab/actions/runs/51697622825): **SUCCESS** (67s); `Python and Node.js contract tests` (11 steps) and `Chromium browser test for incremental HTTP SSE` (9 steps).
  - pull_request run [51697629421](https://github.com/soheildanesh1980-droid/bazaar-iran-ci-lab/actions/runs/51697629421): **SUCCESS** (74s).
- `ci.yml` at this head differs from the earlier successful `f2b8bcf2` only by a daily `schedule`, a `concurrency` group and job/step naming; the two-job structure (smoke + browser-sse) is unchanged.
- Local re-execution on `45c0355b` (2026-12-25): Python `unittest` 21/21 OK; Node `node-smoke` + `sse-parser` 9/9; `static_validate.py` 6 Python / 6 JavaScript / 1 HTML / 1 CSS / 1 Shell; `bash -n tests/smoke.sh` OK.

## Stage 6 — CSP data: URL upload contract (2026-12-25)

- Gap found: the lab had **no CSP contract check**, while there is a real browser-only upload failure when `connect-src` omits `data:` and a client reads a compressed image back with `fetch('data:...')`.
- Added independent generic test `tests/e2e/csp-connect-contract.test.cjs`: two synthetic localhost pages, one CSP per case, real Chromium. It asserts `connect-src 'self'` blocks `fetch(data:)` and `connect-src 'self' data:` allows it, with same-origin fetch working in both.
- Wired into the `browser-sse` job as "Verify CSP data: upload contract".
- Local verification (system Chromium with Playwright `1.66.1`): 2/2 cases PASS. No private source, secret, history or endpoint used.
- This asserts a generic web-platform contract only; it does not certify any private product CSP. The matching public CI run for this stage is recorded in the next dated entry.


## Stage 7 — Public CI result for the CSP contract (2026-12-25)

- Verified head: `d03de326826a7952af72f0a0e34fa4fa6eae5674` (branch `experiment/mission-324-sse-browser-20261224`).
- An earlier head `0f2f8a72` run [51712489089](https://github.com/soheildanesh1980-droid/bazaar-iran-ci-lab/actions/runs/51712489089) **FAILED with zero jobs**: the step name `Verify CSP data: upload contract` parsed as a YAML mapping. The name is now quoted and `ci.yml` was re-validated before pushing.
- Verified head:
  - push run [51712567088](https://github.com/soheildanesh1980-droid/bazaar-iran-ci-lab/actions/runs/51712567088): **SUCCESS**; `Python and Node.js contract tests` (11 steps) + `Chromium browser test for incremental HTTP SSE` (10 steps).
  - pull_request run [51712571832](https://github.com/soheildanesh1980-droid/bazaar-iran-ci-lab/actions/runs/51712571832): **SUCCESS**.
- Job-log evidence (run 51712567088): Python `Ran 21 tests ... OK`; Node `tests 9 / pass 9 / fail 0`; `Static validation passed: 6 Python, 7 JavaScript, 1 HTML, 1 CSS, 1 Shell`; SSE browser 7/7; CSP step: `connect-src without data: blocks a data: URL fetch` and `connect-src with data: allows the data: URL fetch`.
- Status: **PASS** — public synthetic contract only; it does not certify any private product or private Actions.

## Stage 8 — RTL, keyboard and contrast contract (2026-12-25)

- Added independent generic test `tests/e2e/rtl-layout.test.cjs` (synthetic page, real Chromium at 360×640): `dir=rtl` flow with the first control on the right edge, no horizontal overflow, DOM keyboard order with a visible focus ring, and WCAG AA body-text contrast.
- Wired into the `browser-sse` job as "Verify RTL, keyboard and contrast contract".
- Verified head `dd6c255a`:
  - push run [51717030809](https://github.com/soheildanesh1980-droid/bazaar-iran-ci-lab/actions/runs/51717030809): **SUCCESS**.
  - pull_request run [51717037043](https://github.com/soheildanesh1980-droid/bazaar-iran-ci-lab/actions/runs/51717037043): **SUCCESS**.
- Job-log evidence: `node --test tests/e2e/rtl-layout.test.cjs` printed four passing checks — RTL right-edge placement, no horizontal overflow, keyboard order plus focus ring, and contrast.
- Local measurement on the same file (2026-12-25, 4 vCPU / 16 GB container, system Chromium): 300 synthetic SSE requests at concurrency 30 gave 52.7 rps, p50 551 ms, p95 622 ms, p99 663 ms, 0 errors. The demo scenario streams on a scripted ~0.5 s schedule, so these numbers describe the harness only; they are **not** product capacity evidence.
- Status: **PASS** — generic web-platform contract only; it does not certify the private product's UI.

## Stage 9 — long-scroll, dedupe and boost ordering contract (2026-12-25)

- Added independent generic tests for a paginated marketplace feed:
  - `tests/e2e/ladder-long-scroll.test.cjs` (real Chromium): an in-process synthetic server serves 240 rows over 12 cursor pages — 3 active boosts, 1 boost outside the 30-day window, 3 expired, 2 deleted, 1 unapproved. It asserts a single occurrence per listing, stable order, active boosts leading the feed, the stale boost not prioritised, no hidden listing rendered, no banner inside the feed, an `aria-live` error with a working retry that resumes without duplicates, a five-item bottom bar clear of the last row, and scroll restoration after a detail view.
  - `tests/test_pagination_ladder_contract.py`: the same visibility, ordering, page-size and cursor rules as pure Python (9 cases), so they run in the dependency-free job.
- Wired into `browser-sse` as "Verify long scroll, dedupe and boost ordering contract"; `ci.yml` re-validated as YAML before pushing.
- Verified head `2c74db5bdf5e93ecc4cb2920dcc21ac3b5253d2f` (branch `experiment/mission-324-sse-browser-20261224`):
  - push run [51834493779](https://github.com/soheildanesh1980-droid/bazaar-iran-ci-lab/actions/runs/51834493779): **SUCCESS**, 2 jobs, real runners `GitHub Actions 1000006188/1000006189`, 13 and 11 steps.
  - pull_request run [51834499078](https://github.com/soheildanesh1980-droid/bazaar-iran-ci-lab/actions/runs/51834499078): **SUCCESS**, runners `1000006190/1000006191`.
- Job-log evidence (run 51834493779): new step `tests 4 / pass 4 / fail 0` in 3.8 s with `long-scroll pages=12 total=63ms slowest=26ms`; Python `Ran 30 tests ... OK`; Node `tests 9 / pass 9 / fail 0`; static validation `7 Python, 10 JavaScript, 1 HTML, 1 CSS, 1 Shell`.
- Local pre-push verification (system Chromium 156, Node 24.22): Python 30/30, Node smoke + SSE parser 9/9, static validation OK, new browser contract 4/4.
- Status: **PASS** — synthetic contract only. It does not certify the private product, its database, its AI integration, or the private Actions pipeline, which still has no runner assigned.

## Stage 10 — home hero, Tehran banner and five-item bar overlay contract (2026-12-25)

- Added `tests/e2e/home-shell-overlay-contract.test.cjs` (real Chromium, synthetic shell):
  - the hero panel must not contain the category grid or the feed, so a hero wrapper left open cannot clip the rest of the page;
  - the fixed bottom bar must hold exactly the five owner entries (آگهی‌ها، نشان‌ها، ثبت آگهی، چت و تماس، بازار من) and must never carry «هوش مصنوعی»;
  - the Tehran banner stays at least 80 px tall, is not covered by the bar at the top of the page, and the last feed row is not hidden by the bar at the end of the feed — checked on 320x480, 360x640, 390x844 and 640x360 (short landscape).
- `tests/e2e/feed-layout-contract.cjs` was updated from the old four-entry bar to the five owner entries, so both contracts now agree.
- Wired into `browser-sse` as "Verify home hero, banner and five-item bar overlay contract".
- Verified head `14cec8ba7d4812b23a917c8ef4cb9e6e77162899` (branch `experiment/mission-324-sse-browser-20261224`):
  - push run [51839684714](https://github.com/soheildanesh1980-droid/bazaar-iran-ci-lab/actions/runs/51839684714): **SUCCESS**, both jobs green.
- Job-log evidence (run 51839684714): Python `Ran 30 tests ... OK`; Node smoke + SSE parser `tests 9`; browser steps `sse 7`, `csp 2`, `rtl 4`, `feed 7`, `long-scroll 4`, `overlay 2` — 26 browser checks, none failed.
- Local pre-push verification (system Chromium, Node 24.22): the three browser contracts ran 13/13 with 0 failures; `tests/static_validate.py` passed (7 Python, 11 JavaScript, 1 HTML, 1 CSS, 1 Shell).
- Status: **PASS** — synthetic contract only; it does not certify the private product's real home page, its data source or its API.

## Stage 11 — independent assistant contract for the integrated AI (2026-12-25)

- Added `tests/test_ai_contracts.py` (12 tests, pure in-memory harness, no private code):
  - grounding: every citation must exist in the supplied context and inactive rows (hidden/expired) are never cited;
  - an empty or fully inactive context is refused with an explicit "no data" answer instead of an invented listing;
  - memory is written only after explicit consent and is erased when consent is withdrawn;
  - memory never crosses account boundaries;
  - a price change is a proposal first, applied only after the owning account confirms the token, only once, and never for an inactive listing.
- Wired automatically into the existing Python job (`python -m unittest discover -s tests -v`); no workflow change was needed.
- Verified head `2a28bce62360d13f61aaa4c7bd125cca5008e7e0` (branch `experiment/mission-324-sse-browser-20261224`):
  - push run [51861423863](https://github.com/soheildanesh1980-droid/bazaar-iran-ci-lab/actions/runs/51861423863): **SUCCESS**.
  - pull_request run [51861428226](https://github.com/soheildanesh1980-droid/bazaar-iran-ci-lab/actions/runs/51861428226): **SUCCESS**.
- Local pre-push verification: `python -m unittest discover -s tests` → `Ran 42 tests ... OK`; `python tests/static_validate.py` → `8 Python, 11 JavaScript, 1 HTML, 1 CSS, 1 Shell` passed.
- Status: **PASS** — synthetic contract only. It states generic marketplace-AI expectations; it does not certify the private product's real model, backend, database or privacy implementation.
