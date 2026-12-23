// Client side of the Razorpay checkout. Card/UPI details are entered inside
// Razorpay's own popup, so they never touch Calora's code (keeps us out of PCI scope).

import { getCustomerId } from "./orders";

const CHECKOUT_SRC = "https://checkout.razorpay.com/v1/checkout.js";

interface RazorpaySuccess {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayInstance {
  open(): void;
  on(event: "payment.failed", cb: (resp: { error?: { description?: string } }) => void): void;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayInstance;
  }
}

let scriptPromise: Promise<void> | null = null;

function loadCheckoutScript(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = CHECKOUT_SRC;
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => {
        scriptPromise = null;
        s.remove();
        reject(new Error("Could not load Razorpay. Check your connection and try again."));
      };
      document.body.appendChild(s);
    });
  }
  return scriptPromise;
}

export type PaymentOutcome =
  | { status: "paid"; orderId: string; paymentId: string }
  | { status: "demo"; orderId: string | null }
  | { status: "dismissed" }
  | { status: "failed"; message: string };

export interface CustomerDetails {
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  pin: string;
}

export interface PayOptions {
  items: { id: string; quantity: number }[];
  customer: CustomerDetails;
  frequency: "once" | "weekly";
}

/**
 * Saves the order on the server, opens Razorpay, and verifies the signature.
 * Resolves `{status:"demo"}` when the server has no Razorpay keys configured
 * (the order is still recorded, marked as a demo, and nothing is charged).
 */
export async function payWithRazorpay({ items, customer, frequency }: PayOptions): Promise<PaymentOutcome> {
  const orderRes = await fetch("/api/orders", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ customerId: getCustomerId(), items, customer, frequency }),
  }).catch(() => null);

  if (!orderRes) return { status: "failed", message: "Network error. Please try again." };

  const orderBody = await orderRes.json().catch(() => ({}));
  if (!orderRes.ok) {
    return {
      status: "failed",
      message: orderBody?.message ?? "Could not start payment. Please try again.",
    };
  }
  if (orderBody.demo) return { status: "demo", orderId: orderBody.orderId };

  const caloraOrderId: string = orderBody.orderId;
  const { orderId, amount, currency, keyId } = orderBody.razorpay as {
    orderId: string;
    amount: number;
    currency: string;
    keyId: string;
  };

  try {
    await loadCheckoutScript();
  } catch (err) {
    return { status: "failed", message: (err as Error).message };
  }

  return new Promise<PaymentOutcome>((resolve) => {
    let settled = false;
    let verifying = false;
    let lastFailure: string | null = null;
    const settle = (o: PaymentOutcome) => {
      if (!settled) {
        settled = true;
        resolve(o);
      }
    };

    const rzp = new window.Razorpay!({
      key: keyId,
      order_id: orderId,
      amount,
      currency,
      name: "Calora",
      description: `Order ${caloraOrderId}`,
      // Saves the shopper typing these again in Razorpay's window.
      prefill: {
        name: `${customer.firstName} ${customer.lastName}`.trim(),
        email: customer.email,
        contact: `+91${customer.phone}`,
      },
      notes: { calora_order: caloraOrderId },
      theme: { color: "#1a1a1a" },
      handler: async (resp: RazorpaySuccess) => {
        verifying = true;
        try {
          const v = await fetch("/api/orders/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(resp),
          });
          const body = await v.json().catch(() => ({}));
          settle(
            v.ok && body?.verified === true
              ? { status: "paid", orderId: caloraOrderId, paymentId: resp.razorpay_payment_id }
              : {
                  status: "failed",
                  message: "We couldn't verify your payment. If you were charged, it will show in My Orders shortly, or contact us with payment ID " + resp.razorpay_payment_id + ".",
                },
          );
        } catch {
          // Network dropped after paying: the server recovers it from Razorpay later.
          settle({
            status: "failed",
            message: "Connection lost while confirming. If you were charged, your order will appear in My Orders. Payment ID: " + resp.razorpay_payment_id + ".",
          });
        }
      },
      modal: {
        // User closed the popup. Ignored once `handler` is verifying a payment.
        ondismiss: () => {
          if (verifying) return;
          settle(lastFailure ? { status: "failed", message: lastFailure } : { status: "dismissed" });
        },
      },
    });

    rzp.on("payment.failed", (resp) => {
      // Razorpay keeps the popup open so the user can retry. Remember the reason;
      // if they close the popup instead, ondismiss reports it.
      lastFailure = resp?.error?.description || "Payment failed. Please try again.";
    });

    rzp.open();
  });
}
