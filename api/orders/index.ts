// /api/orders
//
// POST  Body: { customerId, items: [{ id, quantity }], customer: {...}, frequency }
//       Prices the cart from the catalog, saves the order, and (when Razorpay
//       keys are set) creates the Razorpay order the browser pays against.
//       Returns { orderId, demo: true } with no keys (nothing is charged;
//       orderId is null and nothing is saved when there's no database either), or
//       { orderId, razorpay: { orderId, amount, currency, keyId } }.
//
// GET   Header X-Calora-Customer: <customerId>
//       (no query)   -> { orders: Order[] }  (newest first)
//       ?id=CAL-...  -> { order: Order }
//       Before answering, checks Razorpay for this shopper's unpaid orders so a
//       payment whose browser closed before verifying still shows as placed.

import {
  BadRequestError,
  createOrder,
  findSuccessfulPayment,
  getKeys,
  json,
  priceCart,
  readJson,
} from "../_lib/razorpay.js";
import {
  getDb,
  getOrder,
  insertOrder,
  listOrders,
  markAbandoned,
  markPaid,
  newOrderId,
  parseCustomer,
  parseCustomerId,
  pendingForRecovery,
} from "../_lib/orders.js";

const ABANDON_AFTER_MS = 24 * 60 * 60 * 1000;

function fail(err: unknown, label: string): Response {
  if (err instanceof BadRequestError) {
    return json({ error: "bad_request", message: err.message }, 400);
  }
  console.error(`${label}:`, err instanceof Error ? err.message : err);
  return json({ error: "server_error", message: "Something went wrong. Please try again." }, 500);
}

export async function POST(request: Request): Promise<Response> {
  try {
    const body = (await readJson(request)) as Record<string, unknown> | null;
    const customerId = parseCustomerId(body?.customerId);
    const priced = priceCart(body);
    const customer = parseCustomer(body?.customer);
    const frequency = body?.frequency === "weekly" ? "weekly" : "once";
    const id = newOrderId();
    const keys = getKeys();
    const sql = await getDb();

    if (!sql) {
      // No database: never take real money we can't record. Without keys too,
      // still let the demo checkout run, but nothing is saved to history.
      if (keys) return json({ error: "orders_not_configured", message: "Ordering isn't set up on this site yet." }, 503);
      return json({ orderId: null, demo: true, saved: false });
    }

    if (!keys) {
      // Demo mode: record the order as placed, charge nothing.
      await insertOrder(sql, { id, customerId, status: "paid", isDemo: true, priced, customer, frequency, razorpayOrderId: null });
      return json({ orderId: id, demo: true });
    }

    let rzp;
    try {
      rzp = await createOrder(keys, priced.amountPaise, id, {
        calora_order: id,
        name: `${customer.firstName} ${customer.lastName}`,
        phone: customer.phone,
        email: customer.email,
        address: customer.address,
        city: customer.city,
        pin: customer.pin,
        frequency,
      });
    } catch {
      return json({ error: "order_failed", message: "Could not start payment. Please try again." }, 502);
    }

    await insertOrder(sql, { id, customerId, status: "pending", isDemo: false, priced, customer, frequency, razorpayOrderId: rzp.id });
    return json({
      orderId: id,
      razorpay: { orderId: rzp.id, amount: rzp.amount, currency: rzp.currency, keyId: keys.keyId },
    });
  } catch (err) {
    return fail(err, "Order create error");
  }
}

export async function GET(request: Request): Promise<Response> {
  try {
    const sql = await getDb();
    if (!sql) return json({ error: "orders_not_configured", message: "Ordering isn't set up on this site yet." }, 503);

    const params = new URL(request.url).searchParams;
    const customerId = parseCustomerId(request.headers.get("x-calora-customer"));

    // Safety net: settle unpaid orders against Razorpay before showing them.
    const keys = getKeys();
    if (keys) {
      const pending = await pendingForRecovery(sql, customerId);
      await Promise.all(
        pending.map(async (p) => {
          const paymentId = await findSuccessfulPayment(keys, p.razorpayOrderId).catch(() => null);
          if (paymentId) await markPaid(sql, p.razorpayOrderId, paymentId);
          else if (Date.now() - p.createdAt.getTime() > ABANDON_AFTER_MS) await markAbandoned(sql, p.razorpayOrderId);
        }),
      );
    }

    const id = params.get("id");
    if (id) {
      if (!/^CAL-[A-Z0-9]{8}$/.test(id)) throw new BadRequestError("Invalid order id.");
      const order = await getOrder(sql, customerId, id);
      return order ? json({ order }) : json({ error: "not_found", message: "Order not found." }, 404);
    }
    return json({ orders: await listOrders(sql, customerId) });
  } catch (err) {
    return fail(err, "Order read error");
  }
}
