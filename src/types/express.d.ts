import type { Role } from "../generated/prisma/enums";

// Bổ sung field `user` vào kiểu Request của Express cho cả project (declaration merging).
// Chỉ ảnh hưởng TypeScript, không đổi gì lúc chạy. Có dấu ? vì route không qua authenticate thì không có.
// Gán giá trị ở middlewares/auth.ts (authenticate)
declare global {
  namespace Express {
    interface Request {
      user?: { id: number; role: Role };
    }
  }
}

// Có import/export thì file là module, `declare global` mới hợp lệ
export {};
