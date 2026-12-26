# bazaar-iran-ci-lab

## Purpose and authority boundary

This is the independent public test laboratory for generic, non-confidential Bazaar Iran marketplace and central-AI interface contracts. It is not the Bazaar Iran product, is not a mirror of the private repository, and cannot certify private product behavior.

The private project remains the source of truth. This lab may contain only independently authored generic harnesses, public interface contracts, and clearly labeled synthetic fixtures. Never copy private source code, Git history, internal prompts, internal project documents, credentials, personal data, user records, or private endpoints into this repository. Owner approval is required before publishing any project-derived material.

## Current executable coverage

- Python 3.13 and Node.js 24 runtime smoke tests.
- Synthetic Persian normalization, limited intent detection, multi-turn context extraction and real-estate fixture filtering.
- Synthetic API response contract validation and Node-to-Python subprocess interoperability.
- Incremental SSE parsing, UTF-8 byte-boundary handling, duplicate/sequence validation and truncated-frame rejection.
- Generic synthetic HTTP/SSE browser scenarios in Chromium: progressive DOM updates, ordering, duplicate suppression, HTTP 503, timeout, disconnect, truncated frame and sequence gap.
- Generic CSP contract in Chromium: a page that reads a compressed `data:` image URL with `fetch()` must be served with `data:` in `connect-src`; `connect-src 'self'` blocks the read and breaks client-side upload. Both directions are asserted.
- Generic RTL and accessibility contract in Chromium at 360×640: `dir=rtl` flow with the first control on the right edge, no horizontal overflow, DOM keyboard order with a visible focus ring, and WCAG AA body-text contrast.
- Public capability contract checks across goods/classifieds, real estate, vehicles, services, hiring, education, business/trade, agency CRM, orders/payments, messaging, trust/safety, geo/location, developer platform and central AI.
- Public repository boundary checks for synthetic fixture labeling, common credential patterns, read-only workflow permissions and forbidden private-repository identity.

The capability contract is a test specification, not evidence that corresponding private APIs exist or were exercised. All domain workflow tests currently validate the generic contract and safety rules. Real product API, database, Qwen and live user-flow integration remain NOT_RUN / NOT_VERIFIED until a separately approved public test adapter or a safe private test environment is available.

## Run locally

Requirements: Python 3.13, Node.js 24, and (for browser E2E) Playwright 1.66.1 plus Chromium.

```bash
python -m unittest discover -s tests -v
node --test tests/node-smoke.test.js tests/e2e/sse-parser.test.cjs
python tests/static_validate.py
bash -n tests/smoke.sh
```

Browser suite:

```bash
npm install --global --no-audit --no-fund playwright@1.66.1
playwright install chromium
NODE_PATH="$(npm root -g)" node --test tests/e2e/sse-browser.test.cjs
```

## GitHub Actions policy

- Public-only workflow; standard `ubuntu-latest` runners.
- Events: pushes to `main` and the Mission 324 experiment branch, pull requests to `main`, daily scheduled run on the default branch, and manually requested public-lab dispatch.
- Permissions: `contents: read` only; checkout credential persistence disabled; actions pinned to full commit SHAs.
- No private-repository checkout, private token, paid service, cache, artifact upload, or deployment.
- The public lab remains active while private-repository Actions are frozen through 2026-12-31. This does not authorize private Actions runs.
- After 2026-12-31, private Actions may resume only after checking current quota, billing, and runner policy; public CI continues independently.

## Mission 324 relationship

Mission 324 remains the continuing private-project mission. Public lab experiments provide reusable, generic conformance tests for conversation context, AI orchestration boundaries, SSE transport, browser rendering, safety controls and domain workflows. They do not transfer private implementation and do not count as proof of real Qwen-to-product-browser integration. Keep every result tied to its exact tested SHA and workflow run.

See [LAB_STATUS.md](LAB_STATUS.md) for dated evidence and current gaps.

## Stage 8: long-scroll feed, dedupe and boost ordering

`tests/e2e/ladder-long-scroll.test.cjs` is an independent Chromium contract for the behaviour
of a paginated marketplace feed under a long scroll. It serves its own synthetic pages from an
in-process HTTP server: 240 fabricated rows where three carry an active paid boost, one carries a
boost outside the 30-day window, three are expired, two are deleted and one is unapproved.

The contract asserts that:

- every visible listing appears exactly once while scrolling 12 pages to the end,
- the served order stays stable and active boosts lead the feed while the stale boost does not,
- deleted, expired and unapproved listings never reach the page,
- the feed element contains listing rows only, with no banner or ad slot between rows,
- a failed page shows an error through `aria-live` with a retry control, and retry resumes
  without duplicating rows,
- a five-item bottom bar stays below the last row,
- the scroll position is restored when a detail view is closed.

`tests/test_pagination_ladder_contract.py` checks the same ordering, visibility, cursor and page
size rules as pure Python logic, so they run in the dependency-free contract job.

Local verification uses the system Chromium through `LAB_CHROMIUM_PATH`; in CI the pinned
Playwright build is used. A passing run here still certifies only this synthetic harness.
