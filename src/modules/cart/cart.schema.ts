import { z } from "zod";
import { positiveIntString } from "../products/products.schema";

// Giới hạn mỗi lần thêm/sửa: cộng dồn nhiều lần cũng khó vượt giới hạn cột Int (2.147.483.647).
// 3.4 sẽ chặn thêm theo stock
const MAX_QUANTITY = 1000;

// z.int(): "5" (chuỗi) hoặc 1.5 đều bị từ chối
const quantity = z.int().min(1).max(MAX_QUANTITY);

export const addCartItemSchema = z.object({
  productId: z.int().min(1).max(2_147_483_647),
  quantity,
});

export type AddCartItemInput = z.infer<typeof addCartItemSchema>;

// PATCH: gán số lượng mới (không cộng dồn như POST)
export const updateCartItemSchema = z.object({
  quantity,
});

export type UpdateCartItemInput = z.infer<typeof updateCartItemSchema>;

// /cart/items/:productId — trên URL luôn là chuỗi, "abc" hay "0" → 400
export const cartItemParamsSchema = z.object({
  productId: positiveIntString(2_147_483_647),
});
