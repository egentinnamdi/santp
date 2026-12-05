import { Router } from "express";
import { z } from "zod";
import { PaymentController } from "../controllers/payment.controller.js";
import { optionalAuth, requireAuth } from "../middlewares/auth.middleware.js";
import { requirePhase } from "../middlewares/phase.middleware.js";
import { validateRequest } from "../middlewares/validate.middleware.js";

const checkoutSchema = z.object({
  body: z.object({
    itemSlug: z.string().trim().min(1, "Select an item to pay for"),
    method: z.enum(["card", "bank_transfer", "ussd"]),
  }),
});

export const paymentRouter = Router();

paymentRouter.post("/webhook/paystack", PaymentController.paystackWebhook);

paymentRouter.use(requirePhase(7));

paymentRouter.get("/", optionalAuth, PaymentController.getOverview);
paymentRouter.get("/items/:slug", optionalAuth, PaymentController.getItem);
paymentRouter.post(
  "/checkout",
  requireAuth,
  validateRequest(checkoutSchema),
  PaymentController.checkout
);
paymentRouter.get(
  "/verify/:reference",
  requireAuth,
  PaymentController.verifyTransaction
);
paymentRouter.get("/history", requireAuth, PaymentController.listHistory);
paymentRouter.get(
  "/receipts/:reference",
  requireAuth,
  PaymentController.getReceipt
);
