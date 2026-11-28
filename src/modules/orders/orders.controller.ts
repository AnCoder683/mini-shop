import type { Request, Response } from "express";
import * as ordersService from "./orders.service";

// Không đọc req.body: đơn tạo từ giỏ của user trong token
export async function createOrder(req: Request, res: Response) {
  const order = await ordersService.createOrder(req.user!.id);
  return res.status(201).json({ success: true, data: order });
}
