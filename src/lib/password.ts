import bcrypt from "bcryptjs";

// 10 vòng: đủ chậm để đoán mật khẩu tốn công, đủ nhanh cho đăng nhập (~100ms)
const SALT_ROUNDS = 10;

export function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, SALT_ROUNDS);
}
