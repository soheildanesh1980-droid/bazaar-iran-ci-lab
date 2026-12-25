// Independent CSP contract for client-side data: URL uploads.
//
// Rule under test (generic web-platform behaviour, no product code):
// a page that compresses an image to a `data:` URL and reads it back with
// fetch() must run under a Content-Security-Policy whose connect-src allows
// `data:`; otherwise the browser rejects the fetch and the upload path dies.
//
// This is a synthetic harness: two throw-away localhost pages, one policy per
// case, and Chromium. It never touches the private product.

const http = require('node:http');
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const DATA_PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

const PAGE = '<!doctype html><meta charset="utf-8"><title>csp</title><body>csp-lab</body>';

const POLICIES = {
  blocked: "default-src 'self'; connect-src 'self'",
  allowed: "default-src 'self'; connect-src 'self' data:",
};

let server;
let base;
let browser;

function serve() {
  return new Promise((resolve) => {
    server = http.createServer((req, res) => {
      const policy = POLICIES[req.url.replace('/', '')] ?? POLICIES.blocked;
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Content-Security-Policy': policy,
      });
      res.end(PAGE);
    });
    server.listen(0, '127.0.0.1', () => resolve(server.address().port));
  });
}

async function fetchInPage(page, url) {
  return page.evaluate(async (u) => {
    try {
      const r = await fetch(u);
      return `ok:${r.status}`;
    } catch (e) {
      return `err:${e.message}`;
    }
  }, url);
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

test('connect-src without data: blocks a data: URL fetch', async () => {
  const page = await browser.newPage();
  await page.goto(`${base}/blocked`, { waitUntil: 'domcontentloaded' });
  assert.match(await fetchInPage(page, DATA_PNG), /^err:/);
  assert.match(await fetchInPage(page, `${base}/blocked`), /^ok:200$/);
  await page.close();
});

test('connect-src with data: allows the data: URL fetch', async () => {
  const page = await browser.newPage();
  await page.goto(`${base}/allowed`, { waitUntil: 'domcontentloaded' });
  assert.match(await fetchInPage(page, DATA_PNG), /^ok:200$/);
  assert.match(await fetchInPage(page, `${base}/allowed`), /^ok:200$/);
  await page.close();
});
