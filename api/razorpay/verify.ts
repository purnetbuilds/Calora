// POST /api/razorpay/verify
// Body: { razorpay_order_id, razorpay_payment_id, razorpay_signature }
// Returns: { verified: boolean }

import { BadRequestError, getKeys, json, readJson, verifySignature } from "../_lib/razorpay.js";

export async function POST(request: Request): Promise<Response> {
  const keys = getKeys();
  if (!keys) return json({ error: "payments_not_configured" }, 503);

  try {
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
    const verified = verifySignature(keys.keySecret, orderId, paymentId, signature);
    return json({ verified }, verified ? 200 : 400);
  } catch (err) {
    if (err instanceof BadRequestError) {
      return json({ error: "bad_request", message: err.message }, 400);
    }
    console.error("Verify error:", err instanceof Error ? err.message : err);
    return json({ error: "verify_failed" }, 500);
  }
}
