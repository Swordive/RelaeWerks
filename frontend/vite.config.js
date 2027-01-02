import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { readFileSync } from "node:fs";

// Inlines boot.css after Vite has processed index.html. An inline <style> in index.html
// goes through Vite's HTML proxy, which failed the build on Windows.
const inlineBootCss = () => ({
  name: "inline-boot-css",
  transformIndexHtml: {
    order: "post",
    handler(html) {
      const css = readFileSync(new URL("./boot.css", import.meta.url), "utf8");
      return html.replace("<!-- boot-css -->", () => `<style>\n${css}</style>`);
    },
  },
});

// Dev server runs on port 3000 (the port the backend's CORS default allows).
// Requests to /api are proxied to the backend, so no CORS setup is needed in development.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const target = env.VITE_API_PROXY || "http://127.0.0.1:8001"; // docker-compose maps the API to 8001
  return {
    plugins: [react(), inlineBootCss()],
    server: {
      port: 3000, allowedHosts: [".devtunnels.ms"],
      proxy: {
        "/api": {
          target,
          changeOrigin: true,
          timeout: 120_000,
          proxyTimeout: 120_000,
          configure(proxy) {
            proxy.on("error", (error, request) => {
              console.error(`[RelaeWerks API proxy] ${request.method} ${request.url}: ${error.message}`);
            });
          },
        },
      },
    },
  };
});
