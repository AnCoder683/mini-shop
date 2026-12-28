import type { Request, Response } from "express";
import { listAllOrdersQuerySchema, listMyOrdersQuerySchema, orderIdParamsSchema } from "./orders.schema";
import * as ordersService from "./orders.service";

// userId luôn lấy từ token (req.user), không từ URL/body: không xem/đặt được đơn của người khác

// Body chỉ có voucherCode (không bắt buộc), đã qua validate(createOrderSchema) ở router.
// Món và giá không lấy từ body: đơn tạo từ giỏ của user trong token
export async function createOrder(req: Request, res: Response) {
  const order = await ordersService.createOrder(req.user!.id, req.body.voucherCode);
  return res.status(201).json({ success: true, data: order });
}

// Express 5: req.query chỉ đọc → parse ngay trong controller (sai → ZodError → 400)
export async function listMyOrders(req: Request, res: Response) {
  const query = listMyOrdersQuerySchema.parse(req.query);
  const result = await ordersService.listMyOrders(req.user!.id, query);
  return res.status(200).json({
    success: true,
    data: result.items,
    meta: { total: result.total, page: query.page, pageSize: query.pageSize },
  });
}

export async function getMyOrder(req: Request, res: Response) {
  // :id sai ("abc", "0") → 400
  const { id } = orderIdParamsSchema.parse(req.params);
  const order = await ordersService.getMyOrder(req.user!.id, id);
  return res.status(200).json({ success: true, data: order });
}

// Không nhận body: khách chỉ được HUỶ, không tự gán status khác
export async function cancelMyOrder(req: Request, res: Response) {
  const { id } = orderIdParamsSchema.parse(req.params);
  const order = await ordersService.cancelMyOrder(req.user!.id, id);
  return res.status(200).json({ success: true, data: order });
}

// ---------- Admin (5.3) ----------

export async function listAllOrders(req: Request, res: Response) {
  const query = listAllOrdersQuerySchema.parse(req.query);
  const result = await ordersService.listAllOrders(query);
  return res.status(200).json({
    success: true,
    data: result.items,
    meta: { total: result.total, page: query.page, pageSize: query.pageSize },
  });
}

// req.body đã qua validate(updateOrderStatusSchema) ở router
export async function updateOrderStatus(req: Request, res: Response) {
  const { id } = orderIdParamsSchema.parse(req.params);
  const order = await ordersService.updateOrderStatus(id, req.body.status);
  return res.status(200).json({ success: true, data: order });
}
