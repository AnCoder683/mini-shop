import bcrypt from "bcryptjs";

// 10 vòng: đủ chậm để đoán mật khẩu tốn công, đủ nhanh cho đăng nhập (~100ms)
const SALT_ROUNDS = 10;

export function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, SALT_ROUNDS);
}

// bcrypt tự đọc salt nằm sẵn trong hash rồi băm lại mật khẩu nhập vào để so sánh
export function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}
