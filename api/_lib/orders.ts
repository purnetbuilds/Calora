// Order storage on Neon Postgres. Server-only.
//
// Shoppers have no accounts yet, so each browser keeps a random `customerId`
// (an unguessable token) and only sees orders created with it.

import { randomBytes } from "node:crypto";
import { neon, type NeonQueryFunction } from "@neondatabase/serverless";
import { BadRequestError, type PricedCart, type PricedLine } from "./razorpay.js";

export type OrderStatus =
  | "pending" // created, waiting for payment
  | "paid" // payment confirmed: order placed
  | "preparing"
  | "out_for_delivery"
  | "delivered"
  | "cancelled"
  | "abandoned"; // never paid; hidden from history

export interface Customer {
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  pin: string;
}

export interface Order {
  id: string;
  status: OrderStatus;
  isDemo: boolean;
  items: PricedLine[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  customer: Customer;
  frequency: "once" | "weekly";
  paymentId: string | null;
  createdAt: string;
  paidAt: string | null;
}

interface OrderRow {
  id: string;
  status: OrderStatus;
  is_demo: boolean;
  items: PricedLine[];
  subtotal_paise: number;
  delivery_paise: number;
  total_paise: number;
  customer: Customer;
  frequency: "once" | "weekly";
  razorpay_order_id: string | null;
  razorpay_payment_id: string | null;
  created_at: Date | string;
  paid_at: Date | string | null;
}

let sqlClient: NeonQueryFunction<false, false> | null = null;
let schemaReady: Promise<void> | null = null;

/** Returns a ready SQL client, or null when DATABASE_URL is not configured. */
export async function getDb(): Promise<NeonQueryFunction<false, false> | null> {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) return null;
  if (!sqlClient) sqlClient = neon(url);
  const sql = sqlClient;
  // Create the table on first use per cold start; IF NOT EXISTS keeps it idempotent.
  schemaReady ??= (async () => {
    await sql`
      CREATE TABLE IF NOT EXISTS orders (
        id                  text PRIMARY KEY,
        customer_id         text NOT NULL,
        status              text NOT NULL,
        is_demo             boolean NOT NULL DEFAULT false,
        items               jsonb NOT NULL,
        subtotal_paise      integer NOT NULL,
        delivery_paise      integer NOT NULL,
        total_paise         integer NOT NULL,
        customer            jsonb NOT NULL,
        frequency           text NOT NULL,
        razorpay_order_id   text UNIQUE,
        razorpay_payment_id text,
        created_at          timestamptz NOT NULL DEFAULT now(),
        paid_at             timestamptz
      )`;
    await sql`CREATE INDEX IF NOT EXISTS orders_customer_created ON orders (customer_id, created_at DESC)`;
  })().catch((err) => {
    schemaReady = null; // retry next request
    throw err;
  });
  await schemaReady;
  return sql;
}

const iso = (d: Date | string | null) => (d == null ? null : new Date(d).toISOString());

function toOrder(r: OrderRow): Order {
  return {
    id: r.id,
    status: r.status,
    isDemo: r.is_demo,
    items: r.items,
    subtotal: r.subtotal_paise / 100,
    deliveryFee: r.delivery_paise / 100,
    total: r.total_paise / 100,
    customer: r.customer,
    frequency: r.frequency,
    paymentId: r.razorpay_payment_id,
    createdAt: iso(r.created_at)!,
    paidAt: iso(r.paid_at),
  };
}

/** Short, human-friendly id like CAL-7K2M9QXD (no 0/O/1/I to avoid misreads). */
export function newOrderId(): string {
  const alphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  const bytes = randomBytes(8);
  let s = "";
  for (const b of bytes) s += alphabet[b % alphabet.length];
  return `CAL-${s}`;
}

const CUSTOMER_ID_RE = /^[A-Za-z0-9-]{20,64}$/;

export function parseCustomerId(value: unknown): string {
  if (typeof value !== "string" || !CUSTOMER_ID_RE.test(value)) {
    throw new BadRequestError("Missing or invalid customer id.");
  }
  return value;
}

function text(v: unknown, field: string, min: number, max: number): string {
  const s = typeof v === "string" ? v.trim().replace(/\s+/g, " ") : "";
  if (s.length < min || s.length > max) throw new BadRequestError(`Please check your ${field}.`);
  return s;
}

/** Validates delivery details. Same rules as the checkout form. */
export function parseCustomer(raw: unknown): Customer {
  const c = (raw ?? {}) as Record<string, unknown>;
  const phone = String(c.phone ?? "").replace(/[\s-]/g, "").replace(/^(\+91|91|0)(?=\d{10}$)/, "");
  if (!/^[6-9]\d{9}$/.test(phone)) throw new BadRequestError("Please enter a valid 10-digit mobile number.");
  const email = text(c.email, "email", 3, 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw new BadRequestError("Please enter a valid email.");
  const pin = String(c.pin ?? "").trim();
  if (!/^[1-9]\d{5}$/.test(pin)) throw new BadRequestError("Please enter a valid 6-digit PIN code.");
  return {
    firstName: text(c.firstName, "first name", 1, 60),
    lastName: text(c.lastName, "last name", 1, 60),
    phone,
    email,
    address: text(c.address, "address", 5, 200),
    city: text(c.city, "city", 2, 60),
    pin,
  };
}

export async function insertOrder(
  sql: NeonQueryFunction<false, false>,
  o: {
    id: string;
    customerId: string;
    status: OrderStatus;
    isDemo: boolean;
    priced: PricedCart;
    customer: Customer;
    frequency: "once" | "weekly";
    razorpayOrderId: string | null;
  },
): Promise<void> {
  const paidAt = o.status === "paid" ? new Date().toISOString() : null;
  await sql`
    INSERT INTO orders (id, customer_id, status, is_demo, items, subtotal_paise, delivery_paise,
                        total_paise, customer, frequency, razorpay_order_id, paid_at)
    VALUES (${o.id}, ${o.customerId}, ${o.status}, ${o.isDemo}, ${JSON.stringify(o.priced.lines)}::jsonb,
            ${Math.round(o.priced.subtotal * 100)}, ${Math.round(o.priced.deliveryFee * 100)},
            ${o.priced.amountPaise}, ${JSON.stringify(o.customer)}::jsonb, ${o.frequency},
            ${o.razorpayOrderId}, ${paidAt})`;
}

/**
 * Marks the order for a Razorpay order as paid. Idempotent: the browser, the
 * webhook and the recovery check can all call it. Returns the Calora order id.
 */
export async function markPaid(
  sql: NeonQueryFunction<false, false>,
  razorpayOrderId: string,
  paymentId: string,
): Promise<string | null> {
  const rows = (await sql`
    UPDATE orders
       SET status = CASE WHEN status IN ('pending', 'abandoned') THEN 'paid' ELSE status END,
           razorpay_payment_id = COALESCE(razorpay_payment_id, ${paymentId}),
           paid_at = COALESCE(paid_at, now())
     WHERE razorpay_order_id = ${razorpayOrderId}
     RETURNING id`) as { id: string }[];
  return rows[0]?.id ?? null;
}

export async function listOrders(sql: NeonQueryFunction<false, false>, customerId: string): Promise<Order[]> {
  const rows = (await sql`
    SELECT * FROM orders
     WHERE customer_id = ${customerId} AND status NOT IN ('abandoned', 'pending')
     ORDER BY created_at DESC
     LIMIT 100`) as OrderRow[];
  return rows.map(toOrder);
}

export async function getOrder(
  sql: NeonQueryFunction<false, false>,
  customerId: string,
  id: string,
): Promise<Order | null> {
  const rows = (await sql`
    SELECT * FROM orders WHERE id = ${id} AND customer_id = ${customerId} LIMIT 1`) as OrderRow[];
  return rows[0] ? toOrder(rows[0]) : null;
}

/** Pending orders for this shopper, newest first, for payment recovery. */
export async function pendingForRecovery(
  sql: NeonQueryFunction<false, false>,
  customerId: string,
): Promise<{ razorpayOrderId: string; createdAt: Date }[]> {
  const rows = (await sql`
    SELECT razorpay_order_id, created_at FROM orders
     WHERE customer_id = ${customerId} AND status = 'pending' AND razorpay_order_id IS NOT NULL
     ORDER BY created_at DESC LIMIT 5`) as { razorpay_order_id: string; created_at: string }[];
  return rows.map((r) => ({ razorpayOrderId: r.razorpay_order_id, createdAt: new Date(r.created_at) }));
}

export async function markAbandoned(sql: NeonQueryFunction<false, false>, razorpayOrderId: string) {
  await sql`UPDATE orders SET status = 'abandoned' WHERE razorpay_order_id = ${razorpayOrderId} AND status = 'pending'`;
}
