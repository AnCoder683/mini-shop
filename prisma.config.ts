import { defineConfig } from "prisma/config";

// Prisma 7 không tự đọc .env; Node 22 có sẵn hàm này
process.loadEnvFile();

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
