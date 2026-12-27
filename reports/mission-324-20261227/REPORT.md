# Independent verification report — Mission 324 homepage black-box run (2026-12-27)

Scope: this report belongs to the public lab only. It records black-box probes
sent over HTTP to a running deployment and a browser session. It contains no
private source, no credentials, no user data and no repository history from the
private product repository, and it is **not** a certification of that repository.

## 1. Internal lab suites (hermetic, no network)

| Command | Result |
|---|---|
| `python3 -m unittest discover -s tests -v` | 19 tests OK, 8 skipped (they need `BAZAAR_LAB_PRODUCT_BASE_URL`) |
| `node --test tests/node-smoke.test.js` | 5 pass, 0 fail |

Logs: `internal-suites.log`, `internal-node-suites.log`.

## 2. Black-box product suite against a real-model deployment

Command (base URL is a loopback deployment, demo OTP enabled for the probe):

```sh
BAZAAR_LAB_PRODUCT_BASE_URL=<base-url> BAZAAR_LAB_ALLOW_DEMO_OTP=1 \
  python3 -m unittest tests.test_product_e2e -v
```

Result: **6 passed, 2 failed** (`blackbox-real-model-stack.log`).

| Probe | Result | Note |
|---|---|---|
| `test_ai_chat_grounds_listing_answers_in_published_rows` | pass | answer grounded in published rows |
| `test_ai_chat_streams_partial_frames_with_consistent_provenance` | pass | partial frames + provenance metadata |
| `test_ai_status_publishes_the_configured_provider` | pass | provider reported as configured |
| `test_health_and_readiness_reports` | pass | — |
| `test_landing_page_serves_the_product_with_a_strict_csp` | pass | — |
| `test_public_listing_feed_returns_real_rows` | pass | — |
| `test_demo_otp_login_reaches_the_account` | fail | deployment returned `SMS_NOT_CONFIGURED` (no SMS service in that run) |
| `test_signed_in_user_can_create_and_publish_a_listing_with_a_photo` | fail | blocked by the same `SMS_NOT_CONFIGURED` |

## 3. Black-box product suite against a development server

Same suite, second deployment that has the demo SMS sink but no AI core and no
published listing (`blackbox-dev-server.log`, `blackbox-dev-server-login-create.log`):

| Probe | Result | Note |
|---|---|---|
| `test_demo_otp_login_reaches_the_account` | pass | OTP over the loopback SMS sink |
| `test_signed_in_user_can_create_and_publish_a_listing_with_a_photo` | pass | listing created through the public API |
| `test_health_and_readiness_reports` | pass | — |
| `test_landing_page_serves_the_product_with_a_strict_csp` | pass | — |
| `test_ai_chat_grounds_listing_answers_in_published_rows` | fail | `CORE_NOT_CONFIGURED` (honest 503) |
| `test_ai_chat_streams_partial_frames_with_consistent_provenance` | fail | same |
| `test_ai_status_publishes_the_configured_provider` | fail | same |
| `test_public_listing_feed_returns_real_rows` | fail | that database holds only unpublished drafts |

## 4. How to read these results

- The two runs are complementary: the real-model deployment proves the AI
  probes, the development deployment proves the login and publish probes.
  Neither runs all eight probes green on its own, and neither is evidence that
  the private product repository is release-ready.
- A failing probe here means "this deployment did not have the dependency the
  probe needs" or "this behaviour is broken now"; it never means the lab
  inspected the private code.
- The lab does not hold, import or mirror the private repository. Probe inputs
  are synthetic; listing rows created by the publish probe are the only writes.

## 5. Not covered

Model quality, payments, real SMS delivery, load capacity, privacy compliance,
and the owner's physical device. See `LAB_STATUS.md` for the standing limits of
this laboratory.
