import { createHash, randomBytes } from "node:crypto";
import jwt from "jsonwebtoken";
import type { Role } from "../generated/prisma/enums";

export const ACCESS_TOKEN_EXPIRES_IN = "15m";
export const REFRESH_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 ngày

// Thiếu secret thì dừng ngay lúc khởi động, không đợi tới lúc có người đăng nhập mới lỗi 500
const accessSecret = process.env.JWT_ACCESS_SECRET;
if (!accessSecret) {
  throw new Error("JWT_ACCESS_SECRET is not set");
}

// Access token = JWT: server ký, ai sửa nội dung thì chữ ký sai. Không lưu DB.
// sub (subject) = id người dùng, là tên field chuẩn của JWT
export function signAccessToken(userId: number, role: Role): string {
  return jwt.sign({ sub: String(userId), role }, accessSecret!, { expiresIn: ACCESS_TOKEN_EXPIRES_IN });
}

// Kiểm tra chữ ký + hạn (exp). Sai/hết hạn → jwt.verify ném lỗi, middleware authenticate bắt và trả 401.
// algorithms: chỉ nhận HS256, không cho token tự khai thuật toán khác (vd "none" = không chữ ký)
export function verifyAccessToken(token: string): { id: number; role: Role } {
  const payload = jwt.verify(token, accessSecret!, { algorithms: ["HS256"] });
  if (typeof payload === "string" || typeof payload.sub !== "string" || typeof payload.role !== "string") {
    throw new Error("Invalid access token payload");
  }
  return { id: Number(payload.sub), role: payload.role as Role };
}

// Refresh token = chuỗi ngẫu nhiên 32 byte (như số thẻ giữ xe), ý nghĩa nằm ở dòng trong DB
export function generateRefreshToken(): string {
  return randomBytes(32).toString("hex");
}

// DB chỉ lưu hash. SHA-256 cùng input luôn ra cùng kết quả → tìm lại được bằng where { tokenHash }
export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
