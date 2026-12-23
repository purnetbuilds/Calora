import { PRODUCTS_BY_ID } from "../data/products";

export interface CartItem {
  id: string;
  name: string;
  price: number;
  image: string;
  calories: number;
  quantity: number;
}

/** The server refuses more than this. Must match MAX_QUANTITY_PER_ITEM in api/_lib/razorpay.ts. */
export const MAX_PER_ITEM = 50;

/** Must match FREE_DELIVERY_THRESHOLD and DELIVERY_FEE in api/_lib/razorpay.ts (the server is what charges). */
export const FREE_DELIVERY_FROM = 2000;
export const DELIVERY_FEE = 250;
export const deliveryFor = (subtotal: number) => (subtotal >= FREE_DELIVERY_FROM ? 0 : DELIVERY_FEE);

/**
 * Reads a saved cart. Names and prices come from the catalog, so an old saved price can't show,
 * and products that no longer exist are dropped because the server would refuse the whole order.
 */
export function parseCart(raw: string | null): CartItem[] {
  let saved: unknown;
  try {
    saved = raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
  if (!Array.isArray(saved)) return [];
  return saved.reduce<CartItem[]>((cart, i) => {
    const ok = i && typeof i.id === "string" && Number.isInteger(i.quantity) && i.quantity > 0;
    return ok && !cart.some((c) => c.id === i.id) ? withQuantity(cart, i.id, i.quantity) : cart;
  }, []);
}

export function withQuantity(cart: CartItem[], id: string, quantity: number): CartItem[] {
  if (quantity < 1) return cart.filter((i) => i.id !== id);
  const amount = Math.min(MAX_PER_ITEM, quantity);
  if (cart.some((i) => i.id === id)) return cart.map((i) => (i.id === id ? { ...i, quantity: amount } : i));
  const p = PRODUCTS_BY_ID.get(id);
  if (!p) return cart;
  return [...cart, { id, name: p.name, price: p.price, image: p.image, calories: p.calories, quantity: amount }];
}
