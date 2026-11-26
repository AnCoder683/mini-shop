import { Router } from "express";
import { authenticate, authorize } from "../../middlewares/auth";
import { validate } from "../../middlewares/validate";
import * as productsController from "./products.controller";
import { createProductSchema, updateProductSchema } from "./products.schema";

export const adminProductsRouter = Router();

// Áp cho MỌI route trong router này: chưa đăng nhập → 401, không phải ADMIN → 403.
// Đứng trước validate: người lạ gửi body sai vẫn nhận 401, không được biết body đúng trông thế nào
adminProductsRouter.use(authenticate, authorize("ADMIN"));

adminProductsRouter.get("/", productsController.listAdminProducts);
adminProductsRouter.post("/", validate(createProductSchema), productsController.createProduct);
adminProductsRouter.patch("/:id", validate(updateProductSchema), productsController.updateProduct);
