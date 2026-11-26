import { Router } from "express";
import { authenticate } from "../../middlewares/auth";
import * as usersController from "./users.controller";

export const usersRouter = Router();

// authenticate chạy trước: không có token hợp lệ thì dừng ở 401, controller không chạy
usersRouter.get("/me", authenticate, usersController.getMe);
