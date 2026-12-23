import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// In development the API runs on port 8000 (uvicorn); in production VITE_API_BASE_URL points to the API project.
const API = process.env.API_PROXY ?? "http://127.0.0.1:8000";

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy: { "/api": API } },
  preview: { proxy: { "/api": API } },
});
