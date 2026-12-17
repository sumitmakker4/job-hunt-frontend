import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// The dev server sends /api to the backend. Default: the backend on this machine.
// Point it elsewhere with API_PROXY_TARGET (shell or frontend/.env.local).
const fileEnv = loadEnv("development", process.cwd(), "API_");
const API_TARGET = process.env.API_PROXY_TARGET || fileEnv.API_PROXY_TARGET || "http://localhost:8010";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: true,
    port: 5180,
    strictPort: true,
    proxy: { "/api": { target: API_TARGET, changeOrigin: true } },
  },
});
