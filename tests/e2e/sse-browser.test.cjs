"use strict";
const assert = require("node:assert/strict");
const { after, before, test } = require("node:test");
const { chromium } = require("playwright");
const { createDemoServer } = require("./sse-demo-server.cjs");
let server, browser, baseUrl;
before(async () => {
  server = createDemoServer();
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  baseUrl = "http://127.0.0.1:" + server.address().port;
  browser = await chromium.launch({ headless: true });
});
after(async () => {
  if (browser) await browser.close();
  if (server) await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
});
async function openScenario(scenario, timeoutMs = 1200) {
  const page = await browser.newPage();
  const pageErrors = [], consoleErrors = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") consoleErrors.push(message.text()); });
  const responsePromise = page.waitForResponse((response) => response.url().endsWith("/stream?scenario=" + scenario));
  await page.goto(baseUrl + "/?scenario=" + scenario + "&timeoutMs=" + timeoutMs);
  return { page, response: await responsePromise, pageErrors, consoleErrors };
}
function assertNoBrowserErrors(result, expectedConsoleErrors = []) {
  assert.deepEqual(result.pageErrors, []);
  assert.equal(
    result.consoleErrors.length,
    expectedConsoleErrors.length,
    "only explicitly expected browser network errors may appear"
  );
  for (let index = 0; index < expectedConsoleErrors.length; index += 1) {
    assert.match(result.consoleErrors[index], expectedConsoleErrors[index]);
  }
}
test("multiple SSE deltas render before completion, preserve order and ignore duplicate sequence", async () => {
  const result = await openScenario("basic"), page = result.page;
  assert.equal(result.response.status(), 200);
  assert.match(result.response.headers()["content-type"], /^text\/event-stream/);
  await page.waitForFunction(() => document.querySelector("#assistant-message").dataset.deltaCount === "1");
  assert.deepEqual(
    await page.locator("#assistant-message").evaluate((el) => ({ text: el.textContent, complete: el.dataset.complete })),
    { text: "سلام", complete: "false" }
  );
  await page.waitForFunction(() => document.querySelector("#stream-state").dataset.state === "complete");
  assert.deepEqual(
    await page.locator("#assistant-message").evaluate((el) => ({
      text: el.textContent, count: el.dataset.deltaCount, sequences: el.dataset.sequences, complete: el.dataset.complete
    })),
    { text: "سلام از بازار ایران", count: "3", sequences: "0,1,2", complete: "true" }
  );
  assertNoBrowserErrors(result); await page.close();
});
test("Persian UTF-8 remains intact when a multibyte character crosses response writes", async () => {
  const result = await openScenario("utf8-split"), page = result.page;
  assert.equal(result.response.status(), 200);
  await page.waitForFunction(() => document.querySelector("#stream-state").dataset.state === "complete");
  assert.equal(await page.locator("#assistant-message").textContent(), "سلام، بازار ایران — تهران");
  assertNoBrowserErrors(result); await page.close();
});
test("HTTP 503 is surfaced without marking the response complete", async () => {
  const result = await openScenario("server-error"), page = result.page;
  assert.equal(result.response.status(), 503);
  await page.waitForFunction(() => document.querySelector("#stream-state").dataset.state === "error");
  assert.equal(await page.locator("#stream-state").getAttribute("data-error-code"), "HTTP_503");
  assert.equal(await page.locator("#assistant-message").getAttribute("data-complete"), "false");
assertNoBrowserErrors(result, [/Failed to load resource: the server responded with a status of 503/]); await page.close();
});
test("stalled response is aborted and reported as timeout", async () => {
  const result = await openScenario("timeout", 250), page = result.page;
  await page.waitForFunction(() => document.querySelector("#stream-state").dataset.state === "error");
  assert.equal(await page.locator("#stream-state").getAttribute("data-error-code"), "TIMEOUT");
  assert.equal(await page.locator("#assistant-message").textContent(), "");
  assertNoBrowserErrors(result); await page.close();
});
test("abrupt disconnect cannot be accepted as a completed answer", async () => {
  const result = await openScenario("disconnect", 2000), page = result.page;
  await page.waitForFunction(() => document.querySelector("#stream-state").dataset.state === "error");
  assert.equal(await page.locator("#stream-state").getAttribute("data-error-code"), "CONNECTION_LOST");
  assert.equal(await page.locator("#assistant-message").getAttribute("data-complete"), "false");
assertNoBrowserErrors(result, [/Failed to load resource: net::ERR_INCOMPLETE_CHUNKED_ENCODING/]); await page.close();
});
test("truncated final SSE frame is rejected and partial JSON is not displayed", async () => {
  const result = await openScenario("truncated"), page = result.page;
  await page.waitForFunction(() => document.querySelector("#stream-state").dataset.state === "error");
  assert.equal(await page.locator("#stream-state").getAttribute("data-error-code"), "TRUNCATED_FRAME");
  assert.equal(await page.locator("#assistant-message").textContent(), "");
  assertNoBrowserErrors(result); await page.close();
});
test("missing delta sequence is rejected instead of returning a successful partial answer", async () => {
  const result = await openScenario("sequence-gap"), page = result.page;
  await page.waitForFunction(() => document.querySelector("#stream-state").dataset.state === "error");
  assert.equal(await page.locator("#stream-state").getAttribute("data-error-code"), "SEQUENCE_GAP");
  assert.equal(await page.locator("#assistant-message").getAttribute("data-complete"), "false");
  assertNoBrowserErrors(result); await page.close();
});
