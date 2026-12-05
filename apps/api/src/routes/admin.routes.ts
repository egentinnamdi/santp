import { Router } from "express";
import { z } from "zod";
import { AdminController } from "../controllers/admin.controller.js";
import { requireAdmin, requireAuth } from "../middlewares/auth.middleware.js";
import { validateRequest } from "../middlewares/validate.middleware.js";

const updateStatusSchema = z.object({
  params: z.object({
    userId: z.string().uuid("Invalid user ID"),
  }),
  body: z.object({
    status: z.enum(["pending", "approved", "rejected"]),
  }),
});

export const adminRouter = Router();

adminRouter.use(requireAuth, requireAdmin);

adminRouter.get("/users", AdminController.listUsers);
adminRouter.patch(
  "/users/:userId/status",
  validateRequest(updateStatusSchema),
  AdminController.updateUserApproval
);
