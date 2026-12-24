"use strict";
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const PAGE = fs.readFileSync(path.join(__dirname, "sse-demo.html"));
const CSS = fs.readFileSync(path.join(__dirname, "sse-demo.css"));
const CLIENT = fs.readFileSync(path.join(__dirname, "sse-client.js"));
const PARSER = fs.readFileSync(path.join(__dirname, "sse-parser.cjs"));
function encodeEvent(payload) {
  return Buffer.from("event: message\n" + "data: " + JSON.stringify(payload) + "\n\n", "utf8");
}
function createDemoServer() {
  return http.createServer((request, response) => {
    const url = new URL(request.url, "http://127.0.0.1");
    if (request.method !== "GET") { response.writeHead(405, { Allow: "GET" }).end(); return; }
    const staticFiles = {
      "/": [PAGE, "text/html; charset=utf-8"],
      "/sse-demo.css": [CSS, "text/css; charset=utf-8"],
      "/sse-client.js": [CLIENT, "text/javascript; charset=utf-8"],
      "/sse-parser.js": [PARSER, "text/javascript; charset=utf-8"]
    };
    if (staticFiles[url.pathname]) {
      const [body, type] = staticFiles[url.pathname];
      response.writeHead(200, { "Content-Type": type, "Cache-Control": "no-store" });
      response.end(body); return;
    }
    if (url.pathname !== "/stream") { response.writeHead(404).end(); return; }
    const scenario = url.searchParams.get("scenario") || "basic";
    if (scenario === "server-error") {
      response.writeHead(503, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
      response.end(JSON.stringify({ error: "synthetic_server_unavailable" })); return;
    }
    response.writeHead(200, {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive", "X-Accel-Buffering": "no"
    });
    response.flushHeaders();
    const timers = [];
    const schedule = (fn, delay) => {
      const timer = setTimeout(() => { if (!response.destroyed && !response.writableEnded) fn(); }, delay);
      timers.push(timer);
    };
    response.on("close", () => timers.forEach(clearTimeout));
    const send = (payload) => {
      if (!response.destroyed && !response.writableEnded) response.write(encodeEvent(payload));
    };
    if (scenario === "timeout") { schedule(() => send({ type: "delta", sequence: 0, text: "دیررس" }), 3000); return; }
    if (scenario === "disconnect") {
      send({ type: "delta", sequence: 0, text: "سلام" });
      schedule(() => response.destroy(), 250); return;
    }
    if (scenario === "truncated") {
      response.write("event: message\n");
      response.write("data: {\"type\":\"delta\",\"sequence\":0,\"text\":\"ناقص\"");
      schedule(() => response.end(), 100); return;
    }
    if (scenario === "sequence-gap") {
      schedule(() => send({ type: "delta", sequence: 0, text: "سلام" }), 100);
      schedule(() => send({ type: "delta", sequence: 2, text: "گم‌شده" }), 200);
      schedule(() => { send({ type: "done", expectedDeltas: 3 }); response.end(); }, 300);
      return;
    }
    if (scenario === "utf8-split") {
      const bytes = encodeEvent({ type: "delta", sequence: 0, text: "سلام، بازار ایران — تهران" });
      const first = bytes.findIndex((byte) => byte >= 0xd8 && byte <= 0xdb);
      const cuts = [first + 1, first + 2, bytes.length];
      const fragments = []; let offset = 0;
      for (const cut of cuts) { fragments.push(bytes.subarray(offset, cut)); offset = cut; }
      fragments.forEach((fragment, index) => schedule(() => response.write(fragment), 30 * (index + 1)));
      schedule(() => { send({ type: "done", expectedDeltas: 1 }); response.end(); }, 160);
      return;
    }
    if (scenario !== "basic") {
      response.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" }).end("unknown scenario"); return;
    }
    schedule(() => send({ type: "delta", sequence: 0, text: "سلام" }), 100);
    schedule(() => send({ type: "delta", sequence: 1, text: " از " }), 250);
    schedule(() => send({ type: "delta", sequence: 1, text: " از " }), 350);
    schedule(() => send({ type: "delta", sequence: 2, text: "بازار ایران" }), 450);
    schedule(() => { send({ type: "done", expectedDeltas: 3 }); response.end(); }, 550);
  });
}
module.exports = { createDemoServer };
