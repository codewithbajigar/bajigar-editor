import { lookup as dnsLookup } from "node:dns/promises";
import { isIP } from "node:net";

const MAX_BODY_BYTES = 8 * 1024;
const MAX_URL_LENGTH = 4096;
const MAX_IMAGE_BYTES = 20 * 1024 * 1024;
const DOWNLOAD_TIMEOUT_MS = 20_000;
const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

function apiError(message, status) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function respondJson(response, status, payload) {
  response.statusCode = status;
  response.setHeader("Content-Type", "application/json; charset=utf-8");
  response.setHeader("Cache-Control", "no-store");
  response.setHeader("X-Content-Type-Options", "nosniff");
  response.end(JSON.stringify(payload));
}

async function readRequestJson(request) {
  if (!request.headers["content-type"]?.includes("application/json")) {
    throw apiError("Send the image URL as JSON.", 415);
  }

  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) throw apiError("The image URL request is too large.", 413);
    chunks.push(chunk);
  }

  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw apiError("The image URL request contains invalid JSON.", 400);
  }
}

function parseImageUrl(value) {
  if (typeof value !== "string" || value.length === 0 || value.length > MAX_URL_LENGTH) {
    throw apiError("Paste a valid image URL.", 400);
  }

  let url;
  try {
    url = new URL(value);
  } catch {
    throw apiError("Paste a valid image URL.", 400);
  }

  const isGoogleHost = url.hostname === "google.com" || url.hostname.endsWith(".google.com");
  if (isGoogleHost && url.pathname === "/search"
    && (url.searchParams.get("udm") === "2" || url.searchParams.get("tbm") === "isch")) {
    throw apiError("This is a Google Images search page, not an image. Open the chosen image, copy its image address, and paste that URL.", 400);
  }

  if (isGoogleHost && url.pathname === "/imgres") {
    const imageUrl = url.searchParams.get("imgurl");
    if (!imageUrl) throw apiError("This Google Images result does not contain a direct image URL.", 400);
    try {
      url = new URL(imageUrl);
    } catch {
      throw apiError("This Google Images result does not contain a valid image URL.", 400);
    }
  }

  if (url.protocol !== "https:" || url.username || url.password) {
    throw apiError("Use a public HTTPS image URL without a username or password.", 400);
  }
  return url;
}

function isPublicAddress(address) {
  const family = isIP(address);
  if (family === 4) {
    const [first, second, third] = address.split(".").map(Number);
    return !(
      first === 0
      || first === 10
      || first === 127
      || (first === 100 && second >= 64 && second <= 127)
      || (first === 169 && second === 254)
      || (first === 172 && second >= 16 && second <= 31)
      || (first === 192 && (second === 0 || second === 168))
      || (first === 192 && second === 88 && third === 99)
      || (first === 198 && (second === 18 || second === 19 || second === 51))
      || (first === 203 && second === 0 && third === 113)
      || first >= 224
    );
  }
  if (family === 6) {
    const normalized = address.toLowerCase();
    if (normalized === "::" || normalized === "::1" || normalized.includes(".")) return false;
    const [firstPart, secondPart] = normalized.split(":");
    const first = Number.parseInt(firstPart || "0", 16);
    const second = Number.parseInt(secondPart || "0", 16);
    return first >= 0x2000 && first <= 0x3fff && !(first === 0x2001 && second === 0x0db8);
  }
  return false;
}

async function assertPublicHost(url, lookupImpl) {
  const hostname = url.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (hostname === "localhost" || /\.(localhost|local|internal|test)$/.test(hostname)) {
    throw apiError("Use a public internet image URL.", 400);
  }

  if (isIP(hostname)) {
    if (!isPublicAddress(hostname)) throw apiError("Use a public internet image URL.", 400);
    return;
  }

  let addresses;
  try {
    addresses = await lookupImpl(hostname, { all: true, verbatim: true });
  } catch {
    throw apiError("The image host could not be reached.", 502);
  }
  if (!addresses.length || addresses.some(({ address }) => !isPublicAddress(address))) {
    throw apiError("Use an image host that resolves to a public internet address.", 400);
  }
}

async function readImageBody(response, controller) {
  const reader = response.body?.getReader();
  if (!reader) {
    const body = Buffer.from(await response.arrayBuffer());
    if (body.length > MAX_IMAGE_BYTES) throw apiError("Background images must be 20 MB or smaller.", 413);
    return body;
  }

  const chunks = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_IMAGE_BYTES) {
      controller.abort();
      throw apiError("Background images must be 20 MB or smaller.", 413);
    }
    chunks.push(Buffer.from(value));
  }
  return Buffer.concat(chunks, size);
}

async function downloadImage(url, fetchImpl) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), DOWNLOAD_TIMEOUT_MS);
  try {
    let response;
    try {
      response = await fetchImpl(url.href, {
        method: "GET",
        redirect: "error",
        credentials: "omit",
        headers: { Accept: "image/jpeg,image/png,image/webp" },
        signal: controller.signal,
      });
    } catch (error) {
      if (error instanceof Error && (error.name === "AbortError" || error.name === "TimeoutError")) {
        throw apiError("The image download timed out. Try again or upload the image instead.", 504);
      }
      throw apiError("The image host blocked or refused the download. Try another image link or upload the image instead.", 502);
    }

    if (!response.ok) {
      throw apiError(`The image host returned HTTP ${response.status}. Try another image link or upload the image instead.`, 502);
    }
    if (response.url && new URL(response.url).protocol !== "https:") {
      throw apiError("The image link redirected away from HTTPS.", 502);
    }

    const mimeType = (response.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
    if (!IMAGE_TYPES.has(mimeType)) throw apiError("That link did not return a JPG, PNG or WebP image.", 415);
    const contentLength = Number(response.headers.get("content-length"));
    if (Number.isFinite(contentLength) && contentLength > MAX_IMAGE_BYTES) {
      controller.abort();
      throw apiError("Background images must be 20 MB or smaller.", 413);
    }

    let body;
    try {
      body = await readImageBody(response, controller);
    } catch (error) {
      if (error.status) throw error;
      if (error instanceof Error && (error.name === "AbortError" || error.name === "TimeoutError")) {
        throw apiError("The image download timed out. Try again or upload the image instead.", 504);
      }
      throw apiError("The image download failed. Try another image link or upload the image instead.", 502);
    }
    if (body.length === 0) throw apiError("The image link returned an empty file.", 502);
    return { body, mimeType };
  } finally {
    clearTimeout(timeoutId);
  }
}

export function createBackgroundImageHandler(options = {}) {
  const fetchImpl = options.fetchImpl ?? fetch;
  const lookupImpl = options.lookupImpl ?? dnsLookup;

  return async function handleBackgroundImageRequest(request, response) {
    if (request.method !== "POST") {
      response.setHeader("Allow", "POST");
      respondJson(response, 405, { error: "Use POST to download a background image." });
      return;
    }

    try {
      const requestBody = await readRequestJson(request);
      const url = parseImageUrl(requestBody?.url);
      await assertPublicHost(url, lookupImpl);
      const image = await downloadImage(url, fetchImpl);
      response.statusCode = 200;
      response.setHeader("Content-Type", image.mimeType);
      response.setHeader("Content-Length", String(image.body.length));
      response.setHeader("Cache-Control", "no-store");
      response.setHeader("X-Content-Type-Options", "nosniff");
      response.end(image.body);
    } catch (error) {
      const status = Number.isInteger(error.status) ? error.status : 502;
      respondJson(response, status, {
        error: status === 502 && !error.status
          ? "Could not download that image. Try another image link or upload the image instead."
          : error.message,
      });
    }
  };
}
