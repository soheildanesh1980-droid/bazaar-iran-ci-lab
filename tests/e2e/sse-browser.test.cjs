"use strict";

const assert = require("node:assert/strict");
const { after, before, test } = require("node:test");
const { chromium } = require("playwright");
const { createDemoServer } = require("./sse-demo-server.cjs");

let server;
let browser;
let baseUrl;

before(async () => {
  server = createDemoServer();
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address();
  baseUrl = \`http://127.0.0.1:\${address.port}\`;
  browser = await chromium.launch({ headless: true });
});

after(async () => {
  if (browser) await browser.close();
  if (server) {
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
  }
});

test("HTTP SSE deltas become visible in the browser before completion", async () => {
  const page = await browser.newPage();
  const pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  const streamResponsePromise = page.waitForResponse((response) =>
    response.url().endsWith("/stream")
  );
  await page.goto(baseUrl);
  const streamResponse = await streamResponsePromise;

  assert.equal(streamResponse.status(), 200);
  assert.match(streamResponse.headers()["content-type"], /^text\/event-stream/);

  await page.waitForFunction(() =>
    document.querySelector("#assistant-message").textContent === "سلام"
  );
  const interim = await page.locator("#assistant-message").evaluate((element) => ({
    text: element.textContent,
    complete: element.dataset.complete
  }));
  assert.deepEqual(interim, { text: "سلام", complete: "false" });

  await page.waitForFunction(() =>
    document.querySelector("#assistant-message").dataset.complete === "true"
  );
  const finalText = await page.locator("#assistant-message").textContent();
  const finalState = await page.locator("#stream-state").textContent();

  assert.equal(finalText, "سلام از آزمایشگاه");
  assert.equal(finalState, "پاسخ کامل شد");
  assert.deepEqual(pageErrors, []);
  await page.close();
});
