import React, { useEffect, useMemo, useRef, useState } from "react";
import { useCart } from "../context/CartContext";
import { Trash2, Plus, Minus, ShieldCheck, Truck, MapPin, Lock, Check, Phone, Mail } from "lucide-react";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { payWithRazorpay, type CustomerDetails } from "../lib/razorpay";
import { PaymentMethodChips, RazorpayWordmark } from "../components/PaymentLogos";
import { ALL_PRODUCTS } from "../data/products";

// Must match FREE_DELIVERY_THRESHOLD in api/_lib/razorpay.ts (the server is what charges).
const FREE_DELIVERY_THRESHOLD = 2000;

type FieldName = keyof CustomerDetails;

// Same rules the server enforces in api/_lib/orders.ts.
const VALIDATORS: Record<FieldName, (v: string) => string | null> = {
  firstName: (v) => (v.trim() ? null : "Enter your first name"),
  lastName: (v) => (v.trim() ? null : "Enter your last name"),
  phone: (v) => (/^[6-9]\d{9}$/.test(normalisePhone(v)) ? null : "Enter a 10-digit mobile number"),
  email: (v) => (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) ? null : "Enter a valid email, like you@example.com"),
  address: (v) => (v.trim().length >= 5 ? null : "Enter your house number and street"),
  city: (v) => (v.trim().length >= 2 ? null : "Enter your city"),
  pin: (v) => (/^[1-9]\d{5}$/.test(v.trim()) ? null : "PIN code is 6 digits"),
};

function normalisePhone(v: string) {
  return v.replace(/[\s-]/g, "").replace(/^(\+91|91|0)(?=\d{10}$)/, "");
}

const EMPTY_FORM: Record<FieldName, string> = { firstName: "", lastName: "", phone: "", email: "", address: "", city: "", pin: "" };
const FIELD_ORDER: FieldName[] = ["firstName", "lastName", "phone", "email", "address", "city", "pin"];

// Raised card on the bone page band: lifts each section off the background.
const CARD =
  "bg-(--color-cream) border border-(--color-border) rounded-xl shadow-[0_1px_2px_rgba(43,32,18,0.04),0_12px_32px_-16px_rgba(43,32,18,0.22)]";

const INPUT =
  "w-full px-3.5 py-2.5 rounded-md border border-(--color-border) bg-white/70 outline-none text-sm text-(--color-ink) placeholder:text-(--color-taupe)/80 font-light focus:border-(--color-ink) focus:bg-white focus:ring-2 focus:ring-(--color-gold)/25 transition-all duration-200";

const LABEL = "text-[11px] uppercase tracking-[0.1em] text-(--color-taupe) font-medium";

function SectionHeading({ step, title, aside }: { step: number; title: string; aside?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 pb-5 mb-6 border-b border-(--color-border)">
      <span
        style={{ fontFamily: "var(--font-sans)" }}
        className="w-7 h-7 rounded-full bg-(--color-ink) text-(--color-cream) flex items-center justify-center text-xs font-medium"
      >
        {step}
      </span>
      <h2 style={{ fontFamily: "var(--font-display)" }} className="text-2xl font-light text-(--color-ink)">
        {title}
      </h2>
      {aside && <div className="ml-auto">{aside}</div>}
    </div>
  );
}

export default function CheckoutPage() {
  const { items, updateQuantity, removeFromCart, addToCart, subtotal, clearCart, cartCount } = useCart();
  const navigate = useNavigate();
  const deliveryFee = subtotal >= FREE_DELIVERY_THRESHOLD ? 0 : 250;
  const total = subtotal + deliveryFee;
  const toFree = Math.max(0, FREE_DELIVERY_THRESHOLD - subtotal);
  const freeProgress = Math.min(100, (subtotal / FREE_DELIVERY_THRESHOLD) * 100);

  const [isProcessing, setIsProcessing] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [touched, setTouched] = useState<Partial<Record<FieldName, boolean>>>({});
  const errors = useMemo(
    () => Object.fromEntries(FIELD_ORDER.map((f) => [f, VALIDATORS[f](form[f])])) as Record<FieldName, string | null>,
    [form],
  );
  const formValid = FIELD_ORDER.every((f) => !errors[f]);
  const showError = (f: FieldName) => (touched[f] ? errors[f] : null);

  const fieldProps = (f: FieldName) => ({
    id: f,
    name: f,
    value: form[f],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
      let v = e.target.value;
      // The +91 prefix is shown beside the field, so drop a typed or pasted one.
      if (f === "phone") v = v.replace(/^\s*\+\s*91/, "").replace(/[^\d ]/g, "").trimStart();
      if (f === "pin") v = v.replace(/\D/g, "");
      setForm((prev) => ({ ...prev, [f]: v }));
    },
    onBlur: () => setTouched((t) => ({ ...t, [f]: true })),
    "aria-invalid": showError(f) ? true : undefined,
    "aria-describedby": showError(f) ? `${f}-error` : undefined,
  });

  // Free-delivery unlock: celebrate only when the cart crosses the line, not on load.
  const reduceMotion = useReducedMotion();
  const [celebrate, setCelebrate] = useState(false);
  const prevSubtotal = useRef(subtotal);
  useEffect(() => {
    const crossed = prevSubtotal.current < FREE_DELIVERY_THRESHOLD && subtotal >= FREE_DELIVERY_THRESHOLD;
    prevSubtotal.current = subtotal;
    if (crossed) setCelebrate(true);
  }, [subtotal]);
  useEffect(() => {
    if (!celebrate) return;
    const t = setTimeout(() => setCelebrate(false), 2400);
    return () => clearTimeout(t);
  }, [celebrate]);

  // Treats that would close the gap to free delivery: the cheapest ones that
  // get there on their own first, then the priciest of the rest.
  const suggestions = useMemo(() => {
    if (toFree <= 0) return [];
    const inCart = new Set(items.map((i) => i.id));
    const pool = ALL_PRODUCTS.filter((p) => !inCart.has(p.id));
    const closes = pool.filter((p) => p.price >= toFree).sort((a, b) => a.price - b.price);
    const rest = pool.filter((p) => p.price < toFree).sort((a, b) => b.price - a.price);
    return [...closes, ...rest].slice(0, 3);
  }, [items, toFree]);

  const handleCheckout = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isProcessing) return;
    if (!formValid) {
      setTouched(Object.fromEntries(FIELD_ORDER.map((f) => [f, true])));
      const first = FIELD_ORDER.find((f) => errors[f]);
      if (first) document.getElementById(first)?.focus();
      return;
    }
    const data = new FormData(e.currentTarget);
    const customer: CustomerDetails = {
      firstName: form.firstName.trim(),
      lastName: form.lastName.trim(),
      phone: normalisePhone(form.phone),
      email: form.email.trim(),
      address: form.address.trim(),
      city: form.city.trim(),
      pin: form.pin.trim(),
    };

    setIsProcessing(true);
    try {
      const outcome = await payWithRazorpay({
        items: items.map(({ id, quantity }) => ({ id, quantity })),
        customer,
        frequency: data.get("frequency") === "weekly" ? "weekly" : "once",
      });

      switch (outcome.status) {
        case "paid":
        case "demo":
          clearCart();
          if (outcome.orderId) {
            navigate(`/orders/${outcome.orderId}`, { state: { justPlaced: true } });
          } else {
            // Demo site with no order database: nothing to show in history.
            toast.success("Demo order placed — no payment taken", {
              description: "Online payments and order history aren't switched on for this site yet.",
            });
          }
          break;
        case "dismissed":
          toast("Payment cancelled. Your cart is still here.");
          break;
        case "failed":
          toast.error(outcome.message);
          break;
      }
    } finally {
      setIsProcessing(false);
    }
  };

  if (items.length === 0) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-6 px-4 bg-(--color-cream)">
        <div className="w-20 h-20 rounded-full bg-(--color-bone) flex items-center justify-center">
          <ShoppingBagIcon size={32} className="text-(--color-ink)" />
        </div>
        <div className="text-center flex flex-col gap-2">
          <h1 style={{ fontFamily: "var(--font-display)" }} className="text-3xl font-light text-(--color-ink)">
            Your cart is empty
          </h1>
          <p style={{ fontFamily: "var(--font-sans)" }} className="text-sm font-light text-(--color-taupe) max-w-md">
            Looks like you haven't added any treats yet. Head back to the shop to find your favourites.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Link
            to="/shop"
            style={{ fontFamily: "var(--font-sans)" }}
            className="px-6 py-3 rounded-md bg-(--color-ink) text-(--color-cream) text-xs uppercase tracking-[0.14em] font-medium border border-(--color-ink) hover:bg-(--color-cream) hover:text-(--color-ink) transition-all duration-300"
          >
            Start Shopping
          </Link>
          <Link
            to="/orders"
            style={{ fontFamily: "var(--font-sans)" }}
            className="px-6 py-3 rounded-md text-(--color-ink) text-xs uppercase tracking-[0.14em] font-medium border border-(--color-border) hover:border-(--color-ink) transition-all duration-300"
          >
            My Orders
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-(--color-bone)/60">
      <div className="max-w-[1440px] mx-auto px-4 lg:px-8 py-12">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
          <div className="flex flex-col gap-1">
            <p style={{ fontFamily: "var(--font-sans)" }} className="text-xs uppercase tracking-[0.18em] text-(--color-gold) font-medium">
              Review &amp; Pay
            </p>
            <h1 style={{ fontFamily: "var(--font-display)" }} className="text-4xl sm:text-5xl font-light text-(--color-ink)">
              Checkout
            </h1>
          </div>
          <span
            style={{ fontFamily: "var(--font-sans)" }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-(--color-pistachio) text-(--color-ink) text-[11px] uppercase tracking-[0.1em] font-medium"
          >
            <Lock size={12} /> Secure checkout
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* Left Column */}
          <div className="lg:col-span-7 flex flex-col gap-8">
            {/* Items */}
            <section className={`${CARD} p-6 sm:p-8`}>
              <SectionHeading
                step={1}
                title="Your Items"
                aside={
                  <span style={{ fontFamily: "var(--font-sans)" }} className="text-xs text-(--color-taupe)">
                    {cartCount} {cartCount === 1 ? "item" : "items"}
                  </span>
                }
              />

              <ul className="flex flex-col divide-y divide-(--color-border)">
                {items.map((item) => (
                  <li key={item.id} className="flex gap-4 sm:gap-5 py-4 first:pt-0 last:pb-0">
                    <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-lg overflow-hidden bg-(--color-bone) shrink-0">
                      <img src={item.image} alt={item.name} className="w-full h-full object-cover" />
                    </div>

                    <div className="flex flex-col flex-grow justify-between min-w-0">
                      <div className="flex justify-between items-start gap-3">
                        <div className="flex flex-col gap-1 min-w-0">
                          <h3 style={{ fontFamily: "var(--font-serif)" }} className="font-medium text-lg leading-tight text-(--color-ink)">
                            {item.name}
                          </h3>
                          <span style={{ fontFamily: "var(--font-sans)" }} className="text-[11px] text-(--color-taupe)">
                            ₹{item.price.toFixed(0)} each · {item.calories} cal
                          </span>
                        </div>
                        <p style={{ fontFamily: "var(--font-serif)" }} className="font-semibold text-lg text-(--color-ink) whitespace-nowrap">
                          ₹{(item.price * item.quantity).toFixed(2)}
                        </p>
                      </div>

                      <div className="flex justify-between items-center mt-3">
                        <div className="flex items-center rounded-full border border-(--color-border) bg-white/70">
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.id, item.quantity - 1)}
                            className="w-8 h-8 rounded-full flex items-center justify-center text-(--color-taupe) hover:text-(--color-ink) hover:bg-(--color-bone) transition-all duration-200"
                            aria-label="Decrease quantity"
                          >
                            <Minus size={13} />
                          </button>
                          <span style={{ fontFamily: "var(--font-sans)" }} className="text-xs w-6 text-center font-medium text-(--color-ink)">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.id, item.quantity + 1)}
                            className="w-8 h-8 rounded-full flex items-center justify-center text-(--color-taupe) hover:text-(--color-ink) hover:bg-(--color-bone) transition-all duration-200"
                            aria-label="Increase quantity"
                          >
                            <Plus size={13} />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => removeFromCart(item.id)}
                          className="text-(--color-taupe) hover:text-(--color-burgundy) transition-colors duration-300 p-2"
                          aria-label="Remove item"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </section>

            <form id="checkout-form" onSubmit={handleCheckout} noValidate className="flex flex-col gap-8">
              {/* Delivery Details */}
              <section className={`${CARD} p-6 sm:p-8`}>
                <SectionHeading step={2} title="Delivery Details" />

                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-5 gap-y-4" style={{ fontFamily: "var(--font-sans)" }}>
                  <Field label="First Name" name="firstName" error={showError("firstName")}>
                    <input {...fieldProps("firstName")} type="text" autoComplete="given-name" placeholder="Jane" className={inputClass(showError("firstName"))} />
                  </Field>
                  <Field label="Last Name" name="lastName" error={showError("lastName")}>
                    <input {...fieldProps("lastName")} type="text" autoComplete="family-name" placeholder="Doe" className={inputClass(showError("lastName"))} />
                  </Field>
                  <Field label="Mobile Number" name="phone" error={showError("phone")} hint="For delivery updates">
                    <div className="relative">
                      <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 text-(--color-taupe) pointer-events-none" size={14} />
                      <span className="absolute left-9 top-1/2 -translate-y-1/2 text-sm text-(--color-ink)/70 pointer-events-none">+91</span>
                      <input {...fieldProps("phone")} type="tel" inputMode="numeric" autoComplete="tel-national" maxLength={14} placeholder="98765 43210" className={`${inputClass(showError("phone"))} pl-[4.25rem]`} />
                    </div>
                  </Field>
                  <Field label="Email" name="email" error={showError("email")} hint="We'll send your receipt here">
                    <div className="relative">
                      <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 text-(--color-taupe) pointer-events-none" size={14} />
                      <input {...fieldProps("email")} type="email" inputMode="email" autoComplete="email" placeholder="you@example.com" className={`${inputClass(showError("email"))} pl-10`} />
                    </div>
                  </Field>
                  <Field label="Address" name="address" error={showError("address")} className="md:col-span-2">
                    <div className="relative">
                      <MapPin className="absolute left-3.5 top-1/2 -translate-y-1/2 text-(--color-taupe) pointer-events-none" size={15} />
                      <input {...fieldProps("address")} type="text" autoComplete="street-address" placeholder="Flat 4B, 12 Hill Road, Bandra West" className={`${inputClass(showError("address"))} pl-10`} />
                    </div>
                  </Field>
                  <Field label="City" name="city" error={showError("city")}>
                    <input {...fieldProps("city")} type="text" autoComplete="address-level2" placeholder="Mumbai" className={inputClass(showError("city"))} />
                  </Field>
                  <Field label="PIN Code" name="pin" error={showError("pin")}>
                    <input {...fieldProps("pin")} type="text" inputMode="numeric" autoComplete="postal-code" maxLength={6} placeholder="400050" className={inputClass(showError("pin"))} />
                  </Field>
                </div>

                <fieldset className="flex flex-col gap-3 mt-7" style={{ fontFamily: "var(--font-sans)" }}>
                  <legend className={`${LABEL} mb-3`}>Delivery Frequency</legend>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {[
                      { value: "once", title: "One-time Order", note: "Standard delivery", noteClass: "text-(--color-taupe)", checked: true },
                      { value: "weekly", title: "Weekly Subscription", note: "Save 10%", noteClass: "text-(--color-pistachio-deep) font-medium", checked: false },
                    ].map((o) => (
                      <label
                        key={o.value}
                        className="relative flex items-center gap-3 p-4 rounded-lg border border-(--color-border) bg-white/60 cursor-pointer hover:border-(--color-taupe) transition-all duration-200 has-[:checked]:border-(--color-ink) has-[:checked]:bg-(--color-ivory) has-[:checked]:shadow-[inset_0_0_0_1px_var(--color-ink)]"
                      >
                        <input type="radio" name="frequency" value={o.value} defaultChecked={o.checked} className="accent-(--color-ink) w-4 h-4" />
                        <span className="flex flex-col gap-0.5">
                          <span className="text-xs font-medium text-(--color-ink) uppercase tracking-[0.08em]">{o.title}</span>
                          <span className={`text-[11px] ${o.noteClass}`}>{o.note}</span>
                        </span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              </section>

              {/* Payment — dark card so it reads as the decisive step */}
              <section
                className="rounded-xl overflow-hidden bg-(--color-espresso) text-(--color-cream) shadow-[0_20px_44px_-20px_rgba(26,18,16,0.6)]"
                aria-labelledby="payment-heading"
              >
                <div className="p-6 sm:p-8 flex flex-col gap-6">
                  <div className="flex items-center gap-3">
                    <span
                      style={{ fontFamily: "var(--font-sans)" }}
                      className="w-7 h-7 shrink-0 rounded-full bg-(--color-gold) text-(--color-espresso) flex items-center justify-center text-xs font-semibold"
                    >
                      3
                    </span>
                    <h2 id="payment-heading" style={{ fontFamily: "var(--font-display)" }} className="text-2xl font-light">
                      Payment
                    </h2>
                    {/* Stacks label over wordmark on phones so the heading row stays one line */}
                    <span className="ml-auto shrink-0 inline-flex flex-col items-end gap-1 sm:flex-row sm:items-center sm:gap-2 px-2.5 py-1.5 rounded-lg bg-white/[0.07] ring-1 ring-white/10">
                      <span style={{ fontFamily: "var(--font-sans)" }} className="text-[8.5px] leading-none uppercase tracking-[0.14em] text-white/55">
                        Powered by
                      </span>
                      <RazorpayWordmark tone="light" size="sm" />
                    </span>
                  </div>

                  <PaymentMethodChips />

                  <p style={{ fontFamily: "var(--font-sans)" }} className="text-sm font-light text-white/75 leading-relaxed">
                    Pay with UPI, cards, netbanking or wallets. You'll pick your method in Razorpay's secure window
                    after you tap <span className="text-white font-medium">Pay</span>. Calora never sees your card details.
                  </p>
                </div>

                <div
                  style={{ fontFamily: "var(--font-sans)" }}
                  className="px-6 sm:px-8 py-3.5 bg-black/25 border-t border-white/10 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[11px] text-white/65"
                >
                  <span className="inline-flex items-center gap-1.5"><ShieldCheck size={13} className="text-(--color-pistachio)" /> PCI-DSS compliant</span>
                  <span className="inline-flex items-center gap-1.5"><Lock size={12} className="text-(--color-pistachio)" /> 256-bit encryption</span>
                </div>
              </section>
            </form>
          </div>

          {/* Right Column - Order Summary */}
          <div className="lg:col-span-5 lg:sticky lg:top-24">
            <div className={`${CARD} overflow-hidden`}>
              <div className="h-1 bg-gradient-to-r from-(--color-gold) via-(--color-rose) to-(--color-pistachio-deep)" />
              <div className="p-6 sm:p-8 flex flex-col gap-6" style={{ fontFamily: "var(--font-sans)" }}>
                <h2 style={{ fontFamily: "var(--font-display)" }} className="text-2xl font-light text-(--color-ink)">
                  Order Summary
                </h2>

                {/* Free-delivery progress */}
                <FreeDeliveryMeter
                  toFree={toFree}
                  progress={freeProgress}
                  celebrate={celebrate}
                  reduceMotion={!!reduceMotion}
                  suggestions={suggestions}
                  onAdd={(p) => addToCart({ id: p.id, name: p.name, price: p.price, image: p.image, calories: p.calories })}
                />

                <dl className="flex flex-col gap-3 pb-5 border-b border-dashed border-(--color-border)">
                  <div className="flex justify-between">
                    <dt className="text-xs text-(--color-taupe) uppercase tracking-[0.1em]">Subtotal</dt>
                    <dd style={{ fontFamily: "var(--font-serif)" }} className="text-base text-(--color-ink)">₹{subtotal.toFixed(2)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-xs text-(--color-taupe) uppercase tracking-[0.1em]">Delivery</dt>
                    <dd style={{ fontFamily: "var(--font-serif)" }} className={`text-base ${deliveryFee === 0 ? "text-(--color-pistachio-deep) font-semibold" : "text-(--color-ink)"}`}>
                      {deliveryFee === 0 ? "Free" : `₹${deliveryFee.toFixed(2)}`}
                    </dd>
                  </div>
                </dl>

                <div className="flex justify-between items-baseline">
                  <span className="text-xs text-(--color-ink) uppercase tracking-[0.14em] font-semibold">Total</span>
                  <span style={{ fontFamily: "var(--font-serif)" }} className="text-3xl font-semibold text-(--color-ink)">₹{total.toFixed(2)}</span>
                </div>

                <button
                  type="submit"
                  form="checkout-form"
                  disabled={isProcessing || !formValid}
                  aria-describedby={!formValid ? "pay-hint" : undefined}
                  className="self-center px-10 py-4 rounded-lg bg-(--color-ink) text-(--color-cream) text-sm uppercase tracking-[0.14em] font-semibold hover:bg-(--color-espresso) active:scale-[0.99] shadow-[0_10px_24px_-10px_rgba(43,32,18,0.55)] transition-all duration-200 disabled:opacity-60 disabled:cursor-not-allowed inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  <Lock size={15} />
                  {isProcessing ? "Processing…" : `Pay ₹${total.toFixed(2)}`}
                </button>
                {!formValid && (
                  <p id="pay-hint" className="-mt-3 text-center text-[11px] text-(--color-ink)/70">
                    Fill in your delivery details to pay
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function inputClass(error: string | null) {
  return error
    ? `${INPUT} border-(--color-burgundy)/60 focus:border-(--color-burgundy) focus:ring-(--color-burgundy)/15`
    : INPUT;
}

function Field({
  label,
  name,
  error,
  hint,
  className = "",
  children,
}: {
  label: string;
  name: string;
  error: string | null;
  hint?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={name} className={LABEL}>{label}</label>
      {children}
      <p
        id={`${name}-error`}
        className={`min-h-4 text-[11px] leading-4 ${error ? "text-(--color-burgundy)" : "text-(--color-ink)/55"}`}
        aria-live="polite"
      >
        {error ?? hint ?? ""}
      </p>
    </div>
  );
}

type Suggestion = (typeof ALL_PRODUCTS)[number];

function FreeDeliveryMeter({
  toFree,
  progress,
  celebrate,
  reduceMotion,
  suggestions,
  onAdd,
}: {
  toFree: number;
  progress: number;
  celebrate: boolean;
  reduceMotion: boolean;
  suggestions: Suggestion[];
  onAdd: (p: Suggestion) => void;
}) {
  const unlocked = toFree <= 0;
  return (
    <div
      className={`relative rounded-lg p-4 flex flex-col gap-2.5 transition-colors duration-500 ${
        unlocked ? "bg-(--color-pistachio)/55" : "bg-(--color-ivory)"
      }`}
    >
      <div className="flex items-center gap-2 text-xs text-(--color-ink)" aria-live="polite">
        {unlocked ? (
          <>
            <span className="relative inline-flex">
              <motion.span
                key={celebrate ? "pop" : "still"}
                initial={celebrate && !reduceMotion ? { scale: 0, rotate: -45 } : false}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: "spring", stiffness: 520, damping: 14 }}
                className="w-5 h-5 rounded-full bg-(--color-pistachio-deep) text-white inline-flex items-center justify-center"
              >
                <Check size={12} strokeWidth={3} />
              </motion.span>
              <AnimatePresence>
                {celebrate && !reduceMotion && <Burst />}
              </AnimatePresence>
            </span>
            <span className="font-medium">
              {celebrate ? "Free delivery unlocked!" : "You've unlocked free delivery"}
            </span>
          </>
        ) : (
          <>
            <Truck size={14} className="text-(--color-gold)" />
            <span>
              Add <strong className="font-semibold">₹{toFree.toFixed(0)}</strong> more for free delivery
            </span>
          </>
        )}
      </div>
      <div
        className="h-1.5 rounded-full bg-(--color-border) overflow-hidden"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(progress)}
        aria-label="Progress to free delivery"
      >
        <div
          className={`h-full rounded-full transition-[width,background-color] duration-700 ease-out ${
            unlocked ? "bg-(--color-pistachio-deep)" : "bg-(--color-gold)"
          } ${celebrate && !reduceMotion ? "calora-shimmer" : ""}`}
          style={{ width: `${progress}%` }}
        />
      </div>

      {suggestions.length > 0 && (
        <div className="flex flex-col gap-2 pt-1.5">
          <p className="text-[10px] uppercase tracking-[0.12em] text-(--color-ink)/60 font-medium">Add a treat to get there</p>
          <ul className="flex flex-col gap-1.5">
            {suggestions.map((p) => (
              <li key={p.id} className="flex items-center gap-3 rounded-md bg-white/70 p-1.5 pr-2">
                <img src={p.image} alt="" className="w-9 h-9 rounded object-cover shrink-0" loading="lazy" />
                <span className="flex-1 min-w-0 flex flex-col">
                  <span className="text-xs text-(--color-ink) truncate">{p.name}</span>
                  <span className="text-[11px] text-(--color-ink)/60">₹{p.price}{p.price >= toFree ? " · unlocks free delivery" : ""}</span>
                </span>
                <button
                  type="button"
                  onClick={() => onAdd(p)}
                  className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full border border-(--color-ink)/20 text-[11px] font-medium text-(--color-ink) hover:bg-(--color-ink) hover:text-(--color-cream) transition-colors duration-200 cursor-pointer"
                  aria-label={`Add ${p.name}, ₹${p.price}`}
                >
                  <Plus size={12} /> Add
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/** Small confetti burst around the unlock tick. */
function Burst() {
  const colors = ["var(--color-gold)", "var(--color-pistachio-deep)", "var(--color-rose)", "var(--color-burgundy)"];
  return (
    <span className="pointer-events-none absolute inset-0" aria-hidden>
      {Array.from({ length: 10 }, (_, i) => {
        const angle = (i / 10) * Math.PI * 2;
        const dist = 18 + (i % 3) * 6;
        return (
          <motion.span
            key={i}
            className="absolute left-1/2 top-1/2 w-1.5 h-1.5 -ml-[3px] -mt-[3px] rounded-full"
            style={{ background: colors[i % colors.length] }}
            initial={{ x: 0, y: 0, scale: 1, opacity: 1 }}
            animate={{ x: Math.cos(angle) * dist, y: Math.sin(angle) * dist, scale: 0.4, opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
          />
        );
      })}
    </span>
  );
}

function ShoppingBagIcon({ size, className }: { size?: number; className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size || 24}
      height={size || 24}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
      <path d="M3 6h18" />
      <path d="M16 10a4 4 0 0 1-8 0" />
    </svg>
  );
}
