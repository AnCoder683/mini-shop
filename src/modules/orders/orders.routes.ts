import { Router } from "express";
import { authenticate } from "../../middlewares/auth";
import * as ordersController from "./orders.controller";

export const ordersRouter = Router();

ordersRouter.use(authenticate);

ordersRouter.post("/", ordersController.createOrder);
// /me phải khai báo TRƯỚC /:id: Express khớp route theo thứ tự,
// để /:id trước thì "/orders/me" bị hiểu là id = "me" → 400
ordersRouter.get("/me", ordersController.listMyOrders);
ordersRouter.get("/:id", ordersController.getMyOrder);
ordersRouter.post("/:id/cancel", ordersController.cancelMyOrder);
