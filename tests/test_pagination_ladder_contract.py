"""Independent cursor-pagination and boost-ordering contract for a Persian marketplace feed.

The rules are generic web/API behaviour, not product code:

* a paginated listing endpoint never repeats an id across pages
* ordering stays stable between pages (no reshuffling of already served rows)
* deleted and expired listings never appear in a public payload
* an active boost (paid placement) is served before non-boosted rows
* a stale boost (older than the 30 day window) does not jump the queue
* the page size is honoured and the cursor of the last page is null

Everything here is fabricated data in memory. No private repository, database,
API or user record is involved.
"""

import unittest
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone

BOOST_WINDOW = timedelta(days=30)
NOW = datetime(2026, 12, 25, 12, 0, tzinfo=timezone.utc)


@dataclass
class Ad:
    ad_id: int
    published_at: datetime
    boost_until: datetime | None = None
    expired: bool = False
    deleted: bool = False
    approved: bool = True
    tags: list = field(default_factory=list)


def _is_public(ad, now):
    if ad.deleted or ad.expired or not ad.approved:
        return False
    return True


def _active_boost(ad, now):
    return ad.boost_until is not None and ad.boost_until > now and ad.boost_until - now <= BOOST_WINDOW


def _stale_boost(ad, now):
    return ad.boost_until is not None and ad.boost_until > now and ad.boost_until - now > BOOST_WINDOW


def public_order(ads, now=NOW):
    """Boosted rows first (newest boost first), then the rest by recency."""
    visible = [ad for ad in ads if _is_public(ad, now)]
    boosted = sorted(
        [ad for ad in visible if _active_boost(ad, now)],
        key=lambda ad: (ad.boost_until, ad.published_at),
        reverse=True,
    )
    rest = [ad for ad in visible if not _active_boost(ad, now)]
    rest.sort(key=lambda ad: (ad.published_at, ad.ad_id), reverse=True)
    return [ad.ad_id for ad in boosted + rest]


def paginate(ordered_ids, limit, cursor):
    """Cursor is the last id of the previous page; unknown cursors are rejected."""
    if limit <= 0:
        raise ValueError("limit must be positive")
    if cursor is None:
        start = 0
    else:
        try:
            start = ordered_ids.index(cursor) + 1
        except ValueError as error:
            raise ValueError("unknown cursor") from error
    page = ordered_ids[start:start + limit]
    next_cursor = page[-1] if len(page) == limit and start + limit < len(ordered_ids) else None
    return page, next_cursor


def walk(ads, limit, now=NOW):
    ordered = public_order(ads, now)
    served, cursor, pages = [], None, 0
    while True:
        page, cursor = paginate(ordered, limit, cursor)
        served.extend(page)
        pages += 1
        if cursor is None:
            break
        if pages > len(ordered) + 2:
            raise AssertionError("pagination did not terminate")
    return served, pages


def synth_ads(count=240, now=NOW):
    ads = []
    for index in range(count):
        ad = Ad(ad_id=1000 + index, published_at=now - timedelta(hours=index))
        if index in (5, 77, 150):
            ad.boost_until = now + timedelta(days=3)          # active boost
        if index == 90:
            ad.boost_until = now + timedelta(days=45)         # stale window boost
        if index in (30, 31, 32):
            ad.expired = True
        if index in (60, 61):
            ad.deleted = True
        if index == 200:
            ad.approved = False
        if index % 7 == 0:
            ad.tags = ["photos"]
        ads.append(ad)
    return ads


class PaginationContractTest(unittest.TestCase):
    def setUp(self):
        self.ads = synth_ads()
        self.now = NOW

    def test_never_repeats_an_id_across_pages(self):
        served, pages = walk(self.ads, limit=20)
        self.assertGreater(pages, 5)
        self.assertEqual(len(served), len(set(served)), "duplicate id across pages")

    def test_order_is_stable_between_pages(self):
        full = public_order(self.ads, self.now)
        served, _ = walk(self.ads, limit=17)
        self.assertEqual(served, full)

    def test_deleted_and_expired_rows_are_hidden(self):
        served = set(walk(self.ads, limit=20)[0])
        for ad in self.ads:
            if ad.deleted or ad.expired or not ad.approved:
                self.assertNotIn(ad.ad_id, served, f"hidden ad {ad.ad_id} leaked")

    def test_active_boost_leads_the_feed(self):
        served, _ = walk(self.ads, limit=20)
        boosted = {ad.ad_id for ad in self.ads if _active_boost(ad, self.now)}
        self.assertEqual(set(served[: len(boosted)]), boosted)

    def test_stale_boost_does_not_jump_the_queue(self):
        served, _ = walk(self.ads, limit=20)
        stale = next(ad for ad in self.ads if _stale_boost(ad, self.now))
        position = served.index(stale.ad_id)
        newest_unboosted = max(
            ad.published_at for ad in self.ads if _is_public(ad, self.now) and not _active_boost(ad, self.now)
        )
        self.assertGreater(position, len([ad for ad in self.ads if _active_boost(ad, self.now)]))
        self.assertLess(stale.published_at, newest_unboosted)

    def test_page_size_and_cursor_edges(self):
        ordered = public_order(self.ads, self.now)
        page, cursor = paginate(ordered, limit=25, cursor=None)
        self.assertEqual(len(page), 25)
        self.assertEqual(cursor, page[-1])
        last_page, last_cursor = paginate(ordered, limit=25, cursor=ordered[-2 - 1])
        self.assertIsNone(last_cursor)
        self.assertEqual(last_page[-1], ordered[-1])

    def test_unknown_cursor_is_rejected(self):
        with self.assertRaises(ValueError):
            paginate(public_order(self.ads, self.now), limit=10, cursor=999_999)

    def test_zero_or_negative_limit_is_rejected(self):
        for bad in (0, -5):
            with self.assertRaises(ValueError):
                paginate(public_order(self.ads, self.now), limit=bad, cursor=None)

    def test_boosted_row_does_not_hide_hidden_status(self):
        boosted_expired = Ad(
            ad_id=4242,
            published_at=self.now - timedelta(hours=1),
            boost_until=self.now + timedelta(days=5),
            expired=True,
        )
        ordered = public_order([boosted_expired] + self.ads[:5], self.now)
        self.assertNotIn(4242, ordered, "an expired boosted ad must stay hidden")


if __name__ == "__main__":
    unittest.main()
