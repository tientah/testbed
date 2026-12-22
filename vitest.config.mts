import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const r = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      "@": r("./src"),
      // "server-only" ném lỗi khi chạy ngoài React Server Components → thay bằng module rỗng khi test
      "server-only": r("./tests/setup/empty.ts"),
      "next/cache": r("./tests/setup/next-cache.ts"),
    },
  },
  test: {
    environment: "node",
    include: ["tests/unit/**/*.test.ts", "tests/integration/**/*.test.ts"],
    env: { DATABASE_URL: "file:./prisma/test.db", NODE_ENV: "test", AUTH_SECRET: "test-secret-test-secret-test-secret-00" },
    globalSetup: ["./tests/setup/global-setup.ts"],
    // Test tích hợp dùng chung một file SQLite → chạy tuần tự
    fileParallelism: false,
  },
});
