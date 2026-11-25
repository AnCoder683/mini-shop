import type { Request, Response } from "express";
import type { RegisterInput } from "./auth.schema";
import * as authService from "./auth.service";

// Controller: body đã được middleware validate kiểm tra; gọi service, trả { success, data }.
// Lỗi từ service chạy tới errorHandler (middlewares/error-handler.ts)
export async function register(req: Request, res: Response) {
  const user = await authService.register(req.body as RegisterInput);
  return res.status(201).json({ success: true, data: user });
}
