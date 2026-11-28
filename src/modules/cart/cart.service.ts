import { prisma } from "../../db";
import { Prisma } from "../../generated/prisma/client";
import { HttpError } from "../../lib/http-error";
import { getActiveProduct } from "../products/products.service";
import type { AddCartItemInput } from "./cart.schema";

// P2025 = update/delete không tìm thấy dòng nào khớp where
// → món này không có trong giỏ của user (kể cả khi nó nằm trong giỏ người khác)
function isRecordNotFound(error: unknown) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025";
}

function cartItemNotFoundError() {
  return new HttpError(404, "CART_ITEM_NOT_FOUND", "Product is not in your cart");
}

function insufficientStockError(stock: number) {
  return new HttpError(409, "INSUFFICIENT_STOCK", `Only ${stock} left in stock`);
}

// Kiểm tra kho ở giỏ chỉ để BÁO SỚM cho user, không phải chặn thật:
// đây là "đọc rồi mới ghi" → 2 request chen nhau vẫn có thể cho giỏ vượt kho một chút.
// Chấp nhận được vì giỏ không giữ hàng; chặn thật khi đặt hàng (Mốc 4, transaction)

// Mọi hàm nhận userId từ token (controller lấy req.user.id), KHÔNG từ URL/body:
// client chỉ chọn sản phẩm nào, không chọn được giỏ của ai.
// Một món trong giỏ = cặp (userId, productId), nhờ @@unique([userId, productId]) chỉ có tối đa 1 dòng

// Thêm vào giỏ: chưa có → tạo dòng mới; có rồi → cộng thêm số lượng.
// Không viết "findUnique → if → create/update" vì có khe hở giữa ĐỌC và GHI:
// - 2 request cùng thấy "chưa có" → cùng create → request sau dính unique (P2002) → 500
// - 2 request cùng đọc quantity = 1 → cùng ghi 2 → mất một lần thêm (lost update)
// upsert ở đây thành 1 câu SQL: INSERT ... ON CONFLICT ("userId","productId") DO UPDATE SET quantity = quantity + $n
export async function addCartItem(userId: number, input: AddCartItemInput) {
  // Không tồn tại hoặc đã ẩn → 404 PRODUCT_NOT_FOUND (trước đây không tồn tại → lỗi khoá ngoại P2003 → 500)
  const product = await getActiveProduct(input.productId);

  // Cần biết giỏ ĐANG có bao nhiêu để so tổng sau khi cộng với stock
  const existing = await prisma.cartItem.findUnique({
    where: { userId_productId: { userId, productId: input.productId } },
    select: { quantity: true },
  });
  let currentQuantity = 0;
  if (existing) {
    currentQuantity = existing.quantity;
  }
  if (currentQuantity + input.quantity > product.stock) {
    throw insufficientStockError(product.stock);
  }

  // Vẫn upsert + increment, KHÔNG ghi currentQuantity + input.quantity:
  // con số đọc ở trên có thể đã cũ → ghi nó là quay lại lỗi lost update
  return prisma.cartItem.upsert({
    where: { userId_productId: { userId, productId: input.productId } },
    create: { userId, productId: input.productId, quantity: input.quantity },
    // increment: gửi PHÉP TÍNH xuống DB (quantity + n), không gửi con số Node tự tính
    // → DB cộng trên giá trị mới nhất, request chen nhau cũng không mất lần nào
    update: { quantity: { increment: input.quantity } },
  });
}

// Xem giỏ: mỗi dòng kèm thông tin sản phẩm + thành tiền, và tổng tiền cả giỏ.
// Giá lấy từ Product (giá HIỆN TẠI); giá lúc mua chỉ chốt vào đơn hàng ở Mốc 4
export async function getCart(userId: number) {
  const rows = await prisma.cartItem.findMany({
    where: { userId },
    // Thứ tự thêm vào giỏ; id làm khoá phụ khi trùng createdAt
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: {
      productId: true,
      quantity: true,
      product: { select: { name: true, price: true, imageUrl: true, isActive: true } },
    },
  });

  const items = [];
  let total = 0;
  for (const row of rows) {
    const lineTotal = row.product.price * row.quantity;
    // Sản phẩm admin đã ẩn: vẫn hiện để user biết, nhưng không tính tiền (Mốc 4 sẽ không cho đặt)
    if (row.product.isActive) {
      total += lineTotal;
    }
    items.push({
      productId: row.productId,
      name: row.product.name,
      price: row.product.price,
      imageUrl: row.product.imageUrl,
      isActive: row.product.isActive,
      quantity: row.quantity,
      lineTotal,
    });
  }

  return { items, total };
}

// Sửa số lượng: GÁN số mới (khác POST là cộng dồn).
// Gọi update thẳng rồi bắt P2025, không "tìm trước rồi mới sửa":
// giữa 2 bước món đó có thể bị xoá (vd ở tab khác) → update lỗi → 500
export async function updateCartItem(userId: number, productId: number, quantity: number) {
  // Sản phẩm đã ẩn → 404, không cho sửa số lượng (DELETE thì vẫn cho, để user dọn giỏ)
  const product = await getActiveProduct(productId);
  if (quantity > product.stock) {
    throw insufficientStockError(product.stock);
  }

  try {
    await prisma.cartItem.update({
      where: { userId_productId: { userId, productId } },
      data: { quantity },
    });
  } catch (error) {
    if (isRecordNotFound(error)) {
      throw cartItemNotFoundError();
    }
    throw error;
  }
  return getCart(userId);
}

export async function removeCartItem(userId: number, productId: number) {
  try {
    await prisma.cartItem.delete({
      where: { userId_productId: { userId, productId } },
    });
  } catch (error) {
    if (isRecordNotFound(error)) {
      throw cartItemNotFoundError();
    }
    throw error;
  }
  return getCart(userId);
}
