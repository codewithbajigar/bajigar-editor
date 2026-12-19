import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const PROJECT_ROOT = fileURLToPath(new URL("../", import.meta.url));
const MAX_BODY_BYTES = 16 * 1024;
const MAX_MESSAGES = 12;
const MAX_MESSAGE_LENGTH = 2000;
const SYSTEM_INSTRUCTION = [
  "You are BAJIGAR Editor's friendly AI assistant.",
  "Reply naturally, warmly, and specifically to the user's question. Match the user's language and tone, including Hindi, Hinglish, or English.",
  "Vary your wording instead of repeating canned replies. Be clear and concise; ask one useful follow-up when the request is unclear.",
  "Help with general questions as well as this photo and video editing app. Never claim to be a human.",
  "You can explain how to use editor controls, but only the app's local command handlers can change files or settings. Never claim an edit was applied unless the supplied editor context confirms it.",
  "Photos attached in chat are handled only by the browser and are never included in requests to you. Never ask the user to upload or send their photo to Gemini.",
].join(" ");

function loadLocalEnvironment() {
  let contents;
  try {
    contents = readFileSync(new URL("../.env", import.meta.url), "utf8");
  } catch (error) {
    if (error.code === "ENOENT") return;
    throw error;
  }

  contents.split(/\r?\n/).forEach((line) => {
    const match = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!match || match[1] in process.env) return;
    let value = match[2];
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    } else {
      value = value.replace(/\s+#.*$/, "").trim();
    }
    process.env[match[1]] = value;
  });
}

loadLocalEnvironment();

function respond(res, status, payload) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(payload));
}

async function readRequestJson(req) {
  if (!req.headers["content-type"]?.includes("application/json")) {
    const error = new Error("Send the chat request as JSON.");
    error.status = 415;
    throw error;
  }

  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) {
      const error = new Error("The chat request is too large.");
      error.status = 413;
      throw error;
    }
    chunks.push(chunk);
  }

  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    const error = new Error("The chat request contains invalid JSON.");
    error.status = 400;
    throw error;
  }
}

function validateMessages(messages) {
  if (!Array.isArray(messages) || messages.length === 0 || messages.length > MAX_MESSAGES) {
    return "Send between 1 and 12 recent chat messages.";
  }
  const valid = messages.every((message) => (
    message
    && (message.role === "user" || message.role === "assistant")
    && typeof message.content === "string"
    && message.content.trim().length > 0
    && message.content.length <= MAX_MESSAGE_LENGTH
  ));
  if (!valid) return "Chat messages must contain plain text of 1 to 2000 characters.";
  return messages[messages.length - 1].role === "user" ? null : "The latest chat message must be from the user.";
}

export function createChatHandler(options = {}) {
  const apiKey = options.apiKey ?? process.env.GEMINI_API_KEY;
  const model = options.model ?? process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite";
  const fetchImpl = options.fetchImpl ?? fetch;

  return async function handleChatRequest(req, res) {
    if (req.method !== "POST") {
      res.setHeader("Allow", "POST");
      respond(res, 405, { error: "Use POST to send a chat message." });
      return;
    }
    if (!apiKey) {
      respond(res, 503, { error: "Gemini is not configured yet. Add GEMINI_API_KEY to the local .env file and restart the app." });
      return;
    }

    try {
      const request = await readRequestJson(req);
      const validationError = validateMessages(request.messages);
      if (validationError) {
        respond(res, 400, { error: validationError });
        return;
      }
      if (request.editorContext !== undefined && (typeof request.editorContext !== "string" || request.editorContext.length > 500)) {
        respond(res, 400, { error: "Editor context must be plain text of at most 500 characters." });
        return;
      }

      const systemText = request.editorContext
        ? `${SYSTEM_INSTRUCTION} Editor action result from the app: ${request.editorContext}`
        : SYSTEM_INSTRUCTION;
      const apiResponse = await fetchImpl(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
          signal: AbortSignal.timeout(30_000),
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemText }] },
            contents: request.messages.map((message) => ({
              role: message.role === "assistant" ? "model" : "user",
              parts: [{ text: message.content }],
            })),
            generationConfig: { maxOutputTokens: 512, temperature: 0.8 },
          }),
        },
      );

      if (!apiResponse.ok) {
        console.error(`Gemini chat request failed with HTTP ${apiResponse.status}.`);
        const errorMessage = apiResponse.status === 404
          ? `The Gemini model "${model}" is not available for this API key. Set GEMINI_MODEL to a model enabled in Google AI Studio, then restart the app.`
          : apiResponse.status === 401 || apiResponse.status === 403
            ? "Gemini could not use this API key. Check that the key is active and has Gemini API access."
            : apiResponse.status === 429
              ? "Gemini is busy or its request quota is reached. Please try again shortly."
              : "Gemini could not answer right now. Please try again later.";
        respond(res, 502, { error: errorMessage });
        return;
      }

      let result;
      try {
        result = await apiResponse.json();
      } catch {
        respond(res, 502, { error: "Gemini returned an unreadable response. Please try again." });
        return;
      }
      const answer = result.candidates
        ?.flatMap((candidate) => candidate.content?.parts || [])
        .map((part) => part.text || "")
        .join("")
        .trim();
      if (!answer) {
        respond(res, 502, { error: "Gemini did not return a text answer. Try asking in a different way." });
        return;
      }
      respond(res, 200, { reply: answer });
    } catch (error) {
      const status = Number.isInteger(error.status) ? error.status : 502;
      if (status === 502) console.error("Gemini chat request could not be completed:", error.message);
      respond(res, status, { error: status === 502 ? "Could not reach Gemini. Check your internet connection and try again." : error.message });
    }
  };
}
