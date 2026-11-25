import { z } from "zod";

export const registerSchema = z.object({
  // trim + lowercase TRƯỚC khi kiểm tra/lưu: "A@Test.com " và "a@test.com" là một người → unique chặn được
  email: z.string().trim().toLowerCase().pipe(z.email()),
  name: z.string().trim().min(1).max(100),
  // max 72: bcrypt chỉ dùng 72 byte đầu, dài hơn sẽ bị cắt mà không báo
  password: z.string().min(8).max(72),
});

// Kiểu TypeScript suy ra từ schema, không phải khai báo lần hai
export type RegisterInput = z.infer<typeof registerSchema>;
