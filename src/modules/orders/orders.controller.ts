import type { Request, Response } from "express";
import { listMyOrdersQuerySchema, orderIdParamsSchema } from "./orders.schema";
import * as ordersService from "./orders.service";

// userId luôn lấy từ token (req.user), không từ URL/body: không xem/đặt được đơn của người khác

// Không đọc req.body: đơn tạo từ giỏ của user trong token
export async function createOrder(req: Request, res: Response) {
  const order = await ordersService.createOrder(req.user!.id);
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
