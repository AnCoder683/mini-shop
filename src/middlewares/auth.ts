import type { NextFunction, Request, Response } from "express";
import type { Role } from "../generated/prisma/enums";
import { HttpError } from "../lib/http-error";
import { verifyAccessToken } from "../lib/token";

// 401 = "bạn là ai?" (chưa đăng nhập / token sai / hết hạn) → frontend thử refresh rồi gọi lại.
// Thiếu header, sai định dạng, sai chữ ký, hết hạn: cùng một lỗi
function unauthorized() {
  return new HttpError(401, "UNAUTHORIZED", "Missing or invalid access token");
}

// Đọc "Authorization: Bearer <token>", kiểm tra token, gán req.user = { id, role }
export function authenticate(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    throw unauthorized();
  }
  const token = header.slice("Bearer ".length).trim();
  if (!token) {
    throw unauthorized();
  }

  try {
    req.user = verifyAccessToken(token);
  } catch {
    // Lỗi từ jwt (hết hạn, sai chữ ký...) đổi thành 401, không để rơi xuống 500
    throw unauthorized();
  }
  next();
}

// 403 = "biết bạn là ai, nhưng bạn không được làm việc này". Phải đặt SAU authenticate.
// Role lấy từ token (server ký) chứ không từ body client gửi
export function authorize(role: Role) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      throw unauthorized();
    }
    if (req.user.role !== role) {
      throw new HttpError(403, "FORBIDDEN", "You do not have permission");
    }
    next();
  };
}
