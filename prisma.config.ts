import { existsSync } from "node:fs";
import { defineConfig } from "prisma/config";

// Prisma 7 không tự đọc .env; Node 22 có sẵn hàm này.
// Trên CI không có file này (bị gitignore): biến lấy từ `env:` trong workflow.
if (existsSync(".env")) {
  process.loadEnvFile();
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: process.env.DATABASE_URL,
  },
});
