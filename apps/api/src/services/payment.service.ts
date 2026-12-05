import crypto from "crypto";
import { env, getPaystackSecretKey } from "../config/env.js";
import type { PaymentMethod, PaymentStatus } from "../models/payment.model.js";

export interface PaystackInitResult {
  authorizationUrl: string;
  accessCode: string;
  reference: string;
}

export const paymentGatewayService = {
  isPaystackConfigured(): boolean {
    return Boolean(getPaystackSecretKey());
  },

  async initializePaystack(input: {
    email: string;
    amountKobo: number;
    reference: string;
    method: PaymentMethod;
    itemTitle: string;
  }): Promise<PaystackInitResult | null> {
    const secret = getPaystackSecretKey();
    if (!secret) return null;

    const channelMap: Record<PaymentMethod, string[]> = {
      card: ["card"],
      bank_transfer: ["bank_transfer"],
      ussd: ["ussd"],
    };

    const callbackUrl = `${env.APP_URL}/payments/success/${encodeURIComponent(
      input.reference
    )}`;

    const res = await fetch("https://api.paystack.co/transaction/initialize", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secret}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: input.email,
        amount: input.amountKobo,
        reference: input.reference,
        channels: channelMap[input.method],
        callback_url: callbackUrl,
        metadata: { itemTitle: input.itemTitle, method: input.method },
      }),
    });

    if (!res.ok) {
      throw new Error("Could not initialize Paystack checkout.");
    }

    const json = (await res.json()) as {
      status?: boolean;
      data?: {
        authorization_url?: string;
        access_code?: string;
        reference?: string;
      };
    };

    if (!json.status || !json.data?.authorization_url) {
      throw new Error("Paystack did not return a checkout URL.");
    }

    return {
      authorizationUrl: json.data.authorization_url,
      accessCode: json.data.access_code ?? "",
      reference: json.data.reference ?? input.reference,
    };
  },

  async verifyPaystack(reference: string): Promise<PaymentStatus | null> {
    const secret = getPaystackSecretKey();
    if (!secret) return null;

    const res = await fetch(
      `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
      {
        headers: {
          Authorization: `Bearer ${secret}`,
        },
      }
    );

    if (!res.ok) return null;
    const json = (await res.json()) as {
      status?: boolean;
      data?: { status?: string };
    };
    const raw = json.data?.status;
    if (raw === "success") return "successful";
    if (raw === "failed" || raw === "abandoned") return "failed";
    return "pending";
  },

  verifyWebhookSignature(rawBody: string, signature: string | undefined): boolean {
    const secret = getPaystackSecretKey();
    if (!secret || !signature) return false;
    const expected = crypto
      .createHmac("sha512", secret)
      .update(rawBody)
      .digest("hex");
    if (expected.length !== signature.length) return false;
    return crypto.timingSafeEqual(
      Buffer.from(expected),
      Buffer.from(signature)
    );
  },
};
