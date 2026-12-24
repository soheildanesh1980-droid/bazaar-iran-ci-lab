"use strict";
class SseParseError extends Error {
  constructor(code, message) { super(message || code); this.name = "SseParseError"; this.code = code; }
}
function parseFrame(frame) {
  let eventName = "message";
  const dataLines = [];
  for (const line of frame.split(/\r?\n/)) {
    if (!line || line.startsWith(":")) continue;
    const separator = line.indexOf(":");
    const field = separator < 0 ? line : line.slice(0, separator);
    let value = separator < 0 ? "" : line.slice(separator + 1);
    if (value.startsWith(" ")) value = value.slice(1);
    if (field === "event") eventName = value;
    if (field === "data") dataLines.push(value);
  }
  if (!dataLines.length) return null;
  try { return { event: eventName, data: JSON.parse(dataLines.join("\n")) }; }
  catch { throw new SseParseError("INVALID_JSON", "SSE data is not valid JSON"); }
}
class IncrementalSseParser {
  constructor() { this.decoder = new TextDecoder("utf-8", { fatal: true }); this.buffer = ""; }
  push(chunk) {
    try { this.buffer += this.decoder.decode(chunk, { stream: true }); }
    catch { throw new SseParseError("INVALID_UTF8", "Invalid UTF-8 in SSE stream"); }
    return this.extractCompleteFrames();
  }
  finish() {
    try { this.buffer += this.decoder.decode(); }
    catch { throw new SseParseError("INVALID_UTF8", "Stream ended inside a UTF-8 code point"); }
    const events = this.extractCompleteFrames();
    if (this.buffer.trim()) throw new SseParseError("TRUNCATED_FRAME", "Stream ended inside an event frame");
    return events;
  }
  extractCompleteFrames() {
    const events = [];
    while (true) {
      const match = /\r?\n\r?\n/.exec(this.buffer);
      if (!match) break;
      const frame = this.buffer.slice(0, match.index);
      this.buffer = this.buffer.slice(match.index + match[0].length);
      const event = parseFrame(frame);
      if (event) events.push(event);
    }
    return events;
  }
}
function createSequenceGuard() {
  let next = 0, complete = false;
  const parts = [];
  return {
    accept(payload) {
      if (!payload || typeof payload !== "object" || typeof payload.type !== "string")
        throw new SseParseError("INVALID_EVENT", "Invalid event shape");
      if (complete) throw new SseParseError("EVENT_AFTER_DONE", "Event after completion");
      if (payload.type === "delta") {
        if (!Number.isInteger(payload.sequence) || typeof payload.text !== "string")
          throw new SseParseError("INVALID_DELTA", "Invalid delta");
        if (payload.sequence < next) return { duplicate: true, complete: false };
        if (payload.sequence > next) throw new SseParseError("SEQUENCE_GAP", "Missing delta sequence");
        parts.push(payload.text); next += 1;
        return { duplicate: false, complete: false };
      }
      if (payload.type === "done") {
        if (!Number.isInteger(payload.expectedDeltas) || payload.expectedDeltas !== next)
          throw new SseParseError("INCOMPLETE_SEQUENCE", "Completion count mismatch");
        complete = true;
        return { duplicate: false, complete: true };
      }
      throw new SseParseError("UNKNOWN_EVENT", "Unsupported event type");
    },
    get text() { return parts.join(""); },
    get nextSequence() { return next; },
    get complete() { return complete; }
  };
}
const api = { IncrementalSseParser, SseParseError, createSequenceGuard };
if (typeof module !== "undefined" && module.exports) module.exports = api;
if (typeof globalThis !== "undefined") globalThis.BazaarSseParser = api;
