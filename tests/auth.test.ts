import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { app } from "../src/app";
import { prisma } from "../src/db";

// Chạy trên DB test (.env.test, global-setup chặn nếu tên DB không kết thúc bằng _test)
// Xoá sạch trước MỖI test: test nào cũng bắt đầu từ DB rỗng, không phụ thuộc test chạy trước.
// Xoá theo thứ tự khoá ngoại: bảng "con" trước bảng "cha".
// Order→User là Restrict nên còn đơn (do orders.test để lại) thì không xoá được User
beforeEach(async () => {
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.cartItem.deleteMany();
  await prisma.refreshToken.deleteMany();
  await prisma.user.deleteMany();
});

// Đóng pool kết nối, nếu không Vitest có thể treo chờ kết nối mở
afterAll(async () => {
  await prisma.$disconnect();
});

const validUser = { email: "alice@test.com", name: "Alice", password: "password123" };

describe("POST /auth/register", () => {
  it("creates a user, normalizes email and never returns the password hash", async () => {
    const res = await request(app)
      .post("/auth/register")
      .send({ ...validUser, email: "  Alice@Test.COM " });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.email).toBe("alice@test.com");
    expect(res.body.data.role).toBe("USER");
    expect(res.body.data).not.toHaveProperty("passwordHash");

    // Kiểm tra cả DB: lưu hash chứ không lưu mật khẩu gốc
    const user = await prisma.user.findUnique({ where: { email: "alice@test.com" } });
    expect(user).not.toBeNull();
    expect(user!.passwordHash).not.toBe(validUser.password);
  });

  it("returns 409 when the email is already registered (case-insensitive)", async () => {
    await request(app).post("/auth/register").send(validUser).expect(201);

    const res = await request(app)
      .post("/auth/register")
      .send({ ...validUser, email: "ALICE@test.com" });

    expect(res.status).toBe(409);
    expect(res.body).toMatchObject({ success: false, code: "EMAIL_TAKEN" });
    expect(await prisma.user.count()).toBe(1);
  });
});

describe("POST /auth/login", () => {
  it("returns 401 and no refresh cookie when the password is wrong", async () => {
    // Đăng ký TRƯỚC: email phải tồn tại thì mới thật sự đi tới bước so mật khẩu
    await request(app).post("/auth/register").send(validUser).expect(201);

    const res = await request(app)
      .post("/auth/login")
      .send({ email: validUser.email, password: "wrong-password" });

    expect(res.status).toBe(401);
    expect(res.body).toMatchObject({ success: false, code: "INVALID_CREDENTIALS" });
    expect(res.headers["set-cookie"]).toBeUndefined();
    expect(await prisma.refreshToken.count()).toBe(0);
  });
});
