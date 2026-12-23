// Browser side of order history. Shoppers have no accounts yet, so each
// browser gets a random id that the server uses to find "my orders".

export type OrderStatus =
  | "pending"
  | "paid"
  | "preparing"
  | "out_for_delivery"
  | "delivered"
  | "cancelled";

export interface OrderItem {
  id: string;
  name: string;
  price: number;
  calories: number;
  image: string;
  quantity: number;
}

export interface Order {
  id: string;
  status: OrderStatus;
  isDemo: boolean;
  items: OrderItem[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  customer: {
    firstName: string;
    lastName: string;
    phone: string;
    email: string;
    address: string;
    city: string;
    pin: string;
  };
  frequency: "once" | "weekly";
  paymentId: string | null;
  createdAt: string;
  paidAt: string | null;
  /** Set for a monthly tin. Those are always demo orders kept in this browser. */
  monthly?: { surprise: boolean; avoid: string[] };
}

const CUSTOMER_KEY = "calora_customer_id";

export function getCustomerId(): string {
  try {
    let id = localStorage.getItem(CUSTOMER_KEY);
    if (!id || !/^[A-Za-z0-9-]{20,64}$/.test(id)) {
      id = crypto.randomUUID();
      localStorage.setItem(CUSTOMER_KEY, id);
    }
    return id;
  } catch {
    // Storage blocked: orders still work for this visit, history won't persist.
    return (window as unknown as { __caloraCid?: string }).__caloraCid ??= crypto.randomUUID();
  }
}

/** Steps shown on the order tracker, in order. */
export const STATUS_STEPS: { status: OrderStatus; label: string }[] = [
  { status: "paid", label: "Order placed" },
  { status: "preparing", label: "Preparing" },
  { status: "out_for_delivery", label: "Out for delivery" },
  { status: "delivered", label: "Delivered" },
];

export const STATUS_LABEL: Record<OrderStatus, string> = {
  pending: "Awaiting payment",
  paid: "Order placed",
  preparing: "Preparing",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

class OrderError extends Error {
  constructor(message: string, readonly code?: string) {
    super(message);
  }
}

async function get<T>(params: Record<string, string>): Promise<T> {
  const qs = new URLSearchParams(params);
  // The customer id unlocks this shopper's orders, so it goes in a header, not the URL (which ends up in logs).
  const res = await fetch(`/api/orders${qs.size ? `?${qs}` : ""}`, {
    headers: { Accept: "application/json", "X-Calora-Customer": getCustomerId() },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new OrderError(body?.message ?? "Could not load your orders.", body?.error);
  return body as T;
}

/*
 * Demo orders. With no order database the server saves nothing, so the browser keeps the order itself.
 * Monthly tins are kept here too: the server can only charge once, so they never start a payment.
 */
const DEMO_KEY = "calora_demo_orders";

/** Reads saved demo orders, dropping anything damaged. Never throws. */
export function parseDemoOrders(raw: string | null): Order[] {
  try {
    const saved: unknown = JSON.parse(raw ?? "[]");
    return Array.isArray(saved)
      ? saved.filter((o) => o && typeof o.id === "string" && typeof o.total === "number" && Array.isArray(o.items) && o.items.length > 0 && o.customer && !Number.isNaN(Date.parse(o.createdAt)))
      : [];
  } catch {
    return [];
  }
}

let unsaved: Order[] = []; // Storage blocked: orders last until the page is closed.
const demoOrders = () => {
  try {
    return [...unsaved, ...parseDemoOrders(localStorage.getItem(DEMO_KEY))];
  } catch {
    return unsaved;
  }
};

/** Same shape of id as the server's: no 0, O, 1 or I. */
export function newDemoId(): string {
  const alphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  return `CAL-${Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => alphabet[b % alphabet.length]).join("")}`;
}

export function saveDemoOrder(order: Pick<Order, "items" | "subtotal" | "deliveryFee" | "total" | "customer" | "monthly">): string {
  const now = new Date().toISOString();
  const saved: Order = { ...order, id: newDemoId(), status: "paid", isDemo: true, frequency: "once", paymentId: null, createdAt: now, paidAt: now };
  try {
    localStorage.setItem(DEMO_KEY, JSON.stringify([saved, ...parseDemoOrders(localStorage.getItem(DEMO_KEY))].slice(0, 50)));
  } catch {
    unsaved = [saved, ...unsaved];
  }
  return saved.id;
}

/** Newest first. A server without a database still shows this browser's demo orders. */
export async function fetchOrders(): Promise<Order[]> {
  const mine = demoOrders();
  const saved = await get<{ orders: Order[] }>({}).then(
    (b) => b.orders,
    (error: OrderError) => {
      if (error.code === "orders_not_configured" || mine.length) return [];
      throw error;
    },
  );
  return [...mine, ...saved].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

/** An order kept in this browser, or null. Lets the order page draw at once, with no loading step. */
export const demoOrder = (id: string) => demoOrders().find((o) => o.id === id) ?? null;

export const fetchOrder = async (id: string): Promise<Order> => demoOrder(id) ?? (await get<{ order: Order }>({ id })).order;

export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

export const rupees = (n: number) => `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
