import type { NextFunction, Request, Response } from "express";
import { z } from "zod";
import { HttpError } from "../lib/http-error";

// Middleware lỗi: Express nhận ra nhờ đủ 4 tham số (kể cả next không dùng), phải app.use sau mọi route.
// Nơi DUY NHẤT tạo JSON lỗi: { success: false, code, message, errors? }
export function errorHandler(error: unknown, req: Request, res: Response, next: NextFunction) {
  if (error instanceof HttpError) {
    return res.status(error.status).json({ success: false, code: error.code, message: error.message });
  }
  // validate() (body) hoặc controller (params) gọi schema.parse(), sai thì ném ZodError: liệt kê lỗi từng field
  if (error instanceof z.ZodError) {
    const errors = error.issues.map((issue) => ({
      field: issue.path.map(String).join("."),
      message: issue.message,
    }));
    return res.status(400).json({ success: false, code: "VALIDATION_ERROR", message: "Invalid request data", errors });
  }
  // express.json() ném SyntaxError khi body không phải JSON hợp lệ: lỗi của client, không phải 500
  if (error instanceof SyntaxError) {
    return res.status(400).json({ success: false, code: "INVALID_JSON", message: "Invalid JSON body" });
  }
  // Lỗi không lường trước: chỉ log ở server, không lộ chi tiết cho client
  console.error(error);
  return res.status(500).json({ success: false, code: "INTERNAL_ERROR", message: "Internal server error" });
}
