import { prisma } from "../../db";
import { Prisma } from "../../generated/prisma/client";
import { HttpError } from "../../lib/http-error";
import { hashPassword } from "../../lib/password";
import type { RegisterInput } from "./auth.schema";

// Service: nghiệp vụ + DB, không đụng req/res; lỗi nghiệp vụ thì throw HttpError
export async function register(input: RegisterInput) {
  const passwordHash = await hashPassword(input.password);
  try {
    return await prisma.user.create({
      data: { email: input.email, name: input.name, passwordHash },
      // Chỉ trả các cột an toàn, không bao giờ lộ passwordHash
      select: { id: true, email: true, name: true, role: true },
    });
  } catch (error) {
    // P2002 = vi phạm unique (email đã tồn tại), DB chặn kể cả khi 2 request đến cùng lúc
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new HttpError(409, "EMAIL_TAKEN", "Email already registered");
    }
    throw error;
  }
}
