import { z } from "zod";

// Giới hạn mỗi lần thêm: cộng dồn nhiều lần cũng khó vượt giới hạn cột Int (2.147.483.647).
// 3.4 sẽ chặn thêm theo stock
const MAX_QUANTITY_PER_ADD = 1000;

export const addCartItemSchema = z.object({
  // z.int(): "5" (chuỗi) hoặc 1.5 đều bị từ chối
  productId: z.int().min(1).max(2_147_483_647),
  quantity: z.int().min(1).max(MAX_QUANTITY_PER_ADD),
});

export type AddCartItemInput = z.infer<typeof addCartItemSchema>;
