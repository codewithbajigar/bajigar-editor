import assert from "node:assert/strict";
import { Readable } from "node:stream";
import test from "node:test";
import { createBackgroundImageHandler } from "./background-image-api.js";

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
  return { status: response.statusCode, headers: response.headers, body: response.body };
}

test("downloads the direct image URL from a Google Images result link", async () => {
  let requestUrl = "";
  let requestOptions;
  const handler = createBackgroundImageHandler({
    lookupImpl: async (hostname) => {
      assert.equal(hostname, "i.pinimg.com");
      return [{ address: "151.101.0.84", family: 4 }];
    },
    fetchImpl: async (url, options) => {
      requestUrl = url;
      requestOptions = options;
      return new Response(Buffer.from([1, 2, 3]), {
        headers: { "content-type": "image/jpeg", "content-length": "3" },
      });
    },
  });
  const wrappedUrl = new URL("https://www.google.com/imgres");
  wrappedUrl.searchParams.set("imgurl", "https://i.pinimg.com/photo.jpg");
  const result = await callHandler(handler, {
    body: JSON.stringify({ url: wrappedUrl.href }),
  });

  assert.equal(result.status, 200);
  assert.equal(result.headers["Content-Type"], "image/jpeg");
  assert.deepEqual(result.body, Buffer.from([1, 2, 3]));
  assert.equal(requestUrl, "https://i.pinimg.com/photo.jpg");
  assert.equal(requestOptions.redirect, "error");
  assert.equal(requestOptions.credentials, "omit");
});

test("explains that Google Images search pages require a direct image address", async () => {
  let fetched = false;
  const handler = createBackgroundImageHandler({
    fetchImpl: async () => {
      fetched = true;
      throw new Error("Should not fetch.");
    },
  });
  const result = await callHandler(handler, {
    body: JSON.stringify({ url: "https://www.google.com/search?udm=2&q=photo+frame" }),
  });

  assert.equal(result.status, 400);
  assert.match(JSON.parse(result.body).error, /copy its image address/i);
  assert.equal(fetched, false);
});

test("rejects private addresses before making an upstream request", async () => {
  let fetched = false;
  const handler = createBackgroundImageHandler({
    fetchImpl: async () => {
      fetched = true;
      throw new Error("Should not fetch.");
    },
  });
  const result = await callHandler(handler, {
    body: JSON.stringify({ url: "https://127.0.0.1/image.jpg" }),
  });

  assert.equal(result.status, 400);
  assert.match(JSON.parse(result.body).error, /public internet image URL/i);
  assert.equal(fetched, false);
});

test("rejects a host that resolves to a private address", async () => {
  let fetched = false;
  const handler = createBackgroundImageHandler({
    lookupImpl: async () => [{ address: "192.168.1.5", family: 4 }],
    fetchImpl: async () => {
      fetched = true;
      throw new Error("Should not fetch.");
    },
  });
  const result = await callHandler(handler, {
    body: JSON.stringify({ url: "https://images.example.com/photo.jpg" }),
  });

  assert.equal(result.status, 400);
  assert.equal(fetched, false);
});

test("rejects non-image responses", async () => {
  const handler = createBackgroundImageHandler({
    lookupImpl: async () => [{ address: "93.184.216.34", family: 4 }],
    fetchImpl: async () => new Response("<html></html>", {
      headers: { "content-type": "text/html" },
    }),
  });
  const result = await callHandler(handler, {
    body: JSON.stringify({ url: "https://example.com/photo" }),
  });

  assert.equal(result.status, 415);
  assert.match(JSON.parse(result.body).error, /JPG, PNG or WebP/);
});
