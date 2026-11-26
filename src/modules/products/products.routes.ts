import { Router } from "express";
import * as productsController from "./products.controller";

// Route công khai: không cần đăng nhập
export const productsRouter = Router();

productsRouter.get("/", productsController.listProducts);
productsRouter.get("/:id", productsController.getProduct);
