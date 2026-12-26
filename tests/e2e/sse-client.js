"use strict";
(async function consumeSse() {
  const state = document.querySelector("#stream-state");
  const message = document.querySelector("#assistant-message");
  const params = new URLSearchParams(window.location.search);
  const scenario = params.get("scenario") || "basic";
  const timeoutMs = Math.max(100, Number(params.get("timeoutMs") || 1200));
  const controller = new AbortController();
  let timedOut = false;
  let reader;
  const timeoutId = window.setTimeout(() => { timedOut = true; controller.abort(); }, timeoutMs);
  function fail(code) {
    state.dataset.state = "error";
    state.dataset.errorCode = code;
    state.textContent = "خطا: " + code;
    message.dataset.complete = "false";
  }
  try {
    const response = await fetch("/stream?scenario=" + encodeURIComponent(scenario), {
      headers: { Accept: "text/event-stream" }, signal: controller.signal
    });
    if (!response.ok || !response.body) { fail("HTTP_" + response.status); return; }
    state.dataset.state = "streaming";
    state.textContent = "جریان برقرار شد";
    reader = response.body.getReader();
    const parser = new window.BazaarSseParser.IncrementalSseParser();
    const guard = window.BazaarSseParser.createSequenceGuard();
    function apply(events) {
      for (const event of events) {
        const accepted = guard.accept(event.data);
        if (accepted.duplicate) continue;
        if (event.data.type === "delta") {
          message.textContent = guard.text;
          message.dataset.deltaCount = String(guard.nextSequence);
          message.dataset.sequences = Array.from({ length: guard.nextSequence }, (_x, i) => String(i)).join(",");
        }
        if (event.data.type === "done") message.dataset.complete = "true";
      }
    }
    while (true) {
      const result = await reader.read();
      if (result.done) break;
      apply(parser.push(result.value));
    }
    apply(parser.finish());
    if (!guard.complete) {
      const error = new Error("Missing completion event");
      error.code = "INCOMPLETE_STREAM";
      throw error;
    }
    state.dataset.state = "complete";
    state.textContent = "پاسخ کامل شد";
  } catch (error) {
    if (reader) { try { await reader.cancel(); } catch { /* connection may already be closed */ } }
    const code = timedOut ? "TIMEOUT"
      : scenario === "disconnect" ? "CONNECTION_LOST"
      : (error && error.code) || "NETWORK_ERROR";
    fail(code);
  } finally {
    window.clearTimeout(timeoutId);
  }
})();
