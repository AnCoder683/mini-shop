import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { app } from "../src/app";
import { prisma } from "../src/db";

// Xoá theo thứ tự khoá ngoại: bảng "con" trước bảng "cha"
// (OrderItem→Product và Order→User là Restrict, còn dòng con thì không xoá được cha)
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

// Đăng ký + đăng nhập qua API để có access token thật (đi qua authenticate như client thật)
async function registerAndLogin(email: string) {
  await request(app)
    .post("/auth/register")
    .send({ email, name: "Tester", password: "password123" })
    .expect(201);
  const res = await request(app).post("/auth/login").send({ email, password: "password123" }).expect(200);
  const user = await prisma.user.findUniqueOrThrow({ where: { email } });
  return { userId: user.id, token: res.body.data.accessToken as string };
}

// Sản phẩm + giỏ tạo thẳng bằng prisma: test này kiểm tra /orders, không kiểm tra /cart
async function createProduct(sku: string, name: string, price: number, stock: number) {
  return prisma.product.create({ data: { sku, name, price, stock } });
}

describe("POST /orders", () => {
  it("creates the order, decrements stock and empties the cart", async () => {
    const { userId, token } = await registerAndLogin("buyer@test.com");
    const tea = await createProduct("TEA", "Trà xanh", 30000, 10);
    const coffee = await createProduct("COFFEE", "Cà phê sữa", 20000, 5);
    await prisma.cartItem.create({ data: { userId, productId: tea.id, quantity: 2 } });
    await prisma.cartItem.create({ data: { userId, productId: coffee.id, quantity: 1 } });

    const res = await request(app).post("/orders").set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe("PENDING");
    expect(res.body.data.total).toBe(80000);
    expect(res.body.data.items).toHaveLength(2);

    // Kiểm tra DB: kho bị trừ đúng, giỏ rỗng
    const teaAfter = await prisma.product.findUniqueOrThrow({ where: { id: tea.id } });
    const coffeeAfter = await prisma.product.findUniqueOrThrow({ where: { id: coffee.id } });
    expect(teaAfter.stock).toBe(8);
    expect(coffeeAfter.stock).toBe(4);
    expect(await prisma.cartItem.count({ where: { userId } })).toBe(0);
  });

  // 4.3 + 4.4: Trà xanh đứng trước trong giỏ → bị trừ kho TRƯỚC (10 → 8) trong transaction,
  // tới Cà phê thì hết hàng → throw → rollback. Nếu rollback đúng, Trà xanh phải quay về 10.
  it("returns 409 when one item is out of stock and rolls back everything", async () => {
    const { userId, token } = await registerAndLogin("buyer@test.com");
    const tea = await createProduct("TEA", "Trà xanh", 30000, 10);
    const coffee = await createProduct("COFFEE", "Cà phê sữa", 20000, 0);
    await prisma.cartItem.create({ data: { userId, productId: tea.id, quantity: 2 } });
    await prisma.cartItem.create({ data: { userId, productId: coffee.id, quantity: 1 } });

    const res = await request(app).post("/orders").set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(409);
    expect(res.body).toMatchObject({ success: false, code: "INSUFFICIENT_STOCK" });
    expect(res.body.message).toContain("Cà phê sữa");

    // DB như chưa đặt: không có đơn, kho không đổi, giỏ còn nguyên
    expect(await prisma.order.count()).toBe(0);
    expect(await prisma.orderItem.count()).toBe(0);
    const teaAfter = await prisma.product.findUniqueOrThrow({ where: { id: tea.id } });
    const coffeeAfter = await prisma.product.findUniqueOrThrow({ where: { id: coffee.id } });
    expect(teaAfter.stock).toBe(10);
    expect(coffeeAfter.stock).toBe(0);
    expect(await prisma.cartItem.count({ where: { userId } })).toBe(2);
  });

  // Biên: kho BẰNG ĐÚNG số trong giỏ vẫn mua được (gte, không phải gt), kho về 0 chứ không âm
  it("allows buying exactly the remaining stock", async () => {
    const { userId, token } = await registerAndLogin("buyer@test.com");
    const tea = await createProduct("TEA", "Trà xanh", 30000, 2);
    await prisma.cartItem.create({ data: { userId, productId: tea.id, quantity: 2 } });

    const res = await request(app).post("/orders").set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(201);
    const teaAfter = await prisma.product.findUniqueOrThrow({ where: { id: tea.id } });
    expect(teaAfter.stock).toBe(0);
  });

  // 4.5: kho còn 1, 2 user cùng đặt 1 món cùng lúc → chỉ 1 người mua được, kho không âm
  it("lets only one of two concurrent orders take the last item", async () => {
    const alice = await registerAndLogin("alice@test.com");
    const bob = await registerAndLogin("bob@test.com");
    const tea = await createProduct("TEA", "Trà xanh", 30000, 1);
    await prisma.cartItem.create({ data: { userId: alice.userId, productId: tea.id, quantity: 1 } });
    await prisma.cartItem.create({ data: { userId: bob.userId, productId: tea.id, quantity: 1 } });

    // Promise.all gửi 2 request đi luôn, không chờ cái đầu xong mới gửi cái sau
    const [resAlice, resBob] = await Promise.all([
      request(app).post("/orders").set("Authorization", `Bearer ${alice.token}`),
      request(app).post("/orders").set("Authorization", `Bearer ${bob.token}`),
    ]);

    // Không biết ai thắng → sắp xếp status rồi so: đúng 1 × 201 và 1 × 409
    const statuses = [resAlice.status, resBob.status].sort();
    expect(statuses).toEqual([201, 409]);

    const teaAfter = await prisma.product.findUniqueOrThrow({ where: { id: tea.id } });
    expect(teaAfter.stock).toBe(0);
    expect(await prisma.order.count()).toBe(1);
    // Người thua vẫn còn giỏ (giao dịch của họ bị rollback)
    expect(await prisma.cartItem.count()).toBe(1);
  });
});
