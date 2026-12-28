import { z } from "zod";
import { positiveIntString } from "../products/products.schema";

// Giới hạn 2.147.483.647 vì id là cột Int: "/orders/99999999999" phải là 400, không phải 500
export const orderIdParamsSchema = z.object({
  id: positiveIntString(2_147_483_647),
});

// Body của POST /orders. Client cũ không gửi body → req.body là undefined → dùng {} (đặt hàng không mã).
// trim + viết hoa: " sale10 " và "SALE10" là cùng một mã. Chuỗi rỗng → 400
export const createOrderSchema = z
  .object({
    voucherCode: z.string().trim().toUpperCase().min(1).max(50).optional(),
  })
  .default({});

// Không gửi thì dùng mặc định; gửi SAI ("?page=abc") thì 400, giống danh sách sản phẩm
export const listMyOrdersQuerySchema = z.object({
  page: positiveIntString(1_000_000).default(1),
  pageSize: positiveIntString(100).default(20),
});

export type ListMyOrdersQuery = z.infer<typeof listMyOrdersQuerySchema>;

// Admin xem tất cả đơn: thêm lọc theo status (không gửi = mọi status; gửi sai → 400)
export const listAllOrdersQuerySchema = listMyOrdersQuerySchema.extend({
  status: z.enum(["PENDING", "SHIPPING", "DONE", "CANCELLED"]).optional(),
});

export type ListAllOrdersQuery = z.infer<typeof listAllOrdersQuerySchema>;

// Admin đổi status: chỉ nhận đúng 4 giá trị của enum. Đi đúng thứ tự hay không là việc của service (409)
export const updateOrderStatusSchema = z.object({
  status: z.enum(["PENDING", "SHIPPING", "DONE", "CANCELLED"]),
});
