"""Unit and integration-contract tests for the synthetic public lab."""
import json
import unittest

from integration.conversation_engine import (
    InvalidAPIResponse,
    detect_intent,
    extract_context,
    fake_api_response,
    normalize_persian,
    process_request,
    stream_text,
    validate_api_response,
)


class PersianMessageTests(unittest.TestCase):
    def test_persian_digits_and_arabic_letters_are_normalized(self):
        self.assertEqual(normalize_persian("كيا ۵۰ و ١٢"), "کیا 50 و 12")

    def test_intent_detection_for_buy_rent_and_general(self):
        self.assertEqual(detect_intent(["یه خونه برای خرید می‌خوام"]), "buy_search")
        self.assertEqual(detect_intent(["یه آپارتمان برای اجاره می‌خوام"]), "rent_search")
        self.assertEqual(detect_intent(["سلام"]), "general")

    def test_context_is_preserved_across_multiple_turns(self):
        context = extract_context([
            "یه خونه تو تهران برای خرید می‌خوام",
            "بودجه‌ام تا ۵ میلیارد باشه",
            "۲ خوابه باشه",
        ])
        self.assertEqual(context["intent"], "buy_search")
        self.assertEqual(context["city"], "تهران")
        self.assertEqual(context["max_price_irr"], 5_000_000_000)
        self.assertEqual(context["bedrooms"], 2)
        self.assertEqual(context["history_turns"], 3)


class SyntheticAPITests(unittest.TestCase):
    def test_fake_api_applies_city_price_room_and_purpose_filters(self):
        response = fake_api_response({
            "city": "تهران",
            "max_price_irr": 5_000_000_000,
            "bedrooms": 2,
            "purpose": "buy",
        })
        result = validate_api_response(response)
        self.assertEqual([item["id"] for item in result["items"]], ["SYN-APT-001"])
        self.assertTrue(all(item["synthetic"] for item in result["items"]))

    def test_api_contract_accepts_valid_json_string(self):
        parsed = validate_api_response(json.dumps({"status": 200, "items": []}))
        self.assertEqual(parsed["items"], [])

    def test_api_contract_rejects_bad_json_and_invalid_shapes(self):
        with self.assertRaises(InvalidAPIResponse):
            validate_api_response("{not-json")
        with self.assertRaises(InvalidAPIResponse):
            validate_api_response({"status": 503, "items": []})
        with self.assertRaises(InvalidAPIResponse):
            validate_api_response({"status": 200, "items": "not-a-list"})

    def test_stream_chunks_reassemble_without_loss(self):
        message = "پاسخ تدریجی آزمایشی"
        chunks = stream_text(message, chunk_size=3)
        self.assertEqual("".join(chunks), message)
        self.assertTrue(all(chunks))

    def test_process_request_returns_safe_error_for_invalid_api_payload(self):
        result = process_request(["یه خونه می‌خوام"], {"status": 503, "items": []})
        self.assertEqual(result["items"], [])
        self.assertEqual(result["error"]["code"], "INVALID_API_RESPONSE")
        self.assertEqual(result["source"], "synthetic-fixture")


if __name__ == "__main__":
    unittest.main()
