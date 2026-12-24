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
