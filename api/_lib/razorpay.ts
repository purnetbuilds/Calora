// Shared server-side helpers for the Razorpay checkout endpoints.
// The leading underscore in `_lib` keeps Vercel from deploying this as a function.
//
// Talks to Razorpay's REST API with fetch (no SDK). Prices always come from the
// product catalog; the client only tells us which ids and how many.

import { createHmac, timingSafeEqual } from "node:crypto";
import { PRODUCTS_BY_ID } from "../../src/app/data/products.js";

export const CURRENCY = "INR";
const MAX_QUANTITY_PER_ITEM = 50;
const MAX_LINE_ITEMS = 100;

/** Same rule as the checkout page: free delivery above ₹4000, else ₹250. */
export function deliveryFeeFor(subtotal: number): number {
  return subtotal > 4000 ? 0 : 250;
}

export interface RazorpayKeys {
  keyId: string;
  keySecret: string;
}

/** Reads server-only keys. Returns null when payments are not configured. */
export function getKeys(): RazorpayKeys | null {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim();
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
  if (!keyId || !keySecret) return null;
  return { keyId, keySecret };
}

export class BadRequestError extends Error {}

export interface PricedCart {
  subtotal: number;
  deliveryFee: number;
  total: number;
  /** Total in the smallest currency unit (paise). */
  amountPaise: number;
}

/**
 * Validates `{ items: [{ id, quantity }] }` and prices it from the catalog.
 * Throws BadRequestError for anything malformed or unknown.
 */
export function priceCart(body: unknown): PricedCart {
  const items = (body as { items?: unknown })?.items;
  if (!Array.isArray(items) || items.length === 0) {
    throw new BadRequestError("Cart is empty.");
  }
  if (items.length > MAX_LINE_ITEMS) {
    throw new BadRequestError("Too many items in cart.");
  }

  let subtotal = 0;
  const seen = new Set<string>();
  for (const raw of items) {
    const id = (raw as { id?: unknown })?.id;
    const quantity = (raw as { quantity?: unknown })?.quantity;
    if (typeof id !== "string" || !PRODUCTS_BY_ID.has(id)) {
      throw new BadRequestError("Unknown product in cart.");
    }
    if (seen.has(id)) throw new BadRequestError("Duplicate product in cart.");
    seen.add(id);
    if (
      typeof quantity !== "number" ||
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > MAX_QUANTITY_PER_ITEM
    ) {
      throw new BadRequestError("Invalid quantity in cart.");
    }
    subtotal += PRODUCTS_BY_ID.get(id)!.price * quantity;
  }

  const deliveryFee = deliveryFeeFor(subtotal);
  const total = subtotal + deliveryFee;
  return { subtotal, deliveryFee, total, amountPaise: Math.round(total * 100) };
}

export interface RazorpayOrder {
  id: string;
  amount: number;
  currency: string;
}

/** Creates an order via POST https://api.razorpay.com/v1/orders. */
export async function createOrder(
  keys: RazorpayKeys,
  amountPaise: number,
): Promise<RazorpayOrder> {
  const auth = Buffer.from(`${keys.keyId}:${keys.keySecret}`).toString("base64");
  const res = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: amountPaise,
      currency: CURRENCY,
      receipt: `calora_${Date.now()}`,
    }),
  });
  if (!res.ok) {
    // Log status only; Razorpay error bodies are safe but we keep logs lean.
    const detail = await res.text().catch(() => "");
    console.error(`Razorpay order create failed: ${res.status} ${detail.slice(0, 300)}`);
    throw new Error("razorpay_order_failed");
  }
  const order = (await res.json()) as RazorpayOrder;
  return { id: order.id, amount: order.amount, currency: order.currency };
}

/**
 * Checks Razorpay's payment signature:
 * HMAC-SHA256(`${order_id}|${payment_id}`, key_secret) as hex.
 */
export function verifySignature(
  keySecret: string,
  orderId: string,
  paymentId: string,
  signature: string,
): boolean {
  const expected = createHmac("sha256", keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(signature, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

export function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new BadRequestError("Body must be JSON.");
  }
}
