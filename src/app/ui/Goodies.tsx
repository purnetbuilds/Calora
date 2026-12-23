import { createContext, useCallback, useContext, useEffect, useRef, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useCart } from "../context/CartContext";
import { tinByProduct } from "../data/tins";
import { rupees } from "../lib/orders";
import { Close } from "./icons";
import { Stepper } from "./Stepper";
import { Thumb } from "./Tin";

const Open = createContext<() => void>(() => {});
export const useOpenGoodies = () => useContext(Open);

/** Goodies is the cart: a side panel on desktop, a sheet from the bottom on phones. */
export function GoodiesProvider({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDialogElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const { items, subtotal } = useCart();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const open = useCallback(() => { if (!box.current?.open) box.current?.showModal(); }, []);
  const shut = () => box.current?.close();
  useEffect(shut, [pathname]);

  return (
    <Open.Provider value={open}>
      {children}
      <dialog ref={box} className="goodies" aria-labelledby="goodies-title" onClick={(e) => e.target === box.current && shut()}>
        <div className="sheet">
          <div className="sheet-top">
            <h2 id="goodies-title">Goodies</h2>
            <button ref={close} type="button" className="x" aria-label="Close" onClick={shut}><Close /></button>
          </div>
          {items.length ? (
            <ul className="lines">
              {items.map((i) => (
                <li key={i.id}>
                  <Thumb tin={tinByProduct(i.id)} image={i.image} />
                  <div><strong>{i.name}</strong>{rupees(i.price * i.quantity)}</div>
                  <Stepper productId={i.id} name={i.name} onEmpty={() => close.current?.focus()} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="empty">Nothing in here yet. Pick a tin and it lands right here.</p>
          )}
          {items.length ? (
            <>
              <div className="sum"><span>Total</span><span>{rupees(subtotal)}</span></div>
              <button type="button" className="pill wide" onClick={() => (pathname === "/checkout" ? (navigate("/checkout", { replace: true }), shut()) : navigate("/checkout"))}>Checkout</button>
            </>
          ) : (
            <button type="button" className="pill wide" onClick={() => (pathname === "/shop" ? shut() : navigate("/shop"))}>Pick a tin</button>
          )}
          <Link className="quiet" to="/orders" onClick={shut}>My orders</Link>
        </div>
      </dialog>
    </Open.Provider>
  );
}
