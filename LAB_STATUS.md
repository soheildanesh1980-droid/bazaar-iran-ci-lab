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

## Independent run against the live preview (2026-12-27)

- Target: `https://bazaar-iran-preview.pages.dev` (configured with
  `BAZAAR_LAB_PRODUCT_BASE_URL`, demo OTP explicitly enabled).
- Command: `python -m unittest tests.test_product_e2e -v`.
- Result: **8 tests passed, 0 failures** in 14.0 s.
- Covered: landing page CSP (`connect-src`, `data:`, no `'unsafe-eval'`,
  `frame-ancestors 'none'`), `/api/health`, `/api/ready`, public listing feed,
  demo OTP login, creating and publishing a listing with a photo, AI provider
  status, streamed provenance (attestation + several distinct partial frames) and
  listing answers that cite the published rows they used.
- Two lab-side defects were found and fixed while doing this, both visible only
  against a Cloudflare-fronted host: the probes sent Python's default user agent,
  which Cloudflare's browser-integrity rule rejects with `error code: 1010`, and
  they looked up HTTP fields with canonical capitalisation even though HTTP field
  names are case-insensitive and Cloudflare answers in lower case. Neither change
  relaxes an assertion; the CSP and citation checks now actually execute.
- Isolation unchanged: no private repository was cloned, read, or accessed, and no
  private code, history, memory or secrets were copied into this lab. This run
  certifies only that the public deployment answered these probes at that moment.

## Second independent run — updated preview (2026-12-27, evening)

- Target: `https://bazaar-iran-preview.pages.dev` after the preview rebuilt from
  the private branch commit `7164799a`.
- Command: `BAZAAR_LAB_PRODUCT_BASE_URL=https://bazaar-iran-preview.pages.dev
  BAZAAR_LAB_ALLOW_DEMO_OTP=1 python -m unittest tests.test_product_e2e -v`.
- Result: **8 tests passed, 0 failures** in 13.8 s (hermetic suites: 19 OK with
  8 live-only skips; node smoke 0 failures).
- One lab-side defect fixed: the grounded-listing probe looked for the model
  attestation only at the top level, while the product publishes it under
  `provenance.modelAttestationSha256` (exactly as the streaming probe already
  handled). The digest is still required, so the assertion is not relaxed.
- Product evidence seen through the public surface only: CSP on the landing
  page, `/api/health`, `/api/ready`, real listing feed, demo OTP login, draft
  creation, AI provider status, streamed provenance and a grounded answer that
  cites `sourceIds: ["32"]`.
- Isolation unchanged: the lab cloned and read only its own public repository; no
  private source, history, memory, secrets or user data. This run certifies only
  that the public preview answered these probes at that moment.

## Expanded hermetic contract coverage (2027-01-01)

- Added `tests/integration/deal_terms_engine.py`,
  `tests/integration/moderation_engine.py` and
  `tests/test_contracts_ext.py` — fully synthetic, standard-library-only
  contract harnesses. They validate the *public* contracts (not private
  product code, history, memory, secrets or user data):
  - Deal terms: cash/installment/leasing/swap/partnership/presale/rent,
    down-payment modes, cheque/promissory-note/surety/collateral guarantees,
    Persian digit normalization, financial contradiction detection.
  - Moderation lifecycle: draft -> pending -> approved -> published, unpublished
    never in the feed, owner-only publish, no duplicate decisions,
    reject -> resubmit -> publish.
  - Grounding/streaming: grounded answers carry a source ID, expired listings
    are never sources, first chunk precedes completion and chunk order is lossless,
    provider status shape, and transient-failure retry recovery.
- Local verification: `python -m unittest discover -s tests -q`
  -> **34 tests OK (8 live-only skips)**. Node smoke unchanged.
- Isolation unchanged: nothing from the private repository was copied; no keys,
  no user data, no private branches.
