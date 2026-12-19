
import { createServer } from "node:http";
import { createChatHandler } from "./chat-api.js";

const PORT = process.env.PORT || 3000;

const allowedOrigins = [
  "https://codewithbajigar.github.io",
  "http://localhost:5173"
];

const chatHandler = createChatHandler();

const server = createServer(async (req, res) => {
  const origin = req.headers.origin;
  const pathname = new URL(req.url, "http://localhost").pathname;

  if (origin && !allowedOrigins.includes(origin)) {
    res.writeHead(403);
    res.end("Origin not allowed");
    return;
  }

  if (origin) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
  }

  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }

  if (pathname === "/health" && req.method === "GET") {
    res.writeHead(200, {
      "Content-Type": "application/json"
    });

    res.end(JSON.stringify({
      status: "Backend is running"
    }));

    return;
  }

  if (pathname === "/api/chat" && req.method === "POST") {
    await chatHandler(req, res);
    return;
  }

  res.writeHead(404);
  res.end("Not Found");
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`BAJIGAR backend running on port ${PORT}`);
});
