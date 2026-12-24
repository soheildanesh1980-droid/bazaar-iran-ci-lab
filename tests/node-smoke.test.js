// Dependency-free Node.js smoke and cross-runtime contract tests for the public CI lab.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const python = "python";
const contract = JSON.parse(readFileSync(new URL("./contracts/lab-contract.json", import.meta.url), "utf8"));

test("Node.js 24 is running", () => {
  assert.equal(Number(process.versions.node.split(".")[0]), 24);
  assert.ok(process.execPath.length > 0);
});

test("Node.js built-in modules and public contract are available", () => {
  const digest = createHash("sha256").update("bazaar-iran-ci-lab").digest("hex");
  assert.equal(digest.length, 64);
  assert.equal(contract.contract_version, "1.0");
  assert.equal(contract.safety.external_network, false);
  assert.ok(readFileSync(new URL("../README.md", import.meta.url), "utf8").includes("bazaar-iran-ci-lab"));
});

test("Node.js subprocess exits successfully", () => {
  const output = execFileSync(
    process.execPath,
    ["-e", "process.stdout.write(JSON.stringify({ exit_code: 0 }))"],
    { encoding: "utf8" },
  );
  assert.deepEqual(JSON.parse(output), { exit_code: 0 });
});

test("Node.js interoperates with the Python synthetic conversation engine", () => {
  const request = {
    messages: ["یه خونه تو تهران برای خرید می‌خوام", "بودجه‌ام تا ۵ میلیارد", "۲ خوابه باشه"],
  };
  const child = spawnSync(python, ["tests/integration/conversation_engine.py"], {
    input: JSON.stringify(request),
    encoding: "utf8",
  });
  assert.equal(child.error, undefined, child.error?.message);
  assert.equal(child.status, 0, child.stderr);
  const response = JSON.parse(child.stdout);
  assert.equal(response.intent, "buy_search");
  assert.equal(response.context.city, "تهران");
  assert.equal(response.filters.max_price_irr, 5_000_000_000);
  assert.deepEqual(response.items.map((item) => item.id), ["SYN-APT-001"]);
});

test("cross-runtime response includes streaming chunks and handles invalid API data", () => {
  const child = spawnSync(python, ["tests/integration/conversation_engine.py"], {
    input: JSON.stringify({
      messages: ["یه خانه برای اجاره می‌خوام"],
      mock_api_payload: { status: 503, items: [] },
    }),
    encoding: "utf8",
  });
  assert.equal(child.status, 0, child.stderr);
  const response = JSON.parse(child.stdout);
  assert.equal(response.intent, "rent_search");
  assert.equal(response.error.code, "INVALID_API_RESPONSE");
  assert.equal(response.items.length, 0);
  assert.equal(response.stream_chunks.join(""), "نتایج آزمایشی آماده است");
});
