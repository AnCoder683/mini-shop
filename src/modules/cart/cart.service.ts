import { prisma } from "../../db";
import type { AddCartItemInput } from "./cart.schema";

// Thêm vào giỏ: chưa có → tạo dòng mới; có rồi → cộng thêm số lượng.
// Không viết "findUnique → if → create/update" vì có khe hở giữa ĐỌC và GHI:
// - 2 request cùng thấy "chưa có" → cùng create → request sau dính unique (P2002) → 500
// - 2 request cùng đọc quantity = 1 → cùng ghi 2 → mất một lần thêm (lost update)
// upsert ở đây thành 1 câu SQL: INSERT ... ON CONFLICT ("userId","productId") DO UPDATE SET quantity = quantity + $n
export async function addCartItem(userId: number, input: AddCartItemInput) {
  return prisma.cartItem.upsert({
    where: { userId_productId: { userId, productId: input.productId } },
    create: { userId, productId: input.productId, quantity: input.quantity },
    // increment: gửi PHÉP TÍNH xuống DB (quantity + n), không gửi con số Node tự tính
    // → DB cộng trên giá trị mới nhất, request chen nhau cũng không mất lần nào
    update: { quantity: { increment: input.quantity } },
  });
}
