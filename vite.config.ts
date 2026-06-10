import path from "path";
import { fileURLToPath } from "url";
import { defineConfig } from "@lovable.dev/vite-tanstack-config";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  vite: {
    server: {
      proxy: {
        "/api": {
          target: "http://localhost:4000",
          changeOrigin: true,
          secure: false,
        },
      },
    },
    optimizeDeps: {
      include: ["use-sync-external-store/shim/with-selector"],
    },
    resolve: {
      alias: {
        "use-sync-external-store/shim/with-selector": path.resolve(
          __dirname,
          "node_modules/use-sync-external-store/cjs/use-sync-external-store-shim/with-selector.development.js"
        ),
      },
    },
  },
});
