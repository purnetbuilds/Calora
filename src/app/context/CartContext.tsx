import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { MAX_PER_ITEM, parseCart, withQuantity, type CartItem } from "../lib/cart";

export type { CartItem };

interface CartContextType {
  items: CartItem[];
  /** Changes how many of one product are in the cart. Zero removes it. */
  setQuantity: (productId: string, quantity: number) => void;
  quantityOf: (productId: string) => number;
  clearCart: () => void;
  cartCount: number;
  subtotal: number;
}

const CartContext = createContext<CartContextType | undefined>(undefined);
const STORAGE_KEY = "calora_cart_v1";

const load = () => {
  try {
    return parseCart(localStorage.getItem(STORAGE_KEY));
  } catch {
    return []; // Storage blocked (private mode)
  }
};

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(load);

  // Saved, so the cart survives reloads and direct links to /checkout.
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Storage full or blocked: the cart still works for this visit.
    }
  }, [items]);

  // Keep several open tabs in sync.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) setItems(load());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const setQuantity = useCallback((id: string, quantity: number) => setItems((now) => withQuantity(now, id, quantity)), []);
  const clearCart = useCallback(() => setItems([]), []);

  const value = useMemo(
    () => ({
      items,
      setQuantity,
      clearCart,
      quantityOf: (id: string) => items.find((i) => i.id === id)?.quantity ?? 0,
      cartCount: items.reduce((n, i) => n + i.quantity, 0),
      subtotal: items.reduce((n, i) => n + i.price * i.quantity, 0),
    }),
    [items, setQuantity, clearCart],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error("useCart must be used within a CartProvider");
  return context;
}

export { MAX_PER_ITEM };
