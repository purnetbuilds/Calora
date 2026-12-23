import { useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useCart } from "../context/CartContext";
import { MONTHLY_TIN_PRICE } from "../data/products";
import { listWords, tinById, tinByProduct, tinName, tinProduct, TINS } from "../data/tins";
import { deliveryFor, FREE_DELIVERY_FROM } from "../lib/cart";
import { cleaned, EMPTY, FIELDS, SAMPLE, type Field, type FieldName } from "../lib/checkoutForm";
import { firstTin, parseMonthly } from "../lib/monthly";
import { rupees, saveDemoOrder } from "../lib/orders";
import { payWithRazorpay } from "../lib/razorpay";
import { useTitle } from "../lib/useTitle";
import { Stepper } from "../ui/Stepper";
import { Thumb } from "../ui/Tin";
import "./checkout.css";

/** Set VITE_PAYMENTS=on wherever Razorpay keys are added, or this page would wrongly promise not to charge. */
const PAYMENTS_ON = import.meta.env.VITE_PAYMENTS === "on";
const DEMO_NOTE = "Demo shop. You won’t be charged.";

const field = (name: FieldName) => FIELDS.find((f) => f.name === name)!;

export default function CheckoutPage() {
  useTitle("Checkout");
  const { items, subtotal, clearCart } = useCart();
  const navigate = useNavigate();
  const monthly = parseMonthly(useLocation().state?.monthly);
  const [form, setForm] = useState(EMPTY);
  const [touched, setTouched] = useState<Partial<Record<FieldName, boolean>>>({});
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);

  const delivery = deliveryFor(subtotal);
  const total = monthly ? MONTHLY_TIN_PRICE * monthly.tins : subtotal + delivery;

  if (!monthly && !items.length)
    return (
      <main className="lone">
        <h1>Nothing to send yet</h1>
        <p>Pick a tin and come back.</p>
        <Link className="pill" to="/shop">Pick a tin</Link>
      </main>
    );

  const input = ({ name, label, autoComplete, type = "text", numeric, check }: Field) => {
    const error = touched[name] ? check(form[name]) : null;
    return (
      <div key={name} className="field">
        <label htmlFor={name}>{label}</label>
        <input
          id={name} name={name} type={type} autoComplete={autoComplete} value={form[name]}
          inputMode={numeric ? "numeric" : undefined} maxLength={numeric ? 6 : 254}
          onChange={(e) => setForm({ ...form, [name]: numeric ? e.target.value.replace(/\D/g, "") : e.target.value })}
          onBlur={() => form[name] && setTouched((t) => ({ ...t, [name]: true }))}
          aria-invalid={error ? true : undefined} aria-describedby={error ? `${name}-error` : undefined}
        />
        {error && <span className="err" id={`${name}-error`}>{error}</span>}
      </div>
    );
  };

  const placed = (id: string) => navigate(`/orders/${id}`, { state: { justPlaced: true }, replace: true });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const wrong = FIELDS.find((f) => f.check(form[f.name]));
    if (wrong) {
      setTouched(Object.fromEntries(FIELDS.map((f) => [f.name, true])));
      document.getElementById(wrong.name)?.focus();
      return;
    }
    const customer = cleaned(form);
    if (monthly) {
      const p = tinProduct(firstTin(monthly));
      const { id, name, calories, image } = p;
      return placed(saveDemoOrder({
        items: [{ id, name, calories, image, price: MONTHLY_TIN_PRICE, quantity: monthly.tins }],
        subtotal: total, deliveryFee: 0, total, customer, monthly: { surprise: monthly.pick === "any", avoid: monthly.avoid },
      }));
    }
    setBusy(true);
    setProblem("");
    const outcome = await payWithRazorpay({ items: items.map(({ id, quantity }) => ({ id, quantity })), customer, frequency: "once" }).catch(
      () => ({ status: "failed", message: "Something went wrong. Please try again." }) as const,
    );
    setBusy(false);
    if (outcome.status === "dismissed") return setProblem("Payment canceled. Your tins are still here.");
    if (outcome.status === "failed") return setProblem(outcome.message);
    const id = outcome.orderId ?? saveDemoOrder({ items, subtotal, deliveryFee: delivery, total, customer });
    placed(id); // Leave first, so the empty cart never flashes "Nothing to send yet".
    clearCart();
  };

  const picked = monthly && tinById(monthly.pick);
  return (
    <main className="checkout">
      <form id="checkout" noValidate onSubmit={submit}>
        <h1 ref={heading}>Where to?</h1>
        {(!PAYMENTS_ON || monthly) && (
          <div className="sample">
            <p role="status">{form === SAMPLE ? "Filled in with a made-up address." : "This is a demo shop, so no real details needed."}</p>
            <button type="button" className="pill" onClick={() => { setForm(form === SAMPLE ? EMPTY : SAMPLE); setTouched({}); }}>{form === SAMPLE ? "Clear" : "Fill it for me"}</button>
          </div>
        )}
        <div className="pair">{input(field("firstName"))}{input(field("lastName"))}</div>
        {input(field("phone"))}
        {input(field("email"))}
        {input(field("address"))}
        <div className="pair">{input(field("city"))}{input(field("pin"))}</div>
      </form>

      <aside className="order" aria-label="Your order">
        <h2>{monthly ? "Every month" : "Your tins"}</h2>
        <ul className="lines">
          {monthly ? (
            <li>
              <Thumb tin={picked || TINS[0]} />
              <div>
                <strong>{picked ? tinName(picked) : "Surprise tin"}</strong>
                {monthly.tins} {monthly.tins === 1 ? "tin" : "tins"}{monthly.avoid.length > 0 && `, no ${listWords(monthly.avoid).replace(" and ", " or ")}`}
              </div>
            </li>
          ) : (
            items.map((i) => (
              <li key={i.id}>
                <Thumb tin={tinByProduct(i.id)} image={i.image} />
                <div><strong>{i.name}</strong>{rupees(i.price * i.quantity)}</div>
                <Stepper productId={i.id} name={i.name} onEmpty={() => heading.current?.closest("main")?.querySelector<HTMLElement>(".order .pill")?.focus()} />
              </li>
            ))
          )}
        </ul>
        <dl>
          <div><dt>Delivery</dt><dd>{monthly ? "Included" : delivery ? rupees(delivery) : "Free"}</dd></div>
          <div className="total"><dt>{monthly ? "Each month" : "Total"}</dt><dd>{rupees(total)}</dd></div>
        </dl>
        <button className="pill wide" form="checkout" disabled={busy}>{busy ? "One moment" : `${monthly ? "Start for" : "Pay"} ${rupees(total)}`}</button>
        <p className="problem" role="alert">{problem}</p>
        {!monthly && delivery > 0 && <p className="fine">{rupees(FREE_DELIVERY_FROM - subtotal)} more and delivery is free.</p>}
        <p className="fine">{PAYMENTS_ON && !monthly ? "You’ll pick UPI, card or netbanking in Razorpay’s window." : DEMO_NOTE}</p>
        {monthly && <Link className="quiet" to="/plans">Change plan</Link>}
      </aside>
    </main>
  );
}
