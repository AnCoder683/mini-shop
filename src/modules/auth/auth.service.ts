import { prisma } from "../../db";
import { Prisma } from "../../generated/prisma/client";
import { HttpError } from "../../lib/http-error";
import { hashPassword, verifyPassword } from "../../lib/password";
import { generateRefreshToken, hashToken, REFRESH_TOKEN_TTL_MS, signAccessToken } from "../../lib/token";
import type { LoginInput, RegisterInput } from "./auth.schema";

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

export async function login(input: LoginInput) {
  const user = await prisma.user.findUnique({ where: { email: input.email } });

  // Sai email hay sai mật khẩu đều trả CÙNG một lỗi: không cho người lạ dò email nào đã đăng ký
  if (!user) {
    throw new HttpError(401, "INVALID_CREDENTIALS", "Email or password is incorrect");
  }
  const passwordOk = await verifyPassword(input.password, user.passwordHash);
  if (!passwordOk) {
    throw new HttpError(401, "INVALID_CREDENTIALS", "Email or password is incorrect");
  }

  const accessToken = signAccessToken(user.id, user.role);

  // Token gốc chỉ trả về để gửi qua cookie; DB chỉ giữ hash
  const refreshToken = generateRefreshToken();
  const refreshExpiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_MS);
  await prisma.refreshToken.create({
    data: { tokenHash: hashToken(refreshToken), userId: user.id, expiresAt: refreshExpiresAt },
  });

  return {
    accessToken,
    refreshToken,
    refreshExpiresAt,
    user: { id: user.id, email: user.email, name: user.name, role: user.role },
  };
}
