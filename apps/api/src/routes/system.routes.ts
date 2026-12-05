import { Router } from "express";
import { SystemController } from "../controllers/system.controller.js";

export const systemRouter = Router();

systemRouter.get("/phase", SystemController.getPhaseState);
