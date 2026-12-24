"""Dependency-free, synthetic Persian conversation/search engine for CI examples.

This is generic sample code created for the public lab. It is not derived from
or connected to the private Bazaar Iran application.
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path
from typing import Any

FIXTURE_PATH = Path(__file__).resolve().parents[1] / "fixtures" / "synthetic-listings.json"
_DIGIT_MAP = str.maketrans("۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩", "01234567890123456789")


class InvalidAPIResponse(ValueError):
    """Raised when a synthetic API response violates the public lab contract."""


def normalize_persian(text: str) -> str:
    if not isinstance(text, str):
        raise TypeError("message must be a string")
    return (
        text.translate(_DIGIT_MAP)
        .replace("ي", "ی")
        .replace("ك", "ک")
        .replace("\u200c", " ")
        .strip()
    )


def detect_intent(messages: list[str]) -> str:
    combined = normalize_persian(" ".join(messages))
    if re.search(r"اجاره|رهن|کرایه", combined):
        return "rent_search"
    if re.search(r"خرید|بخر|برای فروش", combined):
        return "buy_search"
    if re.search(r"خونه|خانه|آپارتمان", combined):
        return "property_search"
    if re.search(r"پیدا کن|جست.?وجو|بگرد", combined):
        return "search"
    return "general"


def extract_context(messages: list[str]) -> dict[str, Any]:
    cities = ("تهران", "اصفهان", "شیراز", "تبریز", "مشهد")
    context: dict[str, Any] = {"intent": detect_intent(messages), "history_turns": len(messages)}
    for raw in messages:
        message = normalize_persian(raw)
        for city in cities:
            if city in message:
                context["city"] = city

        money = re.search(r"(\d+(?:[.,]\d+)?)\s*(میلیارد|میلیون)", message)
        if money:
            amount = float(money.group(1).replace(",", "."))
            scale = 1_000_000_000 if money.group(2) == "میلیارد" else 1_000_000
            context["max_price_irr"] = int(amount * scale)

        rooms = re.search(r"(\d+)\s*خواب", message)
        if rooms:
            context["bedrooms"] = int(rooms.group(1))

    if context["intent"] == "buy_search":
        context["purpose"] = "buy"
    elif context["intent"] == "rent_search":
        context["purpose"] = "rent"
    return context


def load_synthetic_listings() -> list[dict[str, Any]]:
    data = json.loads(FIXTURE_PATH.read_text(encoding="utf-8"))
    listings = data.get("listings")
    if not isinstance(listings, list) or not all(item.get("synthetic") is True for item in listings):
        raise ValueError("fixture must contain explicitly synthetic listings")
    return listings


def fake_api_response(filters: dict[str, Any]) -> dict[str, Any]:
    items = load_synthetic_listings()
    if "city" in filters:
        items = [item for item in items if item["city"] == filters["city"]]
    if "max_price_irr" in filters:
        items = [item for item in items if item["price_irr"] <= filters["max_price_irr"]]
    if "bedrooms" in filters:
        items = [item for item in items if item["bedrooms"] == filters["bedrooms"]]
    if "purpose" in filters:
        items = [item for item in items if item["purpose"] == filters["purpose"]]
    return {"status": 200, "source": "synthetic-fixture", "items": items}


def validate_api_response(payload: dict[str, Any] | str) -> dict[str, Any]:
    if isinstance(payload, str):
        try:
            payload = json.loads(payload)
        except json.JSONDecodeError as exc:
            raise InvalidAPIResponse("response is not valid JSON") from exc
    if not isinstance(payload, dict):
        raise InvalidAPIResponse("response must be a JSON object")
    if payload.get("status") != 200:
        raise InvalidAPIResponse("response status must be 200")
    if not isinstance(payload.get("items"), list):
        raise InvalidAPIResponse("response items must be a list")
    return payload


def stream_text(text: str, chunk_size: int = 5) -> list[str]:
    if not isinstance(text, str) or chunk_size <= 0:
        raise ValueError("text must be a string and chunk_size must be positive")
    return [text[index:index + chunk_size] for index in range(0, len(text), chunk_size)]


def process_request(
    messages: list[str],
    mock_api_payload: dict[str, Any] | str | None = None,
) -> dict[str, Any]:
    if not isinstance(messages, list) or not messages or not all(isinstance(item, str) for item in messages):
        raise ValueError("messages must be a non-empty list of strings")
    context = extract_context(messages)
    filters = {key: value for key, value in context.items() if key in {"city", "max_price_irr", "bedrooms", "purpose"}}
    payload = mock_api_payload if mock_api_payload is not None else fake_api_response(filters)
    try:
        api_result = validate_api_response(payload)
        items = api_result["items"]
        error = None
    except InvalidAPIResponse as exc:
        items = []
        error = {"code": "INVALID_API_RESPONSE", "message": str(exc)}
    streamed = stream_text("نتایج آزمایشی آماده است", chunk_size=4)
    return {
        "intent": context["intent"],
        "context": context,
        "filters": filters,
        "items": items,
        "stream_chunks": streamed,
        "error": error,
        "source": "synthetic-fixture",
    }


def main() -> int:
    try:
        request = json.load(sys.stdin)
        result = process_request(
            request.get("messages", []),
            request.get("mock_api_payload"),
        )
        print(json.dumps(result, ensure_ascii=False))
        return 0
    except (ValueError, TypeError) as exc:
        print(json.dumps({"error": {"code": "INVALID_REQUEST", "message": str(exc)}}))
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
