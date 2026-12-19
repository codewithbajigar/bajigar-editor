
import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";

import { createChatHandler } from "./server/chat-api.js";
import { createBackgroundImageHandler } from "./server/background-image-api.js";

function localApi() {
  const chatHandler = createChatHandler();
  const backgroundImageHandler = createBackgroundImageHandler();

  return {
    name: "bajigar-local-api",

    configureServer(server) {
      server.middlewares.use("/api/chat", chatHandler);
      server.middlewares.use("/api/background-image", backgroundImageHandler);
    },

    configurePreviewServer(server) {
      server.middlewares.use("/api/chat", chatHandler);
      server.middlewares.use("/api/background-image", backgroundImageHandler);
    },
  };
}

export default defineConfig({
  base: "/bajigar-editor/",
  plugins: [tailwindcss(), localApi()],
});
