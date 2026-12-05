import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath, URL } from "node:url";

export default defineConfig({
  plugins: [
    react(),
    {
      name: "public-reporting-only",
      configureServer(server) {
        server.middlewares.use((request, response, next) => {
          const pathname = new URL(request.url ?? "/", "http://localhost")
            .pathname
            .toLowerCase();
          if (
            pathname === "/dashboard.html" ||
            pathname === "/applystaff" ||
            pathname.startsWith("/applystaff/") ||
            pathname === "/activate"
          ) {
            response.statusCode = 404;
            response.end("Not found");
            return;
          }
          next();
        });
      },
    },
  ],
  envDir: fileURLToPath(new URL("../..", import.meta.url)),
  server: {
    host: "127.0.0.1",
    port: 5173,
    strictPort: true,
    watch: {
      ignored: ["**/dist/**", "**/dist-dashboard/**"],
    },
  },
  build: {
    outDir: "dist",
  },
});
