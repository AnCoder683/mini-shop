import cookieParser from "cookie-parser";
import express from "express";
import { errorHandler } from "./middlewares/error-handler";
import { authRouter } from "./modules/auth/auth.routes";
import { cartRouter } from "./modules/cart/cart.routes";
import { ordersRouter } from "./modules/orders/orders.routes";
import { adminProductsRouter } from "./modules/products/products.admin.routes";
import { productsRouter } from "./modules/products/products.routes";
import { usersRouter } from "./modules/users/users.routes";

export const app = express();

app.use(express.json());
app.use(cookieParser());

app.get("/health", (req, res) => {
  res.json({ status: "ok" });
});

app.use("/auth", authRouter);
app.use(usersRouter);
app.use("/products", productsRouter);
app.use("/admin/products", adminProductsRouter);
app.use("/cart", cartRouter);
app.use("/orders", ordersRouter);

// Phải đứng sau mọi route để bắt lỗi từ chúng
app.use(errorHandler);
