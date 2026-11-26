import { prisma } from "../../db";
import { HttpError } from "../../lib/http-error";

// Đọc lại từ DB thay vì trả thẳng nội dung token: name/email có thể đã đổi sau khi token được cấp
export async function getMe(userId: number) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, name: true, role: true, createdAt: true },
  });
  // Token còn hạn nhưng tài khoản đã bị xoá: coi như chưa đăng nhập
  if (!user) {
    throw new HttpError(401, "UNAUTHORIZED", "Missing or invalid access token");
  }
  return user;
}
