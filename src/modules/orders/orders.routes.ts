import { Router } from "express";
import { authenticate } from "../../middlewares/auth";
import * as ordersController from "./orders.controller";

export const ordersRouter = Router();

ordersRouter.use(authenticate);

ordersRouter.post("/", ordersController.createOrder);
