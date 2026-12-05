import type { NextFunction, Request, Response } from "express";
import { AppError } from "../middlewares/error.middleware.js";
import { NotificationModel } from "../models/notification.model.js";
import {
  generatePaymentReference,
  PaymentModel,
  type PaymentMethod,
} from "../models/payment.model.js";
import { paymentGatewayService } from "../services/payment.service.js";
import { pushService } from "../services/push.service.js";

function formatNaira(kobo: number): string {
  const naira = Math.round(kobo / 100);
  return `₦${naira.toLocaleString("en-NG")}`;
}

export const PaymentController = {
  async getOverview(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const [items, defaultDue] = await Promise.all([
        PaymentModel.listItems(),
        PaymentModel.getDefaultDueItem(),
      ]);

      if (!req.user) {
        res.status(200).json({
          success: true,
          authenticated: false,
          dueItem: defaultDue,
          items,
          recentTransactions: [],
          totalPaidThisTermKobo: 0,
        });
        return;
      }

      const [recentTransactions, totalPaidThisTermKobo] = await Promise.all([
        PaymentModel.listUserTransactions(req.user.id, 4),
        PaymentModel.getTotalPaidThisTermKobo(req.user.id),
      ]);

      res.status(200).json({
        success: true,
        authenticated: true,
        dueItem: defaultDue,
        items,
        recentTransactions,
        totalPaidThisTermKobo,
      });
    } catch (error) {
      next(error);
    }
  },

  async getItem(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const { slug } = req.params as { slug: string };
      const item = await PaymentModel.getItemBySlug(slug);
      if (!item) {
        throw new AppError("Payment item not found", 404);
      }
      res.status(200).json({ success: true, item });
    } catch (error) {
      next(error);
    }
  },

  async checkout(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError("Please sign in to make a payment.", 401);
      }

      const { itemSlug, method } = req.body as {
        itemSlug: string;
        method: PaymentMethod;
      };

      const item = await PaymentModel.getItemBySlug(itemSlug);
      if (!item) {
        throw new AppError("Payment item not found.", 404);
      }

      const reference = generatePaymentReference();

      // If Paystack live/test secret key is configured, initialize hosted checkout
      if (paymentGatewayService.isPaystackConfigured()) {
        const init = await paymentGatewayService.initializePaystack({
          email: req.user.email,
          amountKobo: item.totalKobo,
          reference,
          method,
          itemTitle: item.title,
        });

        const tx = await PaymentModel.createTransaction({
          userId: req.user.id,
          item,
          method,
          status: "pending",
          reference,
          provider: "paystack",
          providerReference: init?.accessCode ?? null,
        });

        res.status(201).json({
          success: true,
          transaction: tx,
          authorizationUrl: init?.authorizationUrl ?? null,
        });
        return;
      }

      // Built-in instant checkout completion when no external gateway key is set
      const tx = await PaymentModel.createTransaction({
        userId: req.user.id,
        item,
        method,
        status: "successful",
        reference,
        provider: "santp_checkout",
      });

      const title = "Payment successful";
      const body = `${formatNaira(tx.totalKobo)} paid for ${tx.title} (${tx.reference}).`;
      const targetHref = `/payments/receipt/${encodeURIComponent(tx.reference)}`;

      await Promise.allSettled([
        NotificationModel.create({
          userId: req.user.id,
          type: "system",
          title,
          body,
          targetHref,
        }),
        pushService.sendPushToUser(req.user.id, {
          title,
          body,
          url: targetHref,
          tag: `payment-${tx.reference}`,
        }),
      ]);

      res.status(201).json({
        success: true,
        transaction: tx,
        authorizationUrl: null,
      });
    } catch (error) {
      next(error);
    }
  },

  async verifyTransaction(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError("Please sign in first.", 401);
      }
      const { reference } = req.params as { reference: string };
      let tx = await PaymentModel.getByReferenceForUser(reference, req.user.id);
      if (!tx) {
        throw new AppError("Transaction not found.", 404);
      }

      if (tx.status === "pending" && tx.provider === "paystack") {
        const verifiedStatus =
          await paymentGatewayService.verifyPaystack(reference);
        if (verifiedStatus && verifiedStatus !== tx.status) {
          const updated = await PaymentModel.updateTransactionStatusByReference(
            reference,
            verifiedStatus
          );
          if (updated) tx = updated;
        }
      }

      res.status(200).json({ success: true, transaction: tx });
    } catch (error) {
      next(error);
    }
  },

  async listHistory(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError("Please sign in to view payment history.", 401);
      }

      const [transactions, totalPaidThisTermKobo] = await Promise.all([
        PaymentModel.listUserTransactions(req.user.id, 100),
        PaymentModel.getTotalPaidThisTermKobo(req.user.id),
      ]);

      res.status(200).json({
        success: true,
        totalPaidThisTermKobo,
        transactions,
      });
    } catch (error) {
      next(error);
    }
  },

  async getReceipt(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError("Please sign in to view this receipt.", 401);
      }
      const { reference } = req.params as { reference: string };
      const transaction = await PaymentModel.getByReferenceForUser(
        reference,
        req.user.id
      );
      if (!transaction) {
        throw new AppError("Receipt not found.", 404);
      }

      res.status(200).json({
        success: true,
        transaction,
      });
    } catch (error) {
      next(error);
    }
  },

  async paystackWebhook(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const signature = req.get("x-paystack-signature");
      const rawBody = JSON.stringify(req.body ?? {});
      if (!paymentGatewayService.verifyWebhookSignature(rawBody, signature)) {
        res.status(401).json({ success: false, message: "Invalid signature" });
        return;
      }

      const event = req.body as {
        event?: string;
        data?: { reference?: string };
      };
      const ref = event.data?.reference;
      if (ref) {
        if (event.event === "charge.success") {
          await PaymentModel.updateTransactionStatusByReference(
            ref,
            "successful"
          );
        } else if (event.event === "charge.failed") {
          await PaymentModel.updateTransactionStatusByReference(ref, "failed");
        }
      }

      res.status(200).json({ received: true });
    } catch (error) {
      next(error);
    }
  },
};
