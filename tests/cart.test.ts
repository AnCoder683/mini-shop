import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { app } from "../src/app";
import { prisma } from "../src/db";

// Xoá theo thứ tự khoá ngoại: bảng "con" trước bảng "cha" (giống orders.test.ts)
beforeEach(async () => {
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.cartItem.deleteMany();
  await prisma.product.deleteMany();
  await prisma.refreshToken.deleteMany();
  await prisma.user.deleteMany();
});

afterAll(async () => {
  await prisma.$disconnect();
});

// Đăng ký + đăng nhập qua API để có access token thật
async function registerAndLogin(email: string) {
  await request(app)
    .post("/auth/register")
    .send({ email, name: "Tester", password: "password123" })
    .expect(201);
  const res = await request(app).post("/auth/login").send({ email, password: "password123" }).expect(200);
  const user = await prisma.user.findUniqueOrThrow({ where: { email } });
  return { userId: user.id, token: res.body.data.accessToken as string };
}

// Sản phẩm tạo thẳng bằng prisma: test này kiểm tra /cart, không kiểm tra /admin/products
async function createProduct(sku: string, name: string, price: number, stock: number) {
  return prisma.product.create({ data: { sku, name, price, stock } });
}

describe("POST /cart/items", () => {
  // upsert + increment: thêm cùng món 2 lần → 1 dòng, số lượng cộng dồn (không ghi đè)
  it("adds the same product twice into one row with summed quantity", async () => {
    const { userId, token } = await registerAndLogin("buyer@test.com");
    const tea = await createProduct("TEA", "Trà xanh", 30000, 10);

    await request(app)
      .post("/cart/items")
      .set("Authorization", `Bearer ${token}`)
      .send({ productId: tea.id, quantity: 3 })
      .expect(200);
    const res = await request(app)
      .post("/cart/items")
      .set("Authorization", `Bearer ${token}`)
      .send({ productId: tea.id, quantity: 2 });

    expect(res.status).toBe(200);
    expect(res.body.data.quantity).toBe(5);

    // DB: đúng 1 dòng cho cặp (user, sản phẩm), quantity 5
    const rows = await prisma.cartItem.findMany({ where: { userId } });
    expect(rows).toHaveLength(1);
    expect(rows[0].quantity).toBe(5);

    // GET /cart tính tiền theo giá hiện tại: 5 × 30.000
    const cart = await request(app).get("/cart").set("Authorization", `Bearer ${token}`).expect(200);
    expect(cart.body.data.total).toBe(150000);
  });

  // Kiểm tra kho tính cả số ĐÃ có trong giỏ: giỏ 3 + thêm 3 = 6 > kho 5 → 409, giỏ giữ nguyên 3
  it("returns 409 when cart quantity would exceed stock and leaves the cart unchanged", async () => {
    const { userId, token } = await registerAndLogin("buyer@test.com");
    const tea = await createProduct("TEA", "Trà xanh", 30000, 5);

    await request(app)
      .post("/cart/items")
      .set("Authorization", `Bearer ${token}`)
      .send({ productId: tea.id, quantity: 3 })
      .expect(200);
    const res = await request(app)
      .post("/cart/items")
      .set("Authorization", `Bearer ${token}`)
      .send({ productId: tea.id, quantity: 3 });

    expect(res.status).toBe(409);
    expect(res.body).toMatchObject({ success: false, code: "INSUFFICIENT_STOCK" });

    const item = await prisma.cartItem.findUniqueOrThrow({
      where: { userId_productId: { userId, productId: tea.id } },
    });
    expect(item.quantity).toBe(3);
  });
});

describe("cart ownership", () => {
  // userId lấy từ token: B gửi đúng productId mà A có trong giỏ → vẫn chỉ tìm trong giỏ của B → 404.
  // 404 chứ không 403: không cho B biết món đó có nằm trong giỏ ai khác hay không
  it("does not let user B update or delete items in user A's cart", async () => {
    const alice = await registerAndLogin("alice@test.com");
    const bob = await registerAndLogin("bob@test.com");
    const tea = await createProduct("TEA", "Trà xanh", 30000, 10);
    await prisma.cartItem.create({ data: { userId: alice.userId, productId: tea.id, quantity: 2 } });

    const patchRes = await request(app)
      .patch(`/cart/items/${tea.id}`)
      .set("Authorization", `Bearer ${bob.token}`)
      .send({ quantity: 9 });
    expect(patchRes.status).toBe(404);
    expect(patchRes.body).toMatchObject({ success: false, code: "CART_ITEM_NOT_FOUND" });

    const deleteRes = await request(app)
      .delete(`/cart/items/${tea.id}`)
      .set("Authorization", `Bearer ${bob.token}`);
    expect(deleteRes.status).toBe(404);
    expect(deleteRes.body).toMatchObject({ success: false, code: "CART_ITEM_NOT_FOUND" });

    // Giỏ của A không bị đụng tới
    const aliceItem = await prisma.cartItem.findUniqueOrThrow({
      where: { userId_productId: { userId: alice.userId, productId: tea.id } },
    });
    expect(aliceItem.quantity).toBe(2);
  });
});
