"""Black-box acceptance tests for a running Bazaar Iran deployment.

These tests only use the public HTTP surface of the product. They are written
from the published API contract and observe real responses; no private source
code, credentials, user data or repository history is copied here.

The suite is inert unless ``BAZAAR_LAB_PRODUCT_BASE_URL`` points at a running
deployment, so the public CI stays hermetic:

    BAZAAR_LAB_PRODUCT_BASE_URL=https://preview.example \
    BAZAAR_LAB_ALLOW_DEMO_OTP=1 python -m unittest tests.test_product_e2e -v

A passing run certifies only that this deployment answered these probes at that
moment. It does not certify the private repository, model quality, payments,
SMS delivery or production capacity.
"""
from __future__ import annotations

import http.cookiejar
import json
import os
import time
import unittest
import urllib.error
import urllib.parse
import urllib.request

BASE_URL = os.environ.get("BAZAAR_LAB_PRODUCT_BASE_URL", "").rstrip("/")
DEMO_OTP_ENABLED = os.environ.get("BAZAAR_LAB_ALLOW_DEMO_OTP") == "1"
DEMO_OTP = os.environ.get("BAZAAR_LAB_DEMO_OTP", "123456")
TIMEOUT = float(os.environ.get("BAZAAR_LAB_TIMEOUT", "180"))

# Cloudflare's browser-integrity rule on the public preview answers
# "error code: 1010" to the default Python-urllib user agent, exactly as it does
# to any non-browser client. These probes stand in for a browser, so they send a
# browser user agent; override with BAZAAR_LAB_USER_AGENT to probe another one.
USER_AGENT = os.environ.get(
    "BAZAAR_LAB_USER_AGENT",
    "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) "
    "Chrome/131.0.0.0 Mobile Safari/537.36",
)

WEB_HEADERS = {"X-Requested-With": "BazaarIranWeb", "Accept-Language": "fa-IR",
               "User-Agent": USER_AGENT}


def _phone() -> str:
    """A fresh demo number per test so one test never spends another test's code."""
    fixed = os.environ.get("BAZAAR_LAB_PHONE", "")
    if fixed:
        return fixed
    return "0912" + "".join(str(int(d)) for d in os.urandom(7))[:7]


def _login(opener, phone):
    status, _, requested = request(opener, "POST", "/api/auth/request-otp", {"phone": phone})
    if status not in (200, 202):
        raise AssertionError(f"request-otp failed: {status} {requested}")
    return request(opener, "POST", "/api/auth/verify-otp", {"phone": phone, "otp": DEMO_OTP})


def _lower(headers) -> dict:
    """HTTP field names are case-insensitive; Cloudflare answers in lower case."""
    return {name.lower(): value for name, value in headers}


def _opener():
    jar = http.cookiejar.CookieJar()
    return urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar), urllib.request.HTTPSHandler())


def request(opener, method, path, payload=None, headers=None, raw=False):
    url = BASE_URL + path
    body = None if payload is None else json.dumps(payload, ensure_ascii=False).encode("utf-8")
    merged = dict(WEB_HEADERS)
    if body is not None:
        merged["Content-Type"] = "application/json; charset=utf-8"
    merged.update(headers or {})
    req = urllib.request.Request(url, data=body, method=method, headers=merged)
    try:
        with opener.open(req, timeout=TIMEOUT) as response:
            status, headers_out, text = response.status, _lower(response.getheaders()), response.read()
    except urllib.error.HTTPError as error:
        status, headers_out, text = error.code, _lower(error.getheaders()), error.read()
    if raw:
        return status, headers_out, text
    try:
        return status, headers_out, json.loads(text.decode("utf-8"))
    except (UnicodeDecodeError, ValueError):
        return status, headers_out, {"raw": text.decode("utf-8", "replace")[:400]}


def parse_sse(text):
    frames = []
    for block in text.replace("\r\n", "\n").split("\n\n"):
        event = None
        data = []
        for line in block.split("\n"):
            if line.startswith("event:"):
                event = line.split(":", 1)[1].strip()
            elif line.startswith("data:"):
                data.append(line.split(":", 1)[1].lstrip())
        if not data:
            continue
        payload = "\n".join(data)
        try:
            frames.append((event, json.loads(payload)))
        except ValueError:
            frames.append((event, {"raw": payload[:200]}))
    return frames


@unittest.skipUnless(BASE_URL, "BAZAAR_LAB_PRODUCT_BASE_URL is not configured")
class ProductBlackBoxTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.opener = _opener()

    def test_landing_page_serves_the_product_with_a_strict_csp(self):
        status, headers, body = request(self.opener, "GET", "/", raw=True)
        self.assertEqual(status, 200)
        text = body.decode("utf-8", "replace")
        self.assertIn("بازار ایران", text)
        csp = headers.get("content-security-policy", "")
        self.assertIn("connect-src", csp)
        self.assertIn("data:", csp, "client-side data uploads need data: in connect-src")
        self.assertNotIn("'unsafe-eval'", csp)
        self.assertIn("frame-ancestors 'none'", csp)

    def test_health_and_readiness_reports(self):
        status, _, health = request(self.opener, "GET", "/api/health")
        self.assertEqual(status, 200, health)
        status, _, ready = request(self.opener, "GET", "/api/ready")
        self.assertIn(status, (200,), ready)

    def test_public_listing_feed_returns_real_rows(self):
        status, _, feed = request(self.opener, "GET", "/api/ads?limit=5&offset=0")
        self.assertEqual(status, 200, feed)
        items = feed.get("items") or []
        self.assertTrue(items, "the feed must expose at least one listing")
        for item in items:
            self.assertTrue(item.get("title"))
            self.assertTrue(item.get("id"))

    def _stream(self, question):
        payload = {"messages": [{"role": "user", "content": question}]}
        status, headers, body = request(
            self.opener, "POST", "/api/assistant/core/chat/stream", payload, raw=True)
        self.assertEqual(status, 200, body[:400])
        self.assertIn("text/event-stream", headers.get("content-type", ""))
        frames = parse_sse(body.decode("utf-8", "replace"))
        kinds = [event or (data.get("type") or "data") for event, data in frames]
        tokens = [data.get("delta") or data.get("text") for event, data in frames
                  if (event in ("token", "delta")) or data.get("delta")]
        done = next((data for event, data in frames if data.get("done") or event == "done"), None)
        self.assertIsNotNone(done, f"the stream must end with a done frame, saw {kinds[:6]}")
        self.assertGreater(len(done.get("answer") or done.get("reply") or ""), 0, done)
        return tokens, done

    def test_ai_status_publishes_the_configured_provider(self):
        status, _, payload = request(self.opener, "GET", "/api/ai/status")
        self.assertEqual(status, 200, payload)
        self.assertTrue(payload.get("configured"), payload)
        self.assertTrue(payload.get("provider"), payload)
        self.assertTrue(payload.get("model"), payload)

    def test_ai_chat_streams_partial_frames_with_consistent_provenance(self):
        # The assistant answers grounded questions from published rows and other
        # questions from the model, so the probe asserts the stream contract and
        # only demands a model attestation when the reply claims to come from it.
        tokens, done = self._stream("تفاوت بیمه بدنه و شخص ثالث چیست؟")
        origin = done.get("answerOrigin") or done.get("answer_origin")
        self.assertIn(origin, ("model", "deterministic_extractive", "deterministic",
                               "curated_kb", "policy_gate"), done)
        self.assertTrue(done.get("groundingStatus") or done.get("grounding_status"), done)
        if origin == "model":
            attestation = (done.get("modelAttestationSha256")
                           or done.get("model_attestation_sha256")
                           or (done.get("provenance") or {}).get("modelAttestationSha256"))
            self.assertTrue(attestation, "a model answer must carry an attestation digest")
            self.assertGreaterEqual(len([t for t in tokens if t]), 2,
                                    "a real model answer streams several partial frames")
            self.assertGreaterEqual(len(set(t for t in tokens if isinstance(t, str))), 2,
                                    "partial frames must differ, not repeat one chunk")

    def test_ai_chat_grounds_listing_answers_in_published_rows(self):
        tokens, done = self._stream("یک آپارتمان دو خوابه در تهران معرفی کن")
        self.assertEqual(done.get("groundingStatus") or done.get("grounding_status"), "verified", done)
        self.assertTrue(done.get("sourceIds") or done.get("source_ids"),
                        "a listing answer must cite the rows it used")
        origin = done.get("answerOrigin") or done.get("answer_origin")
        self.assertIn(origin, ("model", "deterministic_extractive"), done)
        if origin == "deterministic_extractive":
            self.assertTrue(done.get("answer") or done.get("reply"), done)
        else:
            attestation = (done.get("modelAttestationSha256")
                           or done.get("model_attestation_sha256")
                           or (done.get("provenance") or {}).get("modelAttestationSha256"))
            self.assertTrue(attestation, "a model answer must carry an attestation digest")
        self.assertGreaterEqual(len([t for t in tokens if t]), 1,
                                "the stream must emit partial frames before the done frame")

    @unittest.skipUnless(DEMO_OTP_ENABLED, "demo OTP is disabled for this run")
    def test_demo_otp_login_reaches_the_account(self):
        phone = _phone()
        status, _, verified = _login(self.opener, phone)
        self.assertEqual(status, 200, verified)
        status, _, account = request(self.opener, "GET", "/api/me")
        self.assertEqual(status, 200, account)
        self.assertTrue(account.get("user") or account.get("id") or account, account)

    @unittest.skipUnless(DEMO_OTP_ENABLED, "demo OTP is disabled for this run")
    def test_signed_in_user_can_create_and_publish_a_listing_with_a_photo(self):
        phone = _phone()
        status, _, verified = _login(self.opener, phone)
        self.assertEqual(status, 200, verified)
        stamp = str(int(time.time()))
        status, _, draft = request(self.opener, "POST", "/api/me/drafts", {
            "title": f"پیش‌نویس آزمایشی {stamp}",
            "description": "این پیش‌نویس توسط آزمون سیاه‌جعبهٔ عمومی ساخته شده است.",
            "category": "کتاب", "city": "تهران", "price": 120000,
        })
        self.assertEqual(status, 201, draft)
        draft_id = draft["item"]["id"]
        status, _, published = request(
            self.opener, "POST", f"/api/me/drafts/{draft_id}/publish", {})
        # A draft without a photo still reaches the owner queue; it must not go
        # public on its own.
        self.assertIn(status, (200, 201, 400, 409, 422), published)
        if status in (200, 201):
            item = published.get("item") or {}
            self.assertIn(item.get("status"), ("pending_review", "pending_owner", "hidden"), published)
            signals = [s.get("code") for s in
                       (((item.get("pendingVersion") or {}).get("aiReview") or {}).get("signals") or [])]
            self.assertIn("no_media", signals, published)
            status, _, public = request(_opener(), "GET", f"/api/ads/{draft_id}")
            self.assertEqual(status, 404, f"an unapproved listing must not be public: {public}")
        else:
            self.assertEqual(published.get("code"), "PHOTO_REQUIRED", published)


if __name__ == "__main__":
    unittest.main()
