import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  root: "web",
  publicDir: "../public",
  plugins: [react(), tailwindcss()],
  server: {
    host: "0.0.0.0",
    port: 43123,
    proxy: { "/api": "http://127.0.0.1:43124" },
    fs: { allow: [".."] },
  },
  build: { outDir: "../web-dist", emptyOutDir: true },
});
