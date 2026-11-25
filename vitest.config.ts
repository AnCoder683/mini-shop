import { defineConfig } from "vitest/config";

// Nạp .env.test TRƯỚC: loadEnvFile không ghi đè biến đã có,
// nên sau này .env (DB dev) không thể chen vào lúc chạy test
process.loadEnvFile(".env.test");

export default defineConfig({
  test: {
    globalSetup: "./tests/global-setup.ts",
  },
});
