import type { NextFunction, Request, Response } from "express";
import type { z } from "zod";

// Kiểm tra req.body theo schema. Sai → parse() ném ZodError, next() không chạy
// → nhảy tới errorHandler (middlewares/error-handler.ts) → trả 400 VALIDATION_ERROR.
// Gán lại req.body: Zod bỏ các field lạ (vd client tự gửi "role": "ADMIN")
export function validate(schema: z.ZodType) {
  return (req: Request, res: Response, next: NextFunction) => {
    req.body = schema.parse(req.body);
    next();
  };
}
