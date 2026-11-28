import { prisma } from "../../db";
import { HttpError } from "../../lib/http-error";

// Field của đơn trả về cho client
const orderSelect = {
  id: true,
  status: true,
  total: true,
  createdAt: true,
  items: {
    select: { productId: true, name: true, price: true, quantity: true },
    orderBy: { id: "asc" },
  },
} as const;

// Đặt hàng từ giỏ của user (userId từ token). Client không gửi gì: món, số lượng lấy từ giỏ,
// tên + giá lấy từ Product, total tự cộng → không tin price/total client gửi lên.
//
// 4.2: CHƯA có transaction. Mỗi câu prisma bên dưới tự commit ngay khi chạy xong,
// nên nếu lỗi giữa chừng thì những câu đã chạy trước đó vẫn nằm lại trong DB.
export async function createOrder(userId: number) {
  const cartRows = await prisma.cartItem.findMany({
    where: { userId },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: {
      productId: true,
      quantity: true,
      product: { select: { name: true, price: true, isActive: true } },
    },
  });

  if (cartRows.length === 0) {
    throw new HttpError(400, "CART_EMPTY", "Your cart is empty");
  }

  // Có món đã ẩn → không tạo đơn, user tự xoá món đó khỏi giỏ rồi đặt lại
  for (const row of cartRows) {
    if (!row.product.isActive) {
      throw new HttpError(409, "PRODUCT_UNAVAILABLE", `"${row.product.name}" is no longer available`);
    }
  }

  // Snapshot: chép tên + giá HIỆN TẠI của Product vào OrderItem; total cộng từ chính các dòng này
  const items = [];
  let total = 0;
  for (const row of cartRows) {
    items.push({
      productId: row.productId,
      name: row.product.name,
      price: row.product.price,
      quantity: row.quantity,
    });
    total += row.product.price * row.quantity;
  }

  // Bước 1: tạo đơn + các OrderItem (1 lệnh create lồng nhau)
  const order = await prisma.order.create({
    data: { userId, total, items: { create: items } },
    select: orderSelect,
  });

  // Bước 2: trừ kho từng món
  for (const item of items) {
    await prisma.product.update({
      where: { id: item.productId },
      data: { stock: { decrement: item.quantity } },
    });
  }

  // Bước 3: xoá giỏ
  await prisma.cartItem.deleteMany({ where: { userId } });

  return order;
}
