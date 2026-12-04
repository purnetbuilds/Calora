// POST /api/orders/verify
// Body: { razorpay_order_id, razorpay_payment_id, razorpay_signature }
// Checks Razorpay's signature, then marks the order paid.
// Returns { verified: true, orderId } or 400 { verified: false }.

import { BadRequestError, getKeys, json, readJson, verifySignature } from "../_lib/razorpay.js";
import { getDb, markPaid } from "../_lib/orders.js";

export async function POST(request: Request): Promise<Response> {
  const keys = getKeys();
  if (!keys) return json({ error: "payments_not_configured" }, 503);

  try {
    const sql = await getDb();
    if (!sql) return json({ error: "orders_not_configured" }, 503);

    const body = (await readJson(request)) as Record<string, unknown> | null;
    const orderId = body?.razorpay_order_id;
    const paymentId = body?.razorpay_payment_id;
    const signature = body?.razorpay_signature;
    if (
      typeof orderId !== "string" ||
      typeof paymentId !== "string" ||
      typeof signature !== "string" ||
      !orderId || !paymentId || !signature
    ) {
      throw new BadRequestError("Missing payment fields.");
    }
    if (!verifySignature(keys.keySecret, orderId, paymentId, signature)) {
      return json({ verified: false }, 400);
    }
    const caloraId = await markPaid(sql, orderId, paymentId);
    if (!caloraId) return json({ verified: false, error: "order_not_found" }, 404);
    return json({ verified: true, orderId: caloraId });
  } catch (err) {
    if (err instanceof BadRequestError) {
      return json({ error: "bad_request", message: err.message }, 400);
    }
    console.error("Verify error:", err instanceof Error ? err.message : err);
    return json({ error: "verify_failed" }, 500);
  }
}
