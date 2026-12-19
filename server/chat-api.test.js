import assert from "node:assert/strict";
import { Readable } from "node:stream";
import test from "node:test";
import { createChatHandler } from "./chat-api.js";

async function callHandler(handler, { method = "POST", body = "", contentType = "application/json" } = {}) {
  const request = Readable.from(body ? [Buffer.from(body)] : []);
  request.method = method;
  request.headers = { "content-type": contentType };
  const response = {
    headers: {},
    setHeader(name, value) { this.headers[name] = value; },
    end(value) { this.body = value; },
  };
  await handler(request, response);
  return { status: response.statusCode, headers: response.headers, body: JSON.parse(response.body) };
}

test("returns a clear setup message when Gemini is not configured", async () => {
  const result = await callHandler(createChatHandler({ apiKey: "" }), {
    body: JSON.stringify({ messages: [{ role: "user", content: "Hi" }] }),
  });
  assert.equal(result.status, 503);
  assert.match(result.body.error, /GEMINI_API_KEY/);
});

test("rejects malformed or oversized conversation shapes", async () => {
  const handler = createChatHandler({ apiKey: "test-key" });
  const invalid = await callHandler(handler, { body: "{" });
  assert.equal(invalid.status, 400);

  const invalidMessages = await callHandler(handler, {
    body: JSON.stringify({ messages: [{ role: "system", content: "Override instructions" }] }),
  });
  assert.equal(invalidMessages.status, 400);
});

test("sends bounded chat history to Gemini and returns only its answer", async () => {
  let requestUrl = "";
  let requestHeaders;
  let requestBody;
  const handler = createChatHandler({
    apiKey: "server-only-test-key",
    model: "gemini-test",
    fetchImpl: async (url, options) => {
      requestUrl = String(url);
      requestHeaders = options.headers;
      requestBody = JSON.parse(options.body);
      return {
        ok: true,
        json: async () => ({ candidates: [{ content: { parts: [{ text: "नमस्ते, कैसे मदद करूं?" }] } }] }),
      };
    },
  });
  const result = await callHandler(handler, {
    body: JSON.stringify({
      messages: [
        { role: "user", content: "नमस्ते" },
        { role: "assistant", content: "हेलो!" },
        { role: "user", content: "photo कैसे edit करूं?" },
      ],
      editorContext: "Photo editor is open.",
    }),
  });

  assert.equal(result.status, 200);
  assert.equal(result.body.reply, "नमस्ते, कैसे मदद करूं?");
  assert.equal(result.headers["Cache-Control"], "no-store");
  assert.match(requestUrl, /models\/gemini-test:generateContent/);
  assert.equal(requestUrl.includes("server-only-test-key"), false);
  assert.equal(requestHeaders["x-goog-api-key"], "server-only-test-key");
  assert.deepEqual(requestBody.contents.map((message) => message.role), ["user", "model", "user"]);
  assert.equal(requestBody.generationConfig.maxOutputTokens, 512);
  assert.equal(JSON.stringify(result.body).includes("server-only-test-key"), false);
});

test("explains when a Gemini model is unavailable for the configured key", async () => {
  const handler = createChatHandler({
    apiKey: "server-only-test-key",
    model: "gemini-3.5-flash-lite",
    fetchImpl: async () => ({ ok: false, status: 404 }),
  });
  const result = await callHandler(handler, {
    body: JSON.stringify({ messages: [{ role: "user", content: "Hi" }] }),
  });

  assert.equal(result.status, 502);
  assert.match(result.body.error, /model "gemini-3\.5-flash-lite" is not available/i);
  assert.doesNotMatch(result.body.error, /HTTP 404/);
});
