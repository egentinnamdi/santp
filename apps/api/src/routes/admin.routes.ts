import { Router } from "express";
import { z } from "zod";
import { AdminController } from "../controllers/admin.controller.js";
import { requireAdmin, requireAuth } from "../middlewares/auth.middleware.js";
import { validateRequest } from "../middlewares/validate.middleware.js";
import { MAX_IMPLEMENTED_PHASE } from "../models/system.model.js";

const updateStatusSchema = z.object({
  params: z.object({
    userId: z.string().uuid("Invalid user ID"),
  }),
  body: z.object({
    status: z.enum(["pending", "approved", "rejected"]),
  }),
});

const updatePhaseSchema = z.object({
  body: z.object({
    phase: z.number().int().min(1).max(MAX_IMPLEMENTED_PHASE),
  }),
});

const updatePostStatusSchema = z.object({
  params: z.object({
    postId: z.string().uuid("Invalid post ID"),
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
adminRouter.patch(
  "/phase",
  validateRequest(updatePhaseSchema),
  AdminController.updateActivePhase
);
adminRouter.get("/posts", AdminController.listPosts);
adminRouter.patch(
  "/posts/:postId/status",
  validateRequest(updatePostStatusSchema),
  AdminController.updatePostStatus
);
