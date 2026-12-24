"use strict";
const assert = require("node:assert/strict");
const { test } = require("node:test");
const { IncrementalSseParser, SseParseError, createSequenceGuard } = require("./sse-parser.cjs");
function frame(payload, eol = "\n") {
  return Buffer.from("event: message" + eol + "data: " + JSON.stringify(payload) + eol + eol, "utf8");
}
test("Persian UTF-8 survives a split at every byte boundary", () => {
  const expected = "سلام، بازار ایران — تهران";
  const parser = new IncrementalSseParser();
  const bytes = frame({ type: "delta", sequence: 0, text: expected }, "\r\n");
  const events = [];
  for (let i = 0; i < bytes.length; i += 1) events.push(...parser.push(bytes.subarray(i, i + 1)));
  events.push(...parser.finish());
  assert.equal(events.length, 1);
  assert.equal(events[0].data.text, expected);
});
test("multiple frames and a split event delimiter are reassembled", () => {
  const parser = new IncrementalSseParser();
  const bytes = Buffer.concat([frame({ type: "delta", sequence: 0, text: "سلام" }), frame({ type: "done", expectedDeltas: 1 })]);
  const cut = bytes.length - 2;
  const events = [...parser.push(bytes.subarray(0, cut)), ...parser.push(bytes.subarray(cut)), ...parser.finish()];
  assert.deepEqual(events.map((event) => event.data.type), ["delta", "done"]);
});
test("malformed JSON, invalid UTF-8 and truncated frames are rejected", () => {
  const malformed = new IncrementalSseParser();
  assert.throws(() => malformed.push(Buffer.from("data: {bad-json}\n\n")), (e) => e instanceof SseParseError && e.code === "INVALID_JSON");
  const invalid = new IncrementalSseParser();
  invalid.push(Buffer.from([0x64, 0x61, 0x74, 0x61, 0x3a, 0x20, 0xd8]));
  assert.throws(() => invalid.finish(), (e) => e.code === "INVALID_UTF8");
  const truncated = new IncrementalSseParser();
  truncated.push(Buffer.from("data: {\"type\":\"delta\"}"));
  assert.throws(() => truncated.finish(), (e) => e.code === "TRUNCATED_FRAME");
});
test("duplicate deltas are ignored and missing sequences or incomplete done events fail closed", () => {
  const guard = createSequenceGuard();
  guard.accept({ type: "delta", sequence: 0, text: "سلام" });
  assert.equal(guard.accept({ type: "delta", sequence: 0, text: "سلام" }).duplicate, true);
  guard.accept({ type: "delta", sequence: 1, text: " دنیا" });
  assert.equal(guard.text, "سلام دنیا");
  assert.throws(() => guard.accept({ type: "done", expectedDeltas: 3 }), (e) => e.code === "INCOMPLETE_SEQUENCE");
  const gap = createSequenceGuard();
  assert.throws(() => gap.accept({ type: "delta", sequence: 1, text: "گم‌شده" }), (e) => e.code === "SEQUENCE_GAP");
});
