# bazaar-iran-ci-lab

## Lab policy

This independent public repository is for explicitly approved, non-confidential CI experiments only. Do not copy private repository history, proprietary code, credentials, personal data or internal documents here. Use synthetic test data. Obtain owner approval before publishing any project code. Record the tested revision and scope; a passing lab test does not certify the private project. Keep paid services disabled without owner approval. No private repository access tokens in public workflows. The private project remains the source of truth.


## Running the smoke tests

Requirements: Python 3.13 and Node.js 24. No third-party packages are required.

```bash
python -m unittest discover -s tests -v
node --test tests/node-smoke.test.js
```

## GitHub Actions

The `CI` workflow runs on pushes to `main`, pull requests targeting `main`, and manual `workflow_dispatch`. It uses standard `ubuntu-latest` runners, has a 10-minute job timeout, and grants only `contents: read`. It does not use caches, artifacts, third-party actions, paid services, or private-repository credentials.

## Security boundary

This public lab contains only independent smoke tests and synthetic test data. Do not add private Bazaar Iran source code, Git history, secrets, tokens, passwords, user data, internal documents, or private-repository credentials. A successful run validates only this lab's smoke-test environment; it does not validate the private product or Mission 324.

See [LAB_STATUS.md](LAB_STATUS.md) for current execution evidence and limitations.

 
## Stage 2: synthetic conversation and integration examples

The lab also includes an independent, synthetic Persian conversation example. It demonstrates message normalization, basic intent detection, multi-turn context and filter extraction, local fixture-based search, mocked API contract validation, safe handling of invalid responses, text chunking, and Node.js-to-Python subprocess interoperability.

Run all tests:

```bash
python -m unittest discover -s tests -v
node --test tests/node-smoke.test.js
```

All listings in `tests/fixtures/` are synthetic. The examples do not use a real API, database, network service, private repository, or application credentials. The chunking example simulates incremental text chunks; it is not live LLM token streaming or HTTP/SSE streaming. A successful lab run does not certify private Bazaar Iran code or Mission 324.


## Stage 3 — independent HTTP/SSE browser experiment

The lab includes a dependency-isolated Node.js HTTP server that emits synthetic Persian SSE events over separate time intervals, plus an HTML sample that consumes the response body incrementally and updates the DOM. A Playwright/Chromium test checks that the first text delta is visible before the completion event, then verifies the final text, completion state, HTTP event-stream content type, and absence of browser page errors.

Run locally after installing the pinned browser-test dependency and Chromium:

```bash
npm install --global --no-audit --no-fund playwright@1.66.1
playwright install chromium
NODE_PATH="$(npm root -g)" node --test tests/e2e/sse-browser.test.cjs
```

All streamed text is synthetic. The test does not use or imitate private Bazaar Iran source code, does not call Qwen or an external model/API, and does not prove the private application's browser integration or real-Qwen streaming. It validates only a generic HTTP/SSE-to-DOM streaming pattern. See [LAB_STATUS.md](LAB_STATUS.md) for the recorded public CI run.
