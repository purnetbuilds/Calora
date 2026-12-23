// POST /api/razorpay/webhook
// Razorpay calls this when a payment completes, so an order is marked paid even
// if the shopper's browser closed before it could verify the payment.
//
// Setup (Razorpay Dashboard -> Settings -> Webhooks):
//   URL:    https://<your-domain>/api/razorpay/webhook
//   Events: payment.captured, order.paid
//   Secret: any strong random string; set the same value as RAZORPAY_WEBHOOK_SECRET.

import { json, verifyWebhookSignature } from "../_lib/razorpay.js";
import { getDb, markPaid } from "../_lib/orders.js";

interface WebhookBody {
  event?: string;
  payload?: {
    payment?: { entity?: { id?: string; order_id?: string } };
    order?: { entity?: { id?: string } };
  };
}

export async function POST(request: Request): Promise<Response> {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim();
  if (!secret) return json({ error: "webhook_not_configured" }, 503);

  // Signature covers the exact raw bytes, so read text before parsing.
  const raw = await request.text();
  const signature = request.headers.get("x-razorpay-signature") ?? "";
  if (!verifyWebhookSignature(secret, raw, signature)) {
    return json({ error: "invalid_signature" }, 400);
  }

  let body: WebhookBody;
  try {
    body = JSON.parse(raw) as WebhookBody;
  } catch {
    return json({ error: "bad_json" }, 400);
  }

  if (body.event !== "payment.captured" && body.event !== "order.paid") {
    return json({ ok: true, ignored: body.event ?? null });
  }

  const payment = body.payload?.payment?.entity;
  const razorpayOrderId = body.payload?.order?.entity?.id ?? payment?.order_id;
  if (!razorpayOrderId || !payment?.id) return json({ ok: true, ignored: "no_order" });

  try {
    const sql = await getDb();
    if (!sql) return json({ error: "orders_not_configured" }, 503);
    const orderId = await markPaid(sql, razorpayOrderId, payment.id);
    return json({ ok: true, orderId });
  } catch (err) {
    // 5xx makes Razorpay retry later.
    console.error("Webhook error:", err instanceof Error ? err.message : err);
    return json({ error: "server_error" }, 500);
  }
}
