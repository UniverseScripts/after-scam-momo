import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// The API runs on 127.0.0.1:8000. The dev server proxies /api to it, so the browser only ever talks to
// one origin and the API needs no CORS. Keep paths without trailing slashes (FastAPI would redirect).
const api = { "/api": { target: "http://127.0.0.1:8000" } };

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { host: "127.0.0.1", port: 5173, strictPort: true, proxy: api },
  preview: { host: "127.0.0.1", port: 4173, strictPort: true, proxy: api },
});
