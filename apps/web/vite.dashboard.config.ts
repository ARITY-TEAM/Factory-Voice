import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath, URL } from "node:url";

export default defineConfig({
  plugins: [
    react(),
    {
      name: "dashboard-root-entry",
      configureServer(server) {
        server.middlewares.use((request, _response, next) => {
          const pathname = new URL(request.url ?? "/", "http://localhost")
            .pathname
            .toLowerCase();
          const publicReportingPaths = new Set([
            "/index.html",
            "/report",
            "/track",
            "/support",
            "/about",
            "/contact",
            "/how",
            "/how-it-works",
            "/faqs",
            "/faq",
          ]);
          if (publicReportingPaths.has(pathname)) {
            _response.statusCode = 404;
            _response.end("Not found");
            return;
          }
          if (pathname === "/") request.url = "/dashboard.html";
          next();
        });
      },
    },
  ],
  envDir: fileURLToPath(new URL("../..", import.meta.url)),
  server: {
    host: "127.0.0.1",
    port: 5174,
    strictPort: true,
    watch: {
      ignored: ["**/dist/**", "**/dist-dashboard/**"],
    },
  },
  build: {
    outDir: "dist-dashboard",
    rollupOptions: {
      input: {
        index: fileURLToPath(new URL("./dashboard.html", import.meta.url)),
      },
    },
  },
});
