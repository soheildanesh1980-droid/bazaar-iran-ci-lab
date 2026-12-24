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
