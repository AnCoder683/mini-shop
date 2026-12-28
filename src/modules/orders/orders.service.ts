import { prisma } from "../../db";
import type { Prisma } from "../../generated/prisma/client";
import type { OrderStatus } from "../../generated/prisma/enums";
import { HttpError } from "../../lib/http-error";
import type { ListAllOrdersQuery, ListMyOrdersQuery } from "./orders.schema";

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
// 4.3: phần đọc/kiểm tra giỏ chạy ngoài transaction (chỉ đọc). Phần ghi (xoá giỏ, tạo đơn, trừ kho)
// bọc trong prisma.$transaction → lỗi giữa chừng thì không có gì được lưu.
export async function createOrder(userId: number) {
  const cartRows = await prisma.cartItem.findMany({
    where: { userId },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: {
      id: true,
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
  const cartItemIds: number[] = [];
  let total = 0;
  for (const row of cartRows) {
    cartItemIds.push(row.id);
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
    // Bước 1: xoá giỏ, làm TRƯỚC để giỏ chỉ dùng được một lần.
    // Bấm Đặt hàng 2 lần: cả hai request đều đã đọc thấy giỏ ở trên. Request sau chờ request trước COMMIT,
    // rồi xoá được 0 dòng → số dòng không khớp → throw, không tạo đơn thứ hai.
    // Xoá theo id đã đọc, không theo userId: món vừa thêm ở tab khác không có trong đơn nên phải còn trong giỏ
    const deleted = await tx.cartItem.deleteMany({ where: { id: { in: cartItemIds } } });
    if (deleted.count !== cartRows.length) {
      throw new HttpError(409, "CART_CHANGED", "Your cart has changed, please review it and try again");
    }

    // Bước 2: tạo đơn + các OrderItem (1 lệnh create lồng nhau)
    const createdOrder = await tx.order.create({
      data: { userId, total, items: { create: items } },
      select: orderSelect,
    });

    // Bước 3: trừ kho từng món. Điều kiện "còn đủ hàng" nằm NGAY TRONG câu UPDATE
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

// Khách huỷ đơn của mình. Chỉ huỷ được khi PENDING; huỷ xong thì trả lại kho.
// Đổi trạng thái + hoàn kho trong MỘT transaction: lỗi giữa chừng thì không có cảnh
// "đơn đã huỷ mà kho chưa hoàn" hay ngược lại.
export async function cancelMyOrder(userId: number, orderId: number) {
  await prisma.$transaction(async (tx) => {
    // Điều kiện status: PENDING nằm NGAY trong câu UPDATE (giống trừ kho ở 4.4):
    // kiểm tra + đổi là một bước. 2 request huỷ cùng lúc → request sau chờ request trước COMMIT,
    // xét lại WHERE thấy đã CANCELLED → count 0 → kho chỉ được hoàn đúng một lần
    const result = await tx.order.updateMany({
      where: { id: orderId, userId, status: "PENDING" },
      data: { status: "CANCELLED" },
    });

    if (result.count === 0) {
      // Không đổi được: tìm lại để báo đúng lý do.
      // Không có đơn hoặc đơn của người khác → cùng 404 (như GET /orders/:id)
      const existing = await tx.order.findFirst({
        where: { id: orderId, userId },
        select: { status: true },
      });
      if (!existing) {
        throw new HttpError(404, "ORDER_NOT_FOUND", "Order not found");
      }
      throw new HttpError(
        409,
        "ORDER_NOT_CANCELLABLE",
        `Only PENDING orders can be cancelled (current status: ${existing.status})`,
      );
    }

    await restoreStock(tx, orderId);
  });

  return getMyOrder(userId, orderId);
}

// Hoàn kho từng món theo số lượng đã chép trong OrderItem. Dùng chung cho khách huỷ (5.2) và admin huỷ (5.3).
// Nhận `tx` để chạy TRONG transaction của nơi gọi: đổi status lỗi thì hoàn kho cũng rollback theo.
// increment: DB cộng trên giá trị mới nhất, không ghi đè lần mua/huỷ khác đang chen vào.
// Sản phẩm đã ẩn vẫn hoàn: hàng quay về kho thật, ẩn/hiện là việc của admin
async function restoreStock(tx: Prisma.TransactionClient, orderId: number) {
  const items = await tx.orderItem.findMany({
    where: { orderId },
    select: { productId: true, quantity: true },
  });
  for (const item of items) {
    await tx.product.update({
      where: { id: item.productId },
      data: { stock: { increment: item.quantity } },
    });
  }
}

// ---------- Admin (5.3) ----------

// Đơn cho admin: như đơn của khách, thêm người đặt để biết đơn của ai (không lấy password/role)
const adminOrderSelect = {
  ...orderSelect,
  user: { select: { id: true, email: true, name: true } },
} as const;

// Admin xem tất cả đơn: giống listMyOrders nhưng KHÔNG lọc userId; có status thì lọc theo status
export async function   listAllOrders(query: ListAllOrdersQuery) {
  const where: { status?: OrderStatus } = {};
  if (query.status) {
    where.status = query.status;
  }
  const skip = (query.page - 1) * query.pageSize;
  const take = query.pageSize;

  const [total, items] = await Promise.all([
    prisma.order.count({ where }),
    prisma.order.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip,
      take,
      select: adminOrderSelect,
    }),
  ]);

  return { items, total };
}

// Từ mỗi status được đi sang status nào. Không có trong danh sách = không được đổi (nhảy cóc, đi lùi).
// DONE và CANCELLED là điểm cuối: không đi đâu nữa
const allowedNextStatuses: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ["SHIPPING", "CANCELLED"],
  SHIPPING: ["DONE"],
  DONE: [],
  CANCELLED: [],
};

export async function updateOrderStatus(orderId: number, newStatus: OrderStatus) {
  await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      select: { status: true },
    });
    if (!order) {
      throw new HttpError(404, "ORDER_NOT_FOUND", "Order not found");
    }

    if (!allowedNextStatuses[order.status].includes(newStatus)) {
      throw new HttpError(
        409,
        "INVALID_STATUS_TRANSITION",
        `Cannot change order status from ${order.status} to ${newStatus}`,
      );
    }

    // Đổi CÓ điều kiện status cũ (giống 5.2): nếu giữa lúc đọc ở trên và lúc này
    // có admin/khách khác đã đổi đơn, WHERE không khớp → count 0 → 409, không đổi đè, không hoàn kho 2 lần
    const result = await tx.order.updateMany({
      where: { id: orderId, status: order.status },
      data: { status: newStatus },
    });
    if (result.count === 0) {
      throw new HttpError(
        409,
        "INVALID_STATUS_TRANSITION",
        "Order status was changed by another request, please reload",
      );
    }

    if (newStatus === "CANCELLED") {
      await restoreStock(tx, orderId);
    }
  });

  return prisma.order.findUniqueOrThrow({
    where: { id: orderId },
    select: adminOrderSelect,
  });
}
