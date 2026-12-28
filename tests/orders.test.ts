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

  // C1: khách bấm Đặt hàng 2 lần thật nhanh → 2 request cùng lúc cho CÙNG một giỏ.
  // Kho 10 là cố ý còn nhiều: nếu kho chỉ đủ 1 đơn thì bước trừ kho đã chặn đơn thứ hai, che mất lỗi
  it("creates only one order when the same cart is submitted twice at once", async () => {
    const { userId, token } = await registerAndLogin("buyer@test.com");
    const tea = await createProduct("TEA", "Trà xanh", 30000, 10);
    await prisma.cartItem.create({ data: { userId, productId: tea.id, quantity: 2 } });

    // Mở sẵn 2 kết nối DB. Không có bước này thì request thứ hai có lúc phải chờ mở kết nối,
    // tới muộn sau khi đơn đầu đã xong → test lúc đỏ lúc xanh
    await Promise.all([prisma.$queryRaw`SELECT 1`, prisma.$queryRaw`SELECT 1`]);

    const responses = await Promise.all([
      request(app).post("/orders").set("Authorization", `Bearer ${token}`),
      request(app).post("/orders").set("Authorization", `Bearer ${token}`),
    ]);

    // Một giỏ → một đơn, kho chỉ trừ một lần (10 → 8), giỏ rỗng
    expect(await prisma.order.count({ where: { userId } })).toBe(1);
    const teaAfter = await prisma.product.findUniqueOrThrow({ where: { id: tea.id } });
    expect(teaAfter.stock).toBe(8);
    expect(await prisma.cartItem.count({ where: { userId } })).toBe(0);

    // Không biết request nào thắng → chỉ đếm: đúng 1 request được báo đặt thành công
    const successes = responses.filter((res) => res.status === 201);
    expect(successes).toHaveLength(1);
    const failures = responses.filter((res) => res.status !== 201);
    // Thường là CART_CHANGED (hai request chen nhau); tới muộn hẳn sau khi giỏ đã rỗng thì là CART_EMPTY
    expect(["CART_CHANGED", "CART_EMPTY"]).toContain(failures[0].body.code);
  });
});

// Đặt 1 đơn PENDING qua API thật (giỏ → POST /orders) để kho bị trừ đúng như khi khách đặt
async function placeOrder(userId: number, token: string, productId: number, quantity: number) {
  await prisma.cartItem.create({ data: { userId, productId, quantity } });
  const res = await request(app).post("/orders").set("Authorization", `Bearer ${token}`).expect(201);
  return res.body.data.id as number;
}

async function getStock(productId: number) {
  const product = await prisma.product.findUniqueOrThrow({ where: { id: productId } });
  return product.stock;
}

describe("GET /orders/:id and POST /orders/:id/cancel (5.4)", () => {
  // 5.1: tìm theo CẢ id lẫn userId → đơn người khác và đơn không tồn tại cùng một 404,
  // A không đoán được id nào là đơn có thật của B
  it("returns the same 404 for another user's order and a missing order", async () => {
    const alice = await registerAndLogin("alice@test.com");
    const bob = await registerAndLogin("bob@test.com");
    const tea = await createProduct("TEA", "Trà xanh", 30000, 10);
    const bobOrderId = await placeOrder(bob.userId, bob.token, tea.id, 1);

    const resOther = await request(app)
      .get(`/orders/${bobOrderId}`)
      .set("Authorization", `Bearer ${alice.token}`);
    const resMissing = await request(app)
      .get("/orders/999999")
      .set("Authorization", `Bearer ${alice.token}`);

    expect(resOther.status).toBe(404);
    expect(resOther.body).toMatchObject({ success: false, code: "ORDER_NOT_FOUND" });
    // Giống hệt từng chữ: không lộ "đơn có tồn tại nhưng không phải của bạn"
    expect(resOther.body).toEqual(resMissing.body);
  });

  // 5.2: where có userId → B không huỷ được đơn của A (IDOR), và không hoàn kho
  it("does not let another user cancel the order", async () => {
    const alice = await registerAndLogin("alice@test.com");
    const bob = await registerAndLogin("bob@test.com");
    const tea = await createProduct("TEA", "Trà xanh", 30000, 10);
    const aliceOrderId = await placeOrder(alice.userId, alice.token, tea.id, 2); // kho 10 → 8

    const res = await request(app)
      .post(`/orders/${aliceOrderId}/cancel`)
      .set("Authorization", `Bearer ${bob.token}`);

    expect(res.status).toBe(404);
    expect(res.body.code).toBe("ORDER_NOT_FOUND");
    const order = await prisma.order.findUniqueOrThrow({ where: { id: aliceOrderId } });
    expect(order.status).toBe("PENDING");
    expect(await getStock(tea.id)).toBe(8);
  });

  // 5.2: chỉ huỷ được khi PENDING. Đơn đang giao → 409, kho không đổi.
  // Đổi status thẳng bằng prisma: test này kiểm tra khách huỷ, không kiểm tra API admin
  it("returns 409 when cancelling a SHIPPING order and keeps stock", async () => {
    const { userId, token } = await registerAndLogin("buyer@test.com");
    const tea = await createProduct("TEA", "Trà xanh", 30000, 10);
    const orderId = await placeOrder(userId, token, tea.id, 2); // kho 10 → 8
    await prisma.order.update({ where: { id: orderId }, data: { status: "SHIPPING" } });

    const res = await request(app).post(`/orders/${orderId}/cancel`).set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(409);
    expect(res.body.code).toBe("ORDER_NOT_CANCELLABLE");
    const order = await prisma.order.findUniqueOrThrow({ where: { id: orderId } });
    expect(order.status).toBe("SHIPPING");
    expect(await getStock(tea.id)).toBe(8);
  });

  // 5.2: huỷ PENDING → hoàn kho đúng một lần; huỷ lại → 409, kho không cộng thêm
  it("cancels a PENDING order, restores stock once, and rejects a second cancel", async () => {
    const { userId, token } = await registerAndLogin("buyer@test.com");
    const tea = await createProduct("TEA", "Trà xanh", 30000, 10);
    const orderId = await placeOrder(userId, token, tea.id, 2); // kho 10 → 8

    const first = await request(app).post(`/orders/${orderId}/cancel`).set("Authorization", `Bearer ${token}`);
    expect(first.status).toBe(200);
    expect(first.body.data.status).toBe("CANCELLED");
    expect(await getStock(tea.id)).toBe(10);

    const second = await request(app).post(`/orders/${orderId}/cancel`).set("Authorization", `Bearer ${token}`);
    expect(second.status).toBe(409);
    expect(second.body.code).toBe("ORDER_NOT_CANCELLABLE");
    expect(await getStock(tea.id)).toBe(10);
  });
});
