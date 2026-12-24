// Dependency-free smoke tests for the public CI lab.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";

test("Node.js 24 is running", () => {
  assert.equal(Number(process.versions.node.split(".")[0]), 24);
  assert.ok(process.execPath.length > 0);
});

test("Node.js built-in modules are available", () => {
  const digest = createHash("sha256").update("bazaar-iran-ci-lab").digest("hex");
  assert.equal(digest.length, 64);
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
