import { Router } from "express";
import { authenticate, authorize } from "../../middlewares/auth";
import { validate } from "../../middlewares/validate";
import * as ordersController from "./orders.controller";
import { updateOrderStatusSchema } from "./orders.schema";

export const adminOrdersRouter = Router();

// Giống /admin/products: chưa đăng nhập → 401, không phải ADMIN → 403, đứng trước validate
adminOrdersRouter.use(authenticate, authorize("ADMIN"));

adminOrdersRouter.get("/", ordersController.listAllOrders);
adminOrdersRouter.patch("/:id/status", validate(updateOrderStatusSchema), ordersController.updateOrderStatus);
