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

export const loginSchema = z.object({
  // Chuẩn hoá giống lúc đăng ký, nếu không "A@Test.com" sẽ không tìm thấy "a@test.com"
  email: z.string().trim().toLowerCase().pipe(z.email()),
  // Không kiểm tra min 8 ở đây: sai thì để so mật khẩu trả 401. max 72 để không bcrypt chuỗi khổng lồ
  password: z.string().min(1).max(72),
});

export type LoginInput = z.infer<typeof loginSchema>;
