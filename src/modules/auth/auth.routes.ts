import { Router } from "express";
import { validate } from "../../middlewares/validate";
import * as authController from "./auth.controller";
import { registerSchema } from "./auth.schema";

export const authRouter = Router();

authRouter.post("/register", validate(registerSchema), authController.register);
