import type { Request, Response } from "express";
import type { AddCartItemInput, UpdateCartItemInput } from "./cart.schema";
import { cartItemParamsSchema } from "./cart.schema";
import * as cartService from "./cart.service";

// userId luôn lấy từ token (authenticate gán req.user), KHÔNG lấy từ URL/body: không đụng được giỏ người khác

export async function getCart(req: Request, res: Response) {
  const cart = await cartService.getCart(req.user!.id);
  return res.status(200).json({ success: true, data: cart });
}

export async function addCartItem(req: Request, res: Response) {
  const item = await cartService.addCartItem(req.user!.id, req.body as AddCartItemInput);
  // 200 chứ không 201: có thể chỉ cộng vào dòng đã có, không phải lúc nào cũng tạo mới
  return res.status(200).json({ success: true, data: item });
}

export async function updateCartItem(req: Request, res: Response) {
  // :productId sai ("abc", "0") → parse ném ZodError → errorHandler trả 400
  const { productId } = cartItemParamsSchema.parse(req.params);
  const { quantity } = req.body as UpdateCartItemInput;
  const cart = await cartService.updateCartItem(req.user!.id, productId, quantity);
  return res.status(200).json({ success: true, data: cart });
}

export async function removeCartItem(req: Request, res: Response) {
  const { productId } = cartItemParamsSchema.parse(req.params);
  const cart = await cartService.removeCartItem(req.user!.id, productId);
  return res.status(200).json({ success: true, data: cart });
}
