"use strict";

const http = require("node:http");

const PAGE = \`<!doctype html>
<html lang="fa" dir="rtl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>آزمایش مستقل SSE</title>
  <style>
    body { font-family: sans-serif; max-width: 42rem; margin: 3rem auto; padding: 0 1rem; }
    #assistant-message { min-height: 3rem; padding: 1rem; border: 1px solid #888; border-radius: .5rem; }
  </style>
</head>
<body>
  <h1>آزمایش مستقل استریم</h1>
  <p id="stream-state" role="status">در حال اتصال</p>
  <p id="assistant-message" aria-live="polite" data-complete="false"></p>
  <script>
    (async function consumeSse() {
      const state = document.querySelector("#stream-state");
      const message = document.querySelector("#assistant-message");
      try {
        const response = await fetch("/stream", {
          headers: { Accept: "text/event-stream" }
        });
        if (!response.ok || !response.body) {
          throw new Error("SSE endpoint returned an invalid response");
        }
        state.textContent = "جریان برقرار شد";
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        while (true) {
          const result = await reader.read();
          if (result.done) break;
          buffer += decoder.decode(result.value, { stream: true });
          let boundary;
          while ((boundary = buffer.indexOf("\\n\\n")) !== -1) {
            const frame = buffer.slice(0, boundary);
            buffer = buffer.slice(boundary + 2);
            const dataLine = frame.split("\\n").find((line) => line.startsWith("data:"));
            if (!dataLine) continue;
            const payload = JSON.parse(dataLine.slice(5).trim());
            if (payload.type === "delta") {
              message.textContent += payload.text;
              message.dataset.lastDeltaAt = String(performance.now());
            } else if (payload.type === "done") {
              message.dataset.complete = "true";
              state.textContent = "پاسخ کامل شد";
            }
          }
        }
      } catch (error) {
        state.textContent = "خطا: " + error.message;
        state.dataset.error = "true";
      }
    })();
  </script>
</body>
</html>\`;

function createDemoServer() {
  return http.createServer((request, response) => {
    const url = new URL(request.url, "http://127.0.0.1");
    if (request.method !== "GET") {
      response.writeHead(405, { Allow: "GET" }).end();
      return;
    }
    if (url.pathname === "/") {
      response.writeHead(200, {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store"
      });
      response.end(PAGE);
      return;
    }
    if (url.pathname !== "/stream") {
      response.writeHead(404).end();
      return;
    }

    response.writeHead(200, {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no"
    });
    response.flushHeaders();

    const send = (payload) => {
      if (!response.destroyed && !response.writableEnded) {
        response.write("data: " + JSON.stringify(payload) + "\\n\\n");
      }
    };
    const timers = [
      setTimeout(() => send({ type: "delta", text: "سلام" }), 150),
      setTimeout(() => send({ type: "delta", text: " از آزمایشگاه" }), 1250),
      setTimeout(() => {
        send({ type: "done" });
        response.end();
      }, 1850)
    ];
    response.on("close", () => timers.forEach(clearTimeout));
  });
}

module.exports = { createDemoServer };
