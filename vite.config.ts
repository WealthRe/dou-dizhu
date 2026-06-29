import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  base: "/doudizhu/",
  plugins: [react()],
  server: {
    proxy: {
      "/doudizhu/api": {
        target: "http://127.0.0.1:18793",
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/doudizhu\/api/, "/api")
      }
    }
  }
});
