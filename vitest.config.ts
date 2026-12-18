import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
import { TEST_DATABASE_URL } from "./src/test/config";

const src = (path: string) => fileURLToPath(new URL(`./src/${path}`, import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      "@": src(""),
      "server-only": src("test/empty.ts"),
    },
  },
  test: {
    environment: "node",
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          include: ["src/**/*.test.ts"],
          exclude: ["src/**/*.db.test.ts"],
        },
      },
      {
        // Tes integrasi ke MySQL (database mymoney_test). Butuh `npm run db:up`.
        extends: true,
        test: {
          name: "db",
          include: ["src/**/*.db.test.ts"],
          env: { DATABASE_URL: TEST_DATABASE_URL },
          globalSetup: ["src/test/global-setup.ts"],
          setupFiles: ["src/test/db-setup.ts"],
          // Semua file tes memakai database yang sama, jadi jalankan berurutan.
          fileParallelism: false,
        },
      },
    ],
  },
});
