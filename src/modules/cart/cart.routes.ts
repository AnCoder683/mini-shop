import { Router } from "express";
import { authenticate } from "../../middlewares/auth";
import { validate } from "../../middlewares/validate";
import * as cartController from "./cart.controller";
import { addCartItemSchema } from "./cart.schema";

export const cartRouter = Router();

// Giỏ hàng luôn của người đang đăng nhập → mọi route cần token
cartRouter.use(authenticate);

cartRouter.post("/items", validate(addCartItemSchema), cartController.addCartItem);
