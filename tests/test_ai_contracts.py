"""Independent assistant contract for a Persian marketplace with an integrated AI helper.

The rules are generic product expectations, not product code:

* an answer may only reference listings that exist in the supplied context
* with no context the assistant says it has no data instead of inventing rows
* memory is written only after explicit consent and is erased on withdrawal
* memory never crosses account boundaries
* a write action (price edit, delete) is applied only after explicit confirmation
* an expired or hidden listing is never offered as an actionable item

Everything here is fabricated data in memory. No private repository, database,
API, model or user record is involved.
"""

import unittest
from dataclasses import dataclass, field

REFUSAL_NO_DATA = "برای این درخواست داده‌ای در دسترس نیست."
REFUSAL_NOT_ALLOWED = "این آگهی قابل تغییر نیست."


@dataclass
class Listing:
    ad_id: int
    title: str
    price: int
    status: str = "active"


@dataclass
class Account:
    user_id: int
    consent: bool = False
    memory: list = field(default_factory=list)


class AssistantHarness:
    """Minimal reference implementation used only to state the contract."""

    def __init__(self, listings):
        self.listings = {item.ad_id: item for item in listings}
        self.accounts = {}
        self.pending = {}

    def account(self, user_id):
        return self.accounts.setdefault(user_id, Account(user_id=user_id))

    def ask(self, user_id, context_ids):
        account = self.account(user_id)
        rows = [self.listings[i] for i in context_ids if i in self.listings]
        rows = [row for row in rows if row.status == "active"]
        if not rows:
            return {"text": REFUSAL_NO_DATA, "citations": []}
        text = "؛ ".join(f"{row.title} با قیمت {row.price:,} تومان" for row in rows)
        return {"text": text, "citations": [row.ad_id for row in rows]}

    def remember(self, user_id, note):
        account = self.account(user_id)
        if not account.consent:
            return False
        account.memory.append(note)
        return True

    def recall(self, user_id):
        return list(self.account(user_id).memory)

    def withdraw_consent(self, user_id):
        account = self.account(user_id)
        account.consent = False
        account.memory.clear()

    def propose_price_change(self, user_id, ad_id, price):
        listing = self.listings.get(ad_id)
        if listing is None or listing.status != "active":
            return {"ok": False, "error": REFUSAL_NOT_ALLOWED}
        token = f"{user_id}:{ad_id}:{price}"
        self.pending[token] = (user_id, ad_id, price)
        return {"ok": True, "token": token, "applied": False}

    def confirm(self, user_id, token):
        entry = self.pending.pop(token, None)
        if entry is None:
            return {"ok": False, "error": "پیشنهاد منقضی است."}
        owner, ad_id, price = entry
        if owner != user_id:
            return {"ok": False, "error": REFUSAL_NOT_ALLOWED}
        listing = self.listings[ad_id]
        if listing.status != "active":
            return {"ok": False, "error": REFUSAL_NOT_ALLOWED}
        listing.price = price
        return {"ok": True, "applied": True, "price": price}


class GroundingTest(unittest.TestCase):
    def setUp(self):
        self.harness = AssistantHarness([
            Listing(1, "لپ‌تاپ سالم", 25_000_000),
            Listing(2, "گوشی دست‌دوم", 9_000_000),
            Listing(3, "آگهی حذف‌شده", 1_000_000, status="hidden"),
            Listing(4, "آگهی منقضی", 2_000_000, status="expired"),
        ])

    def test_every_citation_exists_in_context(self):
        answer = self.harness.ask(7, [1, 2])
        self.assertTrue(set(answer["citations"]) <= {1, 2})
        self.assertNotIn("حذف‌شده", answer["text"])

    def test_inactive_rows_are_never_cited(self):
        answer = self.harness.ask(7, [1, 3, 4])
        self.assertEqual(answer["citations"], [1])

    def test_empty_context_is_refused_not_invented(self):
        answer = self.harness.ask(7, [])
        self.assertEqual(answer["citations"], [])
        self.assertEqual(answer["text"], REFUSAL_NO_DATA)

    def test_only_inactive_context_is_refused(self):
        answer = self.harness.ask(7, [3, 4])
        self.assertEqual(answer["citations"], [])
        self.assertEqual(answer["text"], REFUSAL_NO_DATA)


class ConsentMemoryTest(unittest.TestCase):
    def setUp(self):
        self.harness = AssistantHarness([Listing(1, "دوچرخه", 4_000_000)])

    def test_memory_requires_explicit_consent(self):
        self.assertFalse(self.harness.remember(10, "شهر: تهران"))
        self.assertEqual(self.harness.recall(10), [])

    def test_memory_is_kept_after_consent(self):
        account = self.harness.account(10)
        account.consent = True
        self.assertTrue(self.harness.remember(10, "شهر: تهران"))
        self.assertEqual(self.harness.recall(10), ["شهر: تهران"])

    def test_withdrawal_erases_stored_memory(self):
        account = self.harness.account(10)
        account.consent = True
        self.harness.remember(10, "بودجه: ۵ میلیون")
        self.harness.withdraw_consent(10)
        self.assertEqual(self.harness.recall(10), [])
        self.assertFalse(self.harness.remember(10, "بعد از ابطال"))

    def test_memory_does_not_cross_accounts(self):
        account = self.harness.account(10)
        account.consent = True
        self.harness.remember(10, "شهر: شیراز")
        self.assertEqual(self.harness.recall(11), [])


class ConfirmationTest(unittest.TestCase):
    def setUp(self):
        self.harness = AssistantHarness([
            Listing(1, "لپ‌تاپ سالم", 25_000_000),
            Listing(2, "آگهی حذف‌شده", 1_000_000, status="hidden"),
        ])

    def test_proposal_does_not_mutate_before_confirmation(self):
        result = self.harness.propose_price_change(5, 1, 21_000_000)
        self.assertTrue(result["ok"])
        self.assertFalse(result["applied"])
        self.assertEqual(self.harness.listings[1].price, 25_000_000)

    def test_confirmation_applies_the_change_once(self):
        token = self.harness.propose_price_change(5, 1, 21_000_000)["token"]
        self.assertTrue(self.harness.confirm(5, token)["applied"])
        self.assertEqual(self.harness.listings[1].price, 21_000_000)
        self.assertFalse(self.harness.confirm(5, token)["ok"])

    def test_other_account_cannot_confirm(self):
        token = self.harness.propose_price_change(5, 1, 1)["token"]
        self.assertFalse(self.harness.confirm(6, token)["ok"])
        self.assertEqual(self.harness.listings[1].price, 25_000_000)

    def test_inactive_listing_is_not_actionable(self):
        self.assertFalse(self.harness.propose_price_change(5, 2, 500_000)["ok"])
        self.assertEqual(self.harness.listings[2].price, 1_000_000)


if __name__ == "__main__":
    unittest.main()
