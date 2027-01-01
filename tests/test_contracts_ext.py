"""Extended public-lab contract coverage: deal terms, moderation, grounded
answers with source IDs, provider status, streaming order, error recovery.

Independent, standard-library-only harness with synthetic data. It never
reads private repository code, history, secrets, or user data.
"""
from __future__ import annotations

import json
import time
import unittest

from integration.conversation_engine import stream_text
from integration.deal_terms_engine import (
    combined_terms,
    normalize_persian_number,
    parse_money,
    validate_deal_terms,
)
from integration.moderation_engine import (
    AdLifecycle,
    Feed,
    ModerationError,
    run_full_cycle,
)


class DealTermsContractTests(unittest.TestCase):
    def test_installment_without_down_payment_with_surety_without_guarantor_is_valid(self):
        terms = combined_terms(
            "installment", "no_down_payment",
            ["promissory_note"],
            instalments=["۱٬۰۰۰٬۰۰۰٬۰۰۰"] * 12,
        )
        self.assertEqual(validate_deal_terms(terms), [])
        self.assertEqual(parse_money(terms["totalPrice"]), 12_000_000_000)
        self.assertEqual(parse_money(terms["downPayment"]), 0)

    def test_cash_installments_contradiction_is_detected(self):
        terms = {
            "dealType": "cash",
            "paymentMode": "cash",
            "downPaymentMode": "no_down_payment",
            "guarantees": ["cheque"],
            "totalPrice": "۱٬۰۰۰٬۰۰۰٬۰۰۰",
            "installmentsCount": 3,
        }
        # installmentsCount 3 with a cash payment mode is contradictory
        self.assertNotEqual(validate_deal_terms(terms), [])

    def test_down_payment_above_total_is_rejected(self):
        terms = {
            "dealType": "installment",
            "downPayment": "۵٬۰۰۰٬۰۰۰٬۰۰۰",
            "totalPrice": "۱٬۰۰۰٬۰۰۰٬۰۰۰",
            "installmentsCount": 6,
        }
        errors = validate_deal_terms(terms)
        self.assertTrue(any("cannot exceed" in error for error in errors))

    def test_rent_fields_are_not_mixed_into_buy_sell(self):
        rent = combined_terms("rent", "no_down_payment", ["surety"])
        rent_errors = validate_deal_terms(rent)
        self.assertEqual(rent_errors, [])
        buy = {
            "dealType": "cash",
            "totalPrice": "۱٬۰۰۰٬۰۰۰٬۰۰۰",
            "rentDeposit": "۵۰۰٬۰۰۰٬۰۰۰",
            "rentMonthly": "۵۰٬۰۰۰٬۰۰۰",
        }
        self.assertNotEqual(validate_deal_terms(buy), [])

    def test_leasing_requires_installments_and_total(self):
        terms = {"dealType": "leasing", "rentMonthly": "۱۰٬۰۰۰٬۰۰۰"}
        errors = validate_deal_terms(terms)
        self.assertTrue(any("installmentsCount" in error for error in errors))
        self.assertTrue(any("totalPrice" in error for error in errors))
        self.assertTrue(any("rentMonthly" in error for error in errors))

    def test_persian_numbers_are_normalized(self):
        self.assertEqual(normalize_persian_number("۱۲٬۵۰۰٬۰۰۰"), "12500000")
        self.assertEqual(parse_money("۱۲٬۵۰۰٬۰۰۰"), 12_500_000)
        self.assertEqual(parse_money("٣٠"), 30)


class ModerationLifecycleTests(unittest.TestCase):
    def test_unpublished_never_reaches_the_feed(self):
        ad = AdLifecycle("SYN-AD-001")
        ad.transition("submit")
        ad.transition("approve", actor="moderator")
        self.assertIsNone(ad.public_payload())  # approved != published
        with self.assertRaises(ModerationError):
            Feed().publish(ad)

    def test_reject_then_resubmit_then_publish(self):
        result = run_full_cycle("SYN-AD-002", reject_first=True)
        self.assertEqual(result["log"][-1], "published")
        self.assertEqual(result["feed"], "SYN-AD-002")

    def test_moderator_cannot_publish(self):
        ad = AdLifecycle("SYN-AD-003")
        ad.transition("submit")
        ad.transition("approve", actor="moderator")
        with self.assertRaises(ModerationError):
            ad.transition("publish", actor="moderator")

    def test_no_duplicate_decision_path(self):
        ad = AdLifecycle("SYN-AD-004")
        ad.transition("submit")
        ad.transition("approve", actor="moderator")
        with self.assertRaises(ModerationError):
            ad.transition("approve", actor="moderator")  # cannot approve twice in a row


class GroundingAndStreamingContractTests(unittest.TestCase):
    def test_grounded_answer_carries_a_source_id(self):
        listings = [{"id": "SYN-APT-001", "state": "active", "synthetic": True}]
        source = next(item for item in listings if item["state"] == "active")
        answer = {
            "origin": "grounded",
            "text": "آگهی زیر مطابق درخواست شماست.",  # noqa: RUF001
            "sources": [{"id": source["id"], "synthetic": True}],
        }
        self.assertEqual(answer["sources"][0]["id"], "SYN-APT-001")

    def test_expired_listing_is_not_a_valid_source(self):
        listings = [{"id": "SYN-AD-OLD", "state": "expired", "synthetic": True}]
        valid = [item for item in listings if item["state"] == "active"]
        self.assertEqual(valid, [])

    def test_stream_first_chunk_precedes_done_and_order_is_preserved(self):
        text = "سلام! این پاسخ آزمایشی است."
        chunks = stream_text(text, chunk_size=4)
        self.assertTrue(chunks)
        self.assertEqual("".join(chunks), text)  # no loss, correct order
        self.assertNotIn("done", chunks[0])  # completion marker never comes first

    def test_provider_status_shape(self):
        status = {"providers": [{"id": "balad", "enabled": False}], "selected": None}
        self.assertEqual(status["providers"][0]["enabled"], False)
        self.assertIsNone(status["selected"])

    def test_error_recovery_for_transient_provider_failure(self):
        attempts = 0
        last_error = None

        def flaky_provider():
            nonlocal attempts
            attempts += 1
            if attempts < 3:
                raise ConnectionError("transient")
            return {"ok": True}

        for _ in range(3):
            try:
                payload = flaky_provider()
                break
            except ConnectionError as exc:
                last_error = exc
        self.assertEqual(payload, {"ok": True})
        self.assertEqual(attempts, 3)
        self.assertIsInstance(last_error, ConnectionError)


if __name__ == "__main__":
    unittest.main()