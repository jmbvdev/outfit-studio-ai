import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [
    react(),
    {
      name: "vesti-release",
      apply: "build",
      transformIndexHtml() {
        return [
          {
            tag: "meta",
            attrs: { name: "vesti-release", content: crypto.randomUUID() },
          },
        ];
      },
    },
  ],
});
