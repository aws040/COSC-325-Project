import { fileURLToPath, URL } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  // Your folder is called "Public" (capital P); tell Vite so it serves it.
  publicDir: "Public",
  resolve: {
    // "@/Components/..." means "src/Components/..."
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  server: {
    allowedHosts: [
      'aws040.local',
      'localhost',
      '10.103.14.7'
    ],
    port: 5173,
    // The browser calls /api/... on this server and Vite forwards it to the Python
    // backend, so there are no CORS problems in development.
    proxy: { "/api": { target: "http://127.0.0.1:8000", changeOrigin: true } },
  },
});
