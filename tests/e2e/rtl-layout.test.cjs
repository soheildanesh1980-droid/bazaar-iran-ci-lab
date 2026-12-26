// Independent RTL, keyboard and contrast contract for a Persian marketplace UI.
//
// Synthetic page only: it asserts web-platform rules the lab can verify without
// any product code — right-to-left flow, no horizontal overflow at a small
// viewport, keyboard order and a visible focus ring, and WCAG AA contrast.

const http = require('node:http');
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const PAGE = `<!doctype html>
<html lang="fa" dir="rtl">
<meta charset="utf-8">
<title>rtl-lab</title>
<style>
  body { margin: 0; font-family: sans-serif; background: #ffffff; color: #1a1a1a; }
  #bar { display: flex; justify-content: flex-start; width: 320px; margin: 8px; }
  #bar button { padding: 8px 12px; }
  #panel { width: 100%; padding: 8px; box-sizing: border-box; }
  :focus-visible { outline: 2px solid #0b5fff; }
</style>
<div id="panel">
  <h1 id="title">بازار ایران</h1>
  <div id="bar"><button id="first">جست‌وجو</button><button id="second">ثبت آگهی</button></div>
  <p id="text">متن فارسی برای آزمون چیدمان راست‌به‌چپ.</p>
  <input id="field" aria-label="عبارت جست‌وجو">
</div>`;

let server;
let base;
let browser;

function serve() {
  return new Promise((resolve) => {
    server = http.createServer((req, res) => {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(PAGE);
    });
    server.listen(0, '127.0.0.1', () => resolve(server.address().port));
  });
}

before(async () => {
  base = `http://127.0.0.1:${await serve()}`;
  browser = await chromium.launch({
    executablePath: process.env.LAB_CHROMIUM_PATH || undefined,
    args: ['--no-sandbox'],
  });
});

after(async () => {
  await browser?.close();
  await new Promise((r) => server?.close(r));
});

async function openMobile() {
  const page = await browser.newPage({ viewport: { width: 360, height: 640 } });
  await page.goto(base, { waitUntil: 'domcontentloaded' });
  return page;
}

test('document is RTL and the first control sits on the right edge', async () => {
  const page = await openMobile();
  const info = await page.evaluate(() => {
    const bar = document.getElementById('bar').getBoundingClientRect();
    const first = document.getElementById('first').getBoundingClientRect();
    return {
      dir: getComputedStyle(document.documentElement).direction,
      gapRight: Math.abs(bar.right - first.right),
      gapLeft: Math.abs(first.left - bar.left),
    };
  });
  assert.equal(info.dir, 'rtl');
  assert.ok(info.gapRight <= 2, `first control is ${info.gapRight}px from the right edge`);
  assert.ok(info.gapLeft > 2, 'first control must not start on the left edge in RTL');
  assert.equal((await page.textContent('#text')).trim(), 'متن فارسی برای آزمون چیدمان راست‌به‌چپ.');
  await page.close();
});

test('no horizontal overflow at a 360px viewport', async () => {
  const page = await openMobile();
  const overflow = await page.evaluate(() => {
    const d = document.documentElement;
    return { scroll: d.scrollWidth, client: d.clientWidth };
  });
  assert.ok(overflow.scroll <= overflow.client + 1, JSON.stringify(overflow));
  await page.close();
});

test('keyboard order follows the DOM and shows a focus ring', async () => {
  const page = await openMobile();
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'first');
  const outline = await page.evaluate(() => {
    const s = getComputedStyle(document.activeElement);
    return { style: s.outlineStyle, width: s.outlineWidth };
  });
  assert.notEqual(outline.style, 'none');
  assert.ok(parseFloat(outline.width) >= 1, JSON.stringify(outline));
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'second');
  await page.close();
});

test('body text meets WCAG AA contrast', async () => {
  const page = await openMobile();
  const ratio = await page.evaluate(() => {
    const parse = (c) => c.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number);
    const lum = ([r, g, b]) => {
      const f = (v) => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    };
    const s = getComputedStyle(document.getElementById('text'));
    const body = getComputedStyle(document.body);
    const a = lum(parse(s.color));
    const b = lum(parse(body.backgroundColor));
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  });
  assert.ok(ratio >= 4.5, `contrast ratio ${ratio.toFixed(2)} is below 4.5`);
  await page.close();
});
