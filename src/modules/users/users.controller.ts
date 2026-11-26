import type { Request, Response } from "express";
import * as usersService from "./users.service";

export async function getMe(req: Request, res: Response) {
  // authenticate đã chạy trước nên req.user chắc chắn có; dấu ! báo cho TypeScript biết điều đó
  const user = await usersService.getMe(req.user!.id);
  return res.status(200).json({ success: true, data: user });
}
