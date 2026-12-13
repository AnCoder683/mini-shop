import { existsSync } from "node:fs";
import { defineConfig } from "vitest/config";

// Nạp .env.test TRƯỚC: loadEnvFile không ghi đè biến đã có,
// nên sau này .env (DB dev) không thể chen vào lúc chạy test.
// Trên CI không có file này (bị gitignore): biến lấy từ `env:` trong workflow.
if (existsSync(".env.test")) {
  process.loadEnvFile(".env.test");
}

export default defineConfig({
  test: {
    globalSetup: "./tests/global-setup.ts",
    // Các file test dùng chung 1 DB test và đều xoá bảng trong beforeEach
    // → chạy lần lượt từng file, không để file này xoá dữ liệu file kia đang dùng
    fileParallelism: false,
  },
});
