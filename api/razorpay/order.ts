// POST /api/razorpay/order
// Body: { items: [{ id, quantity }] }
// Returns: { orderId, amount, currency, keyId }  (amount in paise)
// 503 { error: "payments_not_configured" } when Razorpay keys are not set.

import {
  BadRequestError,
  createOrder,
  getKeys,
  json,
  priceCart,
  readJson,
} from "../_lib/razorpay.js";

export async function POST(request: Request): Promise<Response> {
  const keys = getKeys();
  if (!keys) return json({ error: "payments_not_configured" }, 503);

  try {
    const priced = priceCart(await readJson(request));
    const order = await createOrder(keys, priced.amountPaise);
    return json({
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      keyId: keys.keyId,
    });
  } catch (err) {
    if (err instanceof BadRequestError) {
      return json({ error: "bad_request", message: err.message }, 400);
    }
    console.error("Order creation error:", err instanceof Error ? err.message : err);
    return json({ error: "order_failed" }, 502);
  }
}
