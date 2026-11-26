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

// Không có / không tìm thấy / hết hạn: cùng một lỗi, client chỉ cần biết "đăng nhập lại"
function invalidRefreshToken() {
  return new HttpError(401, "INVALID_REFRESH_TOKEN", "Refresh token is invalid or expired");
}

export async function refresh(refreshToken: string | undefined) {
  if (!refreshToken) {
    throw invalidRefreshToken();
  }

  // Hash token client gửi rồi tìm trong DB (DB chỉ có hash)
  const tokenHash = hashToken(refreshToken);
  const stored = await prisma.refreshToken.findUnique({
    where: { tokenHash },
    include: { user: true },
  });
  if (!stored) {
    throw invalidRefreshToken();
  }

  // Cookie hết hạn thì trình duyệt tự bỏ, nhưng client khác (curl, app) vẫn gửi được → server phải tự kiểm tra
  if (stored.expiresAt < new Date()) {
    await prisma.refreshToken.delete({ where: { id: stored.id } });
    throw invalidRefreshToken();
  }

  // Lấy role HIỆN TẠI trong DB: nếu admin vừa bị hạ quyền, access token mới sẽ phản ánh ngay
  return { accessToken: signAccessToken(stored.user.id, stored.user.role) };
}

export async function logout(refreshToken: string | undefined) {
  if (!refreshToken) {
    return;
  }
  // deleteMany chứ không phải delete: không có dòng nào thì xoá 0 dòng, không ném lỗi
  // → logout 2 lần vẫn thành công
  await prisma.refreshToken.deleteMany({ where: { tokenHash: hashToken(refreshToken) } });
}
