import { prisma } from "../src/db";
import { hashPassword } from "../src/lib/password";

async function main() {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) {
    throw new Error("Set ADMIN_EMAIL and ADMIN_PASSWORD in .env");
  }

  // upsert: chưa có email này thì tạo, có rồi thì giữ nguyên → chạy nhiều lần vẫn 1 admin
  await prisma.user.upsert({
    where: { email },
    update: {},
    create: { email, name: "Admin", passwordHash: await hashPassword(password), role: "ADMIN" },
  });

  const adminCount = await prisma.user.count({ where: { role: "ADMIN" } });
  console.log(`Seed done. Admins in DB: ${adminCount}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
