import type { Request, Response } from "express";
import type { AddCartItemInput } from "./cart.schema";
import * as cartService from "./cart.service";

export async function addCartItem(req: Request, res: Response) {
  // userId lấy từ token (authenticate gán req.user), KHÔNG lấy từ body: không cho thêm vào giỏ người khác
  const item = await cartService.addCartItem(req.user!.id, req.body as AddCartItemInput);
  // 200 chứ không 201: có thể chỉ cộng vào dòng đã có, không phải lúc nào cũng tạo mới
  return res.status(200).json({ success: true, data: item });
}
