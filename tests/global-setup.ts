import { execSync } from "node:child_process";

// Chạy 1 lần trước toàn bộ test
export default function setup() {
  const url = process.env.DATABASE_URL ?? "";
  if (!url.endsWith("_test")) {
    throw new Error("DATABASE_URL must point to a *_test database");
  }

  // Áp các migration có sẵn vào DB test (không reset, không hỏi)
  execSync("npx prisma migrate deploy", { stdio: "inherit" });
}
