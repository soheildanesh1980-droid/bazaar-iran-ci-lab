// Independent long-scroll, dedupe, boost-order and state contract for a marketplace feed.
//
// Rule under test (generic web behaviour, no product code): a feed that serves
// boosted (paid placement) rows first must, across a long paginated scroll,
//   * never repeat a listing,
//   * never show a deleted, expired or unapproved listing,
//   * never inject an advertising banner between rows,
//   * show loading / empty / error / retry states through aria-live,
//   * keep the last row above a five-item bottom bar,
//   * restore the scroll position after a detail view is closed.
//
// The harness is synthetic: an in-process HTTP server serves fabricated rows and
// nothing here touches the private product, its API, its database or its users.

const http = require('node:http');
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');

const CHROMIUM_PATH = process.env.LAB_CHROMIUM_PATH || undefined;

function loadPlaywright() {
  try {
    return require('playwright');
  } catch (primary) {
    try {
      return require('playwright-core');
    } catch {
      throw primary;
    }
  }
}

const { chromium } = loadPlaywright();

const PAGE_SIZE = 20;
const TOTAL = 240;
const HIDDEN = new Set([30, 31, 32, 60, 61, 200]); // expired, deleted, unapproved
const BOOSTED = [5, 77, 150];
const STALE_BOOST = 90;
const NOW = Date.UTC(2026, 11, 25, 12, 0, 0);

const ADS = Array.from({ length: TOTAL }, (_, index) => ({
  id: 1000 + index,
  index,
  title: `آگهی آزمایشی شمارهٔ ${index + 1}`,
  price: 1_000_000 + index * 1000,
  city: index % 2 ? 'تهران' : 'کرج',
  district: index % 3 ? 'مرکز' : 'شمال',
  status: index % 4 ? 'نو' : 'در حد نو',
  publishedAt: NOW - index * 3_600_000,
  boostUntil: BOOSTED.includes(index)
    ? NOW + 3 * 86_400_000
    : index === STALE_BOOST
      ? NOW + 45 * 86_400_000
      : null,
  expired: [30, 31, 32].includes(index),
  deleted: [60, 61].includes(index),
  approved: index !== 200,
}));

const visibleAds = () => ADS.filter((ad) => ad.approved && !ad.expired && !ad.deleted);

function orderedIds() {
  const visible = visibleAds();
  const activeBoost = (ad) => ad.boostUntil && ad.boostUntil > NOW && ad.boostUntil - NOW <= 30 * 86_400_000;
  const boosted = visible
    .filter(activeBoost)
    .sort((a, b) => b.boostUntil - a.boostUntil || b.publishedAt - a.publishedAt);
  const rest = visible.filter((ad) => !activeBoost(ad)).sort((a, b) => b.publishedAt - a.publishedAt || b.id - a.id);
  return [...boosted, ...rest].map((ad) => ad.id);
}

const ORDERED = orderedIds();

let server;
let baseUrl;
let failNext = 0;

const PAGE = `<!doctype html><html dir="rtl" lang="fa"><meta charset="utf-8"><title>ladder-lab</title>
<style>
  body{margin:0;font-family:sans-serif;padding-bottom:80px;color:#111;background:#fff}
  #feed{display:flex;flex-direction:column}
  .ad-row{display:flex;flex-direction:row;direction:rtl;gap:12px;padding:10px 8px;border-bottom:1px solid #ddd;cursor:pointer}
  .ad-row .thumb{order:2;flex:0 0 96px;height:96px;border-radius:8px;background:#eef}
  .ad-row .body{order:1;flex:1 1 auto;min-width:0;text-align:right}
  .ad-row .title{overflow-wrap:anywhere;font-weight:700}
  .ad-row .meta{color:#555;font-size:12px}
  #status{min-height:20px;text-align:center;font-size:12px;padding:6px}
  #status.error{color:#b3261e}
  #retry{margin:0 auto 8px;display:block}
  #retry[hidden]{display:none}
  .bottom-nav{position:fixed;inset-inline:0;bottom:0;height:56px;display:flex;background:#fff;border-top:1px solid #ccc}
  .bottom-nav button{flex:1;display:grid;place-items:center;border:0;background:none;font-size:10px}
  #detail{position:fixed;inset:0;background:#fff;padding:16px;display:none}
  #detail[open]{display:block}
</style>
<body>
<main id="feed" aria-label="آگهی‌ها"></main>
<div id="status" role="status" aria-live="polite"></div>
<button id="retry" hidden>تلاش دوباره</button>
<section id="detail" role="dialog" aria-modal="true" aria-label="جزئیات آگهی">
  <h2 id="detailTitle"></h2><button id="detailClose">بستن</button>
</section>
<nav class="bottom-nav" aria-label="ناوبری اصلی">
  <button type="button">آگهی‌ها</button>
  <button type="button">نشان‌ها</button>
  <button type="button">ثبت آگهی</button>
  <button type="button">چت و تماس</button>
  <button type="button">بازار من</button>
</nav>
<script>
  const feed = document.getElementById('feed');
  const status = document.getElementById('status');
  const retry = document.getElementById('retry');
  const detail = document.getElementById('detail');
  const state = window.__feed = { ids: [], pages: 0, times: [], done: false, error: null, inFlight: false, cursor: null, restoredScroll: null };
  const seen = new Set();

  function setStatus(text, isError) {
    status.textContent = text;
    status.className = isError ? 'error' : '';
  }

  async function loadPage() {
    if (state.inFlight || state.done) return;
    state.inFlight = true;
    retry.hidden = true;
    setStatus('در حال دریافت…', false);
    const started = performance.now();
    try {
      const url = new URL('/api/ads', location.origin);
      url.searchParams.set('limit', String(${PAGE_SIZE}));
      if (state.cursor !== null) url.searchParams.set('cursor', String(state.cursor));
      const response = await fetch(url);
      if (!response.ok) throw new Error('http ' + response.status);
      const body = await response.json();
      const rows = body.items;
      const fragment = document.createDocumentFragment();
      for (const ad of rows) {
        if (seen.has(ad.id)) continue;
        seen.add(ad.id);
        state.ids.push(ad.id);
        const row = document.createElement('article');
        row.className = 'ad-row';
        row.dataset.id = String(ad.id);
        row.tabIndex = 0;
        row.innerHTML = '<div class="thumb" aria-hidden="true"></div><div class="body">' +
          '<div class="title"></div><div class="price"></div><div class="meta"></div></div>';
        row.querySelector('.title').textContent = ad.title;
        row.querySelector('.price').textContent = ad.price.toLocaleString('fa-IR') + ' تومان';
        row.querySelector('.meta').textContent = [ad.status, ad.city, ad.district].join(' · ');
        fragment.appendChild(row);
      }
      feed.appendChild(fragment);
      state.cursor = body.nextCursor;
      state.pages += 1;
      state.done = state.cursor === null;
      state.times.push(performance.now() - started);
      state.error = null;
      setStatus(state.done ? (state.ids.length ? '' : 'آگهی‌ای برای نمایش نیست') : '', false);
      if (state.done) {
        window.__feedComplete = performance.now();
      }
    } catch (error) {
      state.error = String(error.message || error);
      setStatus('دریافت آگهی‌ها ناموفق بود. دوباره تلاش کنید.', true);
      retry.hidden = false;
    } finally {
      state.inFlight = false;
      // An already visible sentinel produces no second IntersectionObserver
      // callback, so keep pulling while the viewport still has room.
      if (!state.done && !state.error) {
        const box = sentinel.getBoundingClientRect();
        if (box.top < window.innerHeight + 400) setTimeout(loadPage, 0);
      }
    }
  }
  window.__feed.loadPage = loadPage;

  retry.addEventListener('click', () => { state.error = null; loadPage(); });

  const sentinel = document.createElement('div');
  sentinel.id = 'sentinel';
  feed.after(sentinel);
  const observer = new IntersectionObserver((entries) => {
    if (entries.some((entry) => entry.isIntersecting)) loadPage();
  }, { rootMargin: '200px' });
  observer.observe(sentinel);

  feed.addEventListener('click', (event) => {
    const row = event.target.closest('.ad-row');
    if (!row) return;
    state.savedScroll = window.scrollY;
    document.getElementById('detailTitle').textContent = row.querySelector('.title').textContent;
    detail.setAttribute('open', '');
  });
  document.getElementById('detailClose').addEventListener('click', () => {
    detail.removeAttribute('open');
    window.scrollTo(0, state.savedScroll || 0);
    state.restoredScroll = window.scrollY;
  });

  if (new URLSearchParams(location.search).get('autoload') !== '0') loadPage();
</script>
</body></html>`;

before(async () => {
  server = http.createServer((request, response) => {
    const url = new URL(request.url, 'http://127.0.0.1');
    if (url.pathname === '/') {
      response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      response.end(PAGE);
      return;
    }
    if (url.pathname === '/api/ads') {
      if (failNext > 0) {
        failNext -= 1;
        response.writeHead(500, { 'content-type': 'application/json' });
        response.end(JSON.stringify({ error: 'synthetic failure' }));
        return;
      }
      const limit = Number(url.searchParams.get('limit') || PAGE_SIZE);
      const cursor = url.searchParams.get('cursor');
      let start = 0;
      if (cursor !== null) {
        const index = ORDERED.indexOf(Number(cursor));
        if (index < 0) {
          response.writeHead(400, { 'content-type': 'application/json' });
          response.end(JSON.stringify({ error: 'unknown cursor' }));
          return;
        }
        start = index + 1;
      }
      const slice = ORDERED.slice(start, start + limit);
      const nextCursor = slice.length === limit && start + limit < ORDERED.length ? slice[slice.length - 1] : null;
      const items = slice.map((id) => {
        const ad = ADS.find((candidate) => candidate.id === id);
        if (!ad) throw new Error(`unknown id ${id}`);
        return { id: ad.id, title: ad.title, price: ad.price, city: ad.city, district: ad.district, status: ad.status };
      });
      response.writeHead(200, { 'content-type': 'application/json' });
      response.end(JSON.stringify({ items, nextCursor }));
      return;
    }
    if (url.pathname === '/api/fail-next') {
      failNext = Number(url.searchParams.get('times') || 1);
      response.writeHead(200, { 'content-type': 'application/json' });
      response.end(JSON.stringify({ failNext }));
      return;
    }
    response.writeHead(404);
    response.end('not found');
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
});

async function openLab(browser) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'fa-IR' });
  const page = await context.newPage();
  if (process.env.LAB_DEBUG) {
    page.on('pageerror', (error) => console.log('PAGEERROR', String(error).slice(0, 300)));
    page.on('console', (message) => message.type() === 'error' && console.log('CONSOLE', message.text().slice(0, 200)));
  }
  await page.goto(`${baseUrl}/`, { waitUntil: 'domcontentloaded' });
  return { context, page };
}

async function scrollToEnd(page, expected) {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    const done = await page.evaluate(() => window.__feed.done === true || window.__feed.error !== null);
    const count = await page.evaluate(() => window.__feed.ids.length);
    if (done && count >= expected) return;
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(60);
  }
  throw new Error('feed did not finish loading');
}

test('long scroll loads every visible row once, boosted first, no hidden rows', async () => {
  const browser = await chromium.launch({ executablePath: CHROMIUM_PATH });
  const { context, page } = await openLab(browser);
  try {
    await scrollToEnd(page, ORDERED.length);
    const domIds = await page.$$eval('#feed .ad-row', (rows) => rows.map((row) => Number(row.dataset.id)));
    assert.equal(domIds.length, ORDERED.length, 'row count must match the visible dataset');
    assert.equal(new Set(domIds).size, domIds.length, 'no listing may appear twice');
    assert.deepEqual(domIds, ORDERED, 'order must stay stable and boosted rows first');

    for (const hidden of HIDDEN) {
      assert.ok(!domIds.includes(1000 + hidden), `hidden listing ${1000 + hidden} leaked into the feed`);
    }

    const pageTimes = await page.evaluate(() => window.__feed.times);
    const totalLoad = pageTimes.reduce((sum, value) => sum + value, 0);
    const slowest = Math.max(...pageTimes);
    console.log(`long-scroll pages=${pageTimes.length} total=${totalLoad.toFixed(0)}ms slowest=${slowest.toFixed(0)}ms`);
    assert.ok(totalLoad < 20000, `loading ${ORDERED.length} rows took ${totalLoad.toFixed(0)}ms`);
    assert.ok(slowest < 2000, `one page took ${slowest.toFixed(0)}ms`);
  } finally {
    await context.close();
    await browser.close();
  }
});

test('feed never injects an advertising block between rows', async () => {
  const browser = await chromium.launch({ executablePath: CHROMIUM_PATH });
  const { context, page } = await openLab(browser);
  try {
    await scrollToEnd(page, ORDERED.length);
    const strays = await page.$$eval('#feed > *', (children) =>
      children
        .filter((child) => !child.classList.contains('ad-row'))
        .map((child) => child.outerHTML.slice(0, 80)),
    );
    assert.deepEqual(strays, [], 'the feed must contain listing rows only');
    const banners = await page.$$('#feed [data-banner], #feed ins, #feed .ad-slot, #feed .promo');
    assert.equal(banners.length, 0, 'no banner slot may live inside the feed');
  } finally {
    await context.close();
    await browser.close();
  }
});

test('error state and retry recover without duplicates', async () => {
  const browser = await chromium.launch({ executablePath: CHROMIUM_PATH });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'fa-IR' });
  const page = await context.newPage();
  await page.goto(`${baseUrl}/?autoload=0`, { waitUntil: 'domcontentloaded' });
  try {
    await page.evaluate(() => window.__feed.loadPage());
    await page.waitForFunction(() => window.__feed.pages >= 1, null, { timeout: 5000 });
    const before = await page.evaluate(() => window.__feed.ids.length);
    assert.ok(before > 0, 'the first page must load before the failure is injected');

    await page.request.get(`${baseUrl}/api/fail-next?times=1`);
    await page.evaluate(() => window.__feed.loadPage());
    await page.waitForSelector('#status.error', { timeout: 5000 });
    assert.equal(await page.isVisible('#retry'), true, 'retry must be offered after a failed page');
    const statusText = await page.textContent('#status');
    assert.match(statusText, /ناموفق/, 'error state must be explained to the user');

    await page.click('#retry');
    for (let attempt = 0; attempt < 80; attempt += 1) {
      const done = await page.evaluate(() => window.__feed.done === true);
      if (done) break;
      await page.evaluate(() => window.__feed.loadPage());
      await page.waitForTimeout(40);
    }
    const ids = await page.evaluate(() => window.__feed.ids);
    assert.equal(new Set(ids).size, ids.length, 'retry must not duplicate rows');
    assert.ok(ids.length > before, 'retry must resume loading');
  } finally {
    await context.close();
    await browser.close();
  }
});

test('five-item bar stays clear of the last row and scroll position survives a detail view', async () => {
  const browser = await chromium.launch({ executablePath: CHROMIUM_PATH });
  const { context, page } = await openLab(browser);
  try {
    const navLabels = await page.$$eval('.bottom-nav [role], .bottom-nav button', (items) =>
      items.map((item) => item.textContent.trim()).filter(Boolean),
    );
    assert.deepEqual(navLabels, ['آگهی‌ها', 'نشان‌ها', 'ثبت آگهی', 'چت و تماس', 'بازار من']);

    await scrollToEnd(page, ORDERED.length);
    const geometry = await page.evaluate(() => {
      window.scrollTo(0, document.body.scrollHeight);
      const nav = document.querySelector('.bottom-nav').getBoundingClientRect();
      const rows = document.querySelectorAll('#feed .ad-row');
      const last = rows[rows.length - 1].getBoundingClientRect();
      return { navTop: nav.top, lastBottom: last.bottom };
    });
    assert.ok(
      geometry.lastBottom <= geometry.navTop + 1,
      `last row bottom ${geometry.lastBottom} must sit above the bar top ${geometry.navTop}`,
    );

    const target = await page.$('#feed .ad-row');
    const targetId = await target.getAttribute('data-id');
    await page.evaluate(() => window.scrollTo(0, 400));
    const scrolled = await page.evaluate(() => window.scrollY);
    await page.evaluate((id) => document.querySelector(`.ad-row[data-id="${id}"]`).scrollIntoView(), targetId);
    await page.evaluate((id) => document.querySelector(`.ad-row[data-id="${id}"]`).click(), targetId);
    await page.waitForSelector('#detail[open]');
    await page.click('#detailClose');
    const restored = await page.evaluate(() => window.__feed.restoredScroll);
    const saved = await page.evaluate(() => window.__feed.savedScroll);
    assert.ok(Math.abs(restored - saved) <= 2, `scroll restoration drifted: ${saved} -> ${restored}`);
    assert.ok(Number.isFinite(scrolled));
  } finally {
    await context.close();
    await browser.close();
  }
});
