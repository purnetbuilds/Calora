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

async function get<T>(params: Record<string, string>): Promise<T> {
  const qs = new URLSearchParams(params);
  // The customer id unlocks this shopper's orders, so it goes in a header, not the URL (which ends up in logs).
  const res = await fetch(`/api/orders${qs.size ? `?${qs}` : ""}`, {
    headers: { Accept: "application/json", "X-Calora-Customer": getCustomerId() },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body?.message ?? "Could not load orders.");
  return body as T;
}

export const fetchOrders = () => get<{ orders: Order[] }>({}).then((b) => b.orders);
export const fetchOrder = (id: string) => get<{ order: Order }>({ id }).then((b) => b.order);

export const formatDate = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });

export const rupees = (n: number) => `₹${n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
