import { prisma } from "../../db";
import { HttpError } from "../../lib/http-error";
import type { ListMyOrdersQuery } from "./orders.schema";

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
// 4.3: phần đọc/kiểm tra giỏ chạy ngoài transaction (chỉ đọc). Phần ghi (tạo đơn, trừ kho, xoá giỏ)
// bọc trong prisma.$transaction → lỗi giữa chừng thì không có gì được lưu.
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
  const items: { productId: number; name: string; price: number; quantity: number }[] = [];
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

  // 3 bước ghi nằm chung 1 transaction: chỉ COMMIT khi hàm bên trong chạy xong,
  // hễ có throw ở bất kỳ đâu bên trong → ROLLBACK, DB như chưa chạy gì.
  // Bên trong phải dùng `tx`, không dùng `prisma` (dùng `prisma` là chạy ngoài transaction, tự commit ngay).
  const order = await prisma.$transaction(async (tx) => {
    // Bước 1: tạo đơn + các OrderItem (1 lệnh create lồng nhau)
    const createdOrder = await tx.order.create({
      data: { userId, total, items: { create: items } },
      select: orderSelect,
    });

    // Bước 2: trừ kho từng món. Điều kiện "còn đủ hàng" nằm NGAY TRONG câu UPDATE
    // (WHERE id = ? AND stock >= quantity), không đọc stock ra rồi so trong code.
    for (const item of items) {
      const result = await tx.product.updateMany({
        where: { id: item.productId, stock: { gte: item.quantity } },
        data: { stock: { decrement: item.quantity } },
      });
      // count = số dòng đã được sửa. 0 nghĩa là kho không đủ → throw → rollback cả đơn vừa tạo
      if (result.count === 0) {
        throw new HttpError(409, "INSUFFICIENT_STOCK", `Not enough stock for "${item.name}"`);
      }
    }

    // Bước 3: xoá giỏ
    await tx.cartItem.deleteMany({ where: { userId } });

    return createdOrder;
  });

  return order;
}

// Đơn của tôi: chỉ lọc theo userId từ token → không bao giờ thấy đơn người khác.
// Mới nhất trước; id làm khoá phụ khi trùng createdAt → sang trang 2 không lặp/sót đơn
export async function listMyOrders(userId: number, query: ListMyOrdersQuery) {
  const where = { userId };
  const skip = (query.page - 1) * query.pageSize;
  const take = query.pageSize;

  // count dùng cùng where nhưng không skip/take: total là tổng số đơn của user, không phải số đơn trang này
  const [total, items] = await Promise.all([
    prisma.order.count({ where }),
    prisma.order.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip,
      take,
      select: orderSelect,
    }),
  ]);

  return { items, total };
}

// Xem 1 đơn: tìm theo CẢ id lẫn userId (findFirst, vì cặp này không phải unique trong schema).
// Đơn không tồn tại và đơn của người khác đều ra null → cùng một 404:
// người dùng không đoán được id nào là đơn có thật của người khác
export async function getMyOrder(userId: number, orderId: number) {
  const order = await prisma.order.findFirst({
    where: { id: orderId, userId },
    select: orderSelect,
  });
  if (!order) {
    throw new HttpError(404, "ORDER_NOT_FOUND", "Order not found");
  }
  return order;
}
