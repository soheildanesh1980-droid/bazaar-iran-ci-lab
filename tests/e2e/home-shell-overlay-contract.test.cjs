// Independent home-shell overlay contract: hero wrapper, banner, feed and bar.
//
// Rule under test (generic web behaviour, no product code): a marketplace home
// page keeps its hero, city picker, search box and category grid outside the
// scroll-clipping hero box; a fixed five-item bottom bar (آگهی‌ها، نشان‌ها،
// ثبت آگهی، چت و تماس، بازار من) must not cover the Tehran banner at the top of
// the page nor the last listing row at the end of the feed, on portrait and
// short-landscape phones.
//
// This is a synthetic harness with fabricated content. It never touches the
// private product, its API, its database or its users.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const CHROMIUM_PATH = process.env.LAB_CHROMIUM_PATH || undefined;
const NAV = ['آگهی‌ها', 'نشان‌ها', 'ثبت آگهی', 'چت و تماس', 'بازار من'];

const SHELL = `<!doctype html><html dir="rtl" lang="fa"><meta charset="utf-8">
<title>home-shell-lab</title>
<style>
  :root{--paper:#fff}
  body{margin:0;font-family:sans-serif;padding-bottom:84px}
  .topline{height:31px;background:#eef}
  .nav{height:67px;background:#fff}
  .hero{padding:17px 0 15px}
  .banner{height:185px;border-radius:20px;background:#cfe3ff;margin:0 13px 12px}
  .hero-panel{border-radius:23px;background:#123a8c;color:#fff;margin:0 13px;padding:20px 16px}
  .hero-copy h1{font-size:29px;margin:0 0 8px}
  .searchbox{display:flex;gap:6px;background:#fff;border-radius:13px;padding:5px}
  .searchbox input{flex:1;min-width:0;padding:10px;border:0}
  .city-picker{display:block;width:100%;margin-top:9px;padding:11px;border-radius:12px;border:1px solid #fff6;background:#ffffff20;color:#fff}
  .categories{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:14px 13px}
  .category{height:64px;border-radius:14px;background:#f2f6ff;border:1px solid #dbe7ff;font-size:10px}
  .feed{margin:0 13px;display:flex;flex-direction:column}
  .ad-row{display:flex;flex-direction:row;direction:rtl;gap:10px;padding:10px 0;border-bottom:1px solid #e6ecf6}
  .ad-row .thumb{order:2;flex:0 0 92px;height:92px;border-radius:10px;background:#dbe7ff}
  .ad-row .body{order:1;flex:1;min-width:0;text-align:right}
  .ad-row .title{overflow-wrap:anywhere;font-size:12px}
  .bottom-nav{position:fixed;inset-inline:0;bottom:0;height:68px;display:flex;background:#ffffffe8;border-top:1px solid #e4eaf5}
  .bottom-nav > *{flex:1;display:grid;place-items:center;border:0;background:none;font-size:9px}
  @media (max-height:520px) and (orientation:landscape){
    .banner{height:96px}
    .hero{padding:8px 0 10px}
  }
</style>
<body>
<div class="topline"></div>
<header class="nav"></header>
<section class="hero">
  <div class="banner" role="img" aria-label="نمای تهران"></div>
  <div class="hero-panel">
    <div class="hero-copy">
      <h1>چیزی که می‌خوای، همین نزدیکی‌ست.</h1>
      <form class="searchbox"><input aria-label="جست‌وجوی آگهی"><button type="button">جست‌وجو</button></form>
      <button class="city-picker" type="button">⌖ انتخاب شهر</button>
    </div>
  </div>
</section>
<section class="categories" id="categories">
  ${Array.from({ length: 8 }, (_, index) => `<button class="category" type="button">دسته ${index + 1}</button>`).join('')}
</section>
<main class="feed" id="feed">
  ${Array.from({ length: 30 }, (_, index) => `<article class="ad-row"><span class="thumb"></span><div class="body"><div class="title">آگهی شمارهٔ ${index + 1}</div><div class="meta">تهران · امروز</div></div></article>`).join('')}
</main>
<nav class="bottom-nav" aria-label="ناوبری">
  ${NAV.map((label) => `<button type="button">${label}</button>`).join('')}
</nav>
</body></html>`;

test('hero wrapper never swallows the category grid or the feed', async () => {
  const browser = await chromium.launch({ executablePath: CHROMIUM_PATH, args: ['--no-sandbox'] });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await page.setContent(SHELL);
    const structure = await page.evaluate(() => {
      const panel = document.querySelector('.hero-panel');
      return {
        categoriesInsidePanel: !!panel.querySelector('#categories'),
        feedInsidePanel: !!panel.querySelector('#feed'),
        categoriesOutsideHero: document.querySelector('.hero').contains(document.querySelector('#categories')) === false,
      };
    });
    assert.equal(structure.categoriesInsidePanel, false);
    assert.equal(structure.feedInsidePanel, false);
    assert.equal(structure.categoriesOutsideHero, true);
  } finally {
    await browser.close();
  }
});

test('five-item bar keeps the banner and the last row visible', async () => {
  const browser = await chromium.launch({ executablePath: CHROMIUM_PATH, args: ['--no-sandbox'] });
  const failures = [];
  try {
    for (const viewport of [
      { width: 320, height: 480 },
      { width: 360, height: 640 },
      { width: 390, height: 844 },
      { width: 640, height: 360 },
    ]) {
      const page = await browser.newPage({ viewport });
      await page.setContent(SHELL);
      const label = `${viewport.width}x${viewport.height}`;
      const top = await page.evaluate(() => {
        const read = (selector) => {
          const element = document.querySelector(selector);
          if (!element) return null;
          const box = element.getBoundingClientRect();
          return { top: box.top, bottom: box.bottom, width: box.width, height: box.height };
        };
        return { banner: read('.banner'), search: read('.searchbox'), city: read('.city-picker'), nav: read('.bottom-nav') };
      });
      assert.ok(top.banner && top.banner.height >= 80, `${label}: banner collapsed`);
      assert.ok(top.search && top.search.width > 120, `${label}: search box collapsed`);
      if (top.banner.top < top.nav.bottom && top.banner.bottom > top.nav.top) {
        failures.push(`${label}: banner sits under the fixed bar`);
      }

      const labels = (await page.locator('.bottom-nav > *').allInnerTexts()).map((text) => text.trim());
      assert.deepEqual(labels, NAV, `${label}: bottom bar must keep exactly the five owner items`);
      assert.ok(!labels.some((text) => text.includes('هوش مصنوعی')), `${label}: AI must not be a bottom-bar item`);

      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await page.waitForTimeout(200);
      const bottom = await page.evaluate(() => {
        const rows = [...document.querySelectorAll('#feed .ad-row')];
        const last = rows[rows.length - 1].getBoundingClientRect();
        const nav = document.querySelector('.bottom-nav').getBoundingClientRect();
        return { lastBottom: last.bottom, navTop: nav.top };
      });
      if (bottom.lastBottom > bottom.navTop + 1) {
        failures.push(`${label}: fixed bar hides the last row (${bottom.lastBottom.toFixed(0)} > ${bottom.navTop.toFixed(0)})`);
      }
      await page.close();
    }
  } finally {
    await browser.close();
  }
  assert.deepEqual(failures, []);
});
