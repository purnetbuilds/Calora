import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { listWords, tinByProduct, TINS } from "../data/tins";
import { still } from "../lib/motion";
import { demoOrder, fetchOrder, formatDate, rupees, STATUS_LABEL, STATUS_STEPS, type Order } from "../lib/orders";
import { useTitle } from "../lib/useTitle";
import { Lid, OpenTin, tinColors } from "../ui/Tin";
import "./orders.css";

const WIDTHS = [360, 360, 310, 270, 240, 215];
const HEADLINE: Partial<Record<Order["status"], string>> = {
  pending: "Waiting for payment",
  out_for_delivery: "Nearly there",
  delivered: "Open them up",
  cancelled: "This order was canceled",
};

/** The lids get their moment here: each one drops in spinning and seals its tin. */
function seal(root: HTMLElement) {
  const tins = [...root.querySelectorAll<HTMLElement>(".sealed-tin")];
  tins.forEach((t, i) => {
    const delay = 420 + i * 230;
    t.querySelector(".lid")!.animate([{ transform: "translateY(-260%) rotate(-620deg) scale(1.25)" }, { transform: "rotate(0deg) scale(1.1)", offset: 0.8, easing: "ease-in" }, { transform: "none" }], { duration: 820, delay, easing: "cubic-bezier(.35,.2,.5,1)", fill: "backwards" });
    t.querySelector(".tin")!.animate([{ transform: "none" }, { transform: "scale(1.09,.88)", offset: 0.25 }, { transform: "translateY(-5%) scale(.97,1.04)", offset: 0.6 }, { transform: "none" }], { duration: 400, delay: delay + 790, easing: "ease-out" });
  });
  root.querySelector(".words")!.animate([{ opacity: 0, transform: "translateY(26px)" }, { opacity: 1, transform: "none" }], { duration: 420, delay: 1060 + tins.length * 230, easing: "cubic-bezier(.2,.8,.2,1)", fill: "backwards" });
}

export default function OrderDetailPage() {
  const { id = "" } = useParams();
  const location = useLocation();
  const [order, setOrder] = useState<Order | null>(() => demoOrder(id));
  const [problem, setProblem] = useState("");
  const page = useRef<HTMLElement>(null);
  const sealed = useRef(false);
  useTitle(order ? `Order ${order.id}` : "Order");

  useEffect(() => {
    let here = true;
    setProblem("");
    fetchOrder(id).then((o) => here && setOrder(o), (e: Error) => here && setProblem(e.message));
    return () => { here = false; };
  }, [id]);

  useLayoutEffect(() => {
    if (!order || sealed.current || !location.state?.justPlaced || still()) return;
    sealed.current = true;
    seal(page.current!);
    // So a reload or the back button shows the sealed tins without the show. React Router keeps page state in `usr`.
    window.history.replaceState({ ...window.history.state, usr: null }, "");
  }, [order, location.state]);

  if (!order)
    return (
      <main className="lone">
        {problem ? <><h1>We can’t find that order</h1><p role="alert">{problem}</p><Link className="pill" to="/orders">My orders</Link></> : <p role="status">Looking for your tins</p>}
      </main>
    );

  const tins = order.items.flatMap((i) => { const tin = tinByProduct(i.id); return tin ? [{ tin, n: i.quantity }] : []; });
  const step = STATUS_STEPS.findIndex((s) => s.status === order.status);
  const { firstName, address, city, pin } = order.customer;
  const headline = HEADLINE[order.status] ?? (order.monthly ? "Your first tin is sealed" : "Sealed and ready");

  return (
    <main ref={page} className="placed">
      <section className="sealed" style={{ ...tinColors((tins[0] ?? { tin: TINS[0] }).tin), "--w": `${WIDTHS[tins.length]}px` } as React.CSSProperties}>
        {tins.length > 0 && (
          <div className="sealed-row">
            {tins.map(({ tin, n }) => (
              <div key={tin.id} className="sealed-tin">
                <OpenTin tin={tin}><Lid tin={tin} /></OpenTin>
                {n > 1 && <span className="count" aria-label={`${n} tins`}>{n}</span>}
              </div>
            ))}
          </div>
        )}
        <div className="words">
          <h1>{headline}</h1>
          <p>{order.status === "cancelled" ? <>Order <span className="code">{order.id}</span>.</> : <>Thanks, {firstName}. Order <span className="code">{order.id}</span> is going to {city}{order.monthly && ", then a new one every month"}.</>}</p>
          {step >= 0 && (
            <ol className="track" aria-label="Order progress">
              {STATUS_STEPS.map((s, i) => <li key={s.status} className={i <= step ? "on" : undefined} aria-current={i === step ? "step" : undefined}>{s.label}</li>)}
            </ol>
          )}
          <div className="acts"><Link className="pill cream" to="/shop">Back to Shop</Link><Link className="pill line" to="/orders">My orders</Link></div>
        </div>
      </section>

      <section className="receipt" aria-labelledby="receipt-title">
        <h2 id="receipt-title">{order.monthly ? "Every month" : "Receipt"}</h2>
        <dl>
          {order.items.map((i) => (
            <div key={i.id}><dt>{i.quantity} × {order.monthly?.surprise ? `Surprise tin, starting with ${i.name}` : i.name}</dt><dd>{rupees(i.price * i.quantity)}</dd></div>
          ))}
          {order.monthly && order.monthly.avoid.length > 0 && <div><dt>Never with</dt><dd>{listWords(order.monthly.avoid)}</dd></div>}
          <div><dt>Delivery</dt><dd>{order.deliveryFee ? rupees(order.deliveryFee) : order.monthly ? "Included" : "Free"}</dd></div>
          <div className="total"><dt>{order.monthly ? "Each month" : "Total"}</dt><dd>{rupees(order.total)}</dd></div>
        </dl>
        <p>Going to {address}, {city} {pin}</p>
        <p>{STATUS_LABEL[order.status]} on {formatDate(order.paidAt ?? order.createdAt)}{order.isDemo && ". Demo order, nothing was charged."}</p>
      </section>
    </main>
  );
}
