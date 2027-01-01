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

## Hermetic contract coverage

Since 2027-01-01 the lab also runs synthetic *contract* harnesses (stdlib-only)
for deal terms (cash/installment/leasing/swap/partnership/presale/rent, cheques,
sureties, Persian digits, contradiction detection), the ad-moderation lifecycle
(draft->pending->approved->published, unpublished never in the feed, owner-only
publish, reject->resubmit), grounded answers with source IDs, expired-listing
handling, streaming order, provider status and error recovery. These are pure
synthetic checks of public contracts; they do not test or certify private
Bazaar Iran code.
