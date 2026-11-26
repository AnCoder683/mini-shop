import type { CookieOptions, Request, Response } from "express";
import type { LoginInput, RegisterInput } from "./auth.schema";
import * as authService from "./auth.service";

// Controller: body đã được middleware validate kiểm tra; gọi service, trả { success, data }.
// Lỗi từ service chạy tới errorHandler (middlewares/error-handler.ts)
export async function register(req: Request, res: Response) {
  const user = await authService.register(req.body as RegisterInput);
  return res.status(201).json({ success: true, data: user });
}

// Cookie refresh token:
// - httpOnly: JavaScript trên trang không đọc được → bị XSS cũng không lấy được token
// - sameSite lax: trang web khác không tự gửi kèm cookie khi POST sang đây
// - secure: chỉ gửi qua HTTPS (bật khi production; localhost là http nên tắt)
// - path /auth: trình duyệt chỉ gửi cookie tới /auth/... (refresh, logout), không gửi kèm mọi request
// Dùng chung cho res.cookie và res.clearCookie: khác path/sameSite thì trình duyệt KHÔNG xoá cookie cũ
export const REFRESH_COOKIE_NAME = "refreshToken";
const refreshCookieOptions: CookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
  path: "/auth",
};

export async function login(req: Request, res: Response) {
  const result = await authService.login(req.body as LoginInput);

  res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, {
    ...refreshCookieOptions,
    expires: result.refreshExpiresAt,
  });

  // Refresh token KHÔNG nằm trong body, chỉ ở cookie
  return res.status(200).json({ success: true, data: { accessToken: result.accessToken, user: result.user } });
}

export async function refresh(req: Request, res: Response) {
  const result = await authService.refresh(req.cookies[REFRESH_COOKIE_NAME]);
  return res.status(200).json({ success: true, data: { accessToken: result.accessToken } });
}

export async function logout(req: Request, res: Response) {
  await authService.logout(req.cookies[REFRESH_COOKIE_NAME]);
  res.clearCookie(REFRESH_COOKIE_NAME, refreshCookieOptions);
  return res.status(200).json({ success: true, data: null });
}
