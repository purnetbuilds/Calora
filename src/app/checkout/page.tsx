import React, { useState } from "react";
import { useCart } from "../context/CartContext";
import { Trash2, Plus, Minus, ShieldCheck, Truck, MapPin, Lock, Check } from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { payWithRazorpay } from "../lib/razorpay";
import { PaymentMethodChips, RazorpayWordmark } from "../components/PaymentLogos";

const FREE_DELIVERY_THRESHOLD = 4000;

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
  const { items, updateQuantity, removeFromCart, subtotal, clearCart, cartCount } = useCart();
  const deliveryFee = subtotal > FREE_DELIVERY_THRESHOLD ? 0 : 250;
  const total = subtotal + deliveryFee;
  const toFree = Math.max(0, FREE_DELIVERY_THRESHOLD - subtotal);
  const freeProgress = Math.min(100, (subtotal / FREE_DELIVERY_THRESHOLD) * 100);

  const [isProcessing, setIsProcessing] = useState(false);

  const handleCheckout = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isProcessing) return;
    const form = new FormData(e.currentTarget);
    const customerName = `${form.get("firstName") ?? ""} ${form.get("lastName") ?? ""}`.trim();

    setIsProcessing(true);
    try {
      const outcome = await payWithRazorpay({
        items: items.map(({ id, quantity }) => ({ id, quantity })),
        customerName,
      });

      switch (outcome.status) {
        case "paid":
          clearCart();
          toast.success("Payment received — your order is placed!", {
            description: `Payment ID: ${outcome.paymentId}`,
          });
          break;
        case "demo":
          // Payments not configured on this deployment: simulate, and say so plainly.
          await new Promise((r) => setTimeout(r, 1200));
          clearCart();
          toast.success("Demo order placed — no payment taken", {
            description: "Online payments aren't switched on for this site yet, so nothing was charged.",
          });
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
        <Link
          to="/"
          style={{ fontFamily: "var(--font-sans)" }}
          className="px-6 py-3 rounded-md bg-(--color-ink) text-(--color-cream) text-xs uppercase tracking-[0.14em] font-medium border border-(--color-ink) hover:bg-(--color-cream) hover:text-(--color-ink) transition-all duration-300"
        >
          Start Shopping
        </Link>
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

            <form id="checkout-form" onSubmit={handleCheckout} className="flex flex-col gap-8">
              {/* Delivery Details */}
              <section className={`${CARD} p-6 sm:p-8`}>
                <SectionHeading step={2} title="Delivery Details" />

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5" style={{ fontFamily: "var(--font-sans)" }}>
                  {[
                    { id: "firstName", label: "First Name", placeholder: "Jane", autoComplete: "given-name" },
                    { id: "lastName", label: "Last Name", placeholder: "Doe", autoComplete: "family-name" },
                  ].map((f) => (
                    <div key={f.id} className="flex flex-col gap-1.5">
                      <label htmlFor={f.id} className={LABEL}>{f.label}</label>
                      <input required id={f.id} name={f.id} type="text" autoComplete={f.autoComplete} placeholder={f.placeholder} className={INPUT} />
                    </div>
                  ))}

                  <div className="md:col-span-2 flex flex-col gap-1.5">
                    <label htmlFor="address" className={LABEL}>Address</label>
                    <div className="relative">
                      <MapPin className="absolute left-3.5 top-1/2 -translate-y-1/2 text-(--color-taupe) pointer-events-none" size={15} />
                      <input required id="address" name="address" type="text" autoComplete="street-address" placeholder="123 Donut Lane" className={`${INPUT} pl-10`} />
                    </div>
                  </div>

                  {[
                    { id: "city", label: "City", placeholder: "Mumbai", autoComplete: "address-level2", inputMode: undefined },
                    { id: "zip", label: "PIN Code", placeholder: "400001", autoComplete: "postal-code", inputMode: "numeric" as const },
                  ].map((f) => (
                    <div key={f.id} className="flex flex-col gap-1.5">
                      <label htmlFor={f.id} className={LABEL}>{f.label}</label>
                      <input required id={f.id} name={f.id} type="text" autoComplete={f.autoComplete} inputMode={f.inputMode} placeholder={f.placeholder} className={INPUT} />
                    </div>
                  ))}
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
                  <div className="flex flex-wrap items-center gap-3">
                    <span
                      style={{ fontFamily: "var(--font-sans)" }}
                      className="w-7 h-7 rounded-full bg-(--color-gold) text-(--color-espresso) flex items-center justify-center text-xs font-semibold"
                    >
                      3
                    </span>
                    <h2 id="payment-heading" style={{ fontFamily: "var(--font-display)" }} className="text-2xl font-light">
                      Payment
                    </h2>
                    <span className="ml-auto inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 ring-1 ring-white/15">
                      <span style={{ fontFamily: "var(--font-sans)" }} className="text-[10px] uppercase tracking-[0.12em] text-white/60">
                        Powered by
                      </span>
                      <RazorpayWordmark tone="light" />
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
                <div className="rounded-lg bg-(--color-ivory) p-4 flex flex-col gap-2.5">
                  <div className="flex items-center gap-2 text-xs text-(--color-ink)">
                    {toFree > 0 ? (
                      <>
                        <Truck size={14} className="text-(--color-gold)" />
                        <span>
                          Add <strong className="font-semibold">₹{toFree.toFixed(0)}</strong> more for free delivery
                        </span>
                      </>
                    ) : (
                      <>
                        <Check size={14} className="text-(--color-pistachio-deep)" />
                        <span className="font-medium">You've unlocked free delivery</span>
                      </>
                    )}
                  </div>
                  <div className="h-1.5 rounded-full bg-(--color-border) overflow-hidden" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(freeProgress)} aria-label="Progress to free delivery">
                    <div
                      className="h-full rounded-full bg-(--color-pistachio-deep) transition-[width] duration-500 ease-out"
                      style={{ width: `${freeProgress}%` }}
                    />
                  </div>
                </div>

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
                  disabled={isProcessing}
                  className="w-full py-4 rounded-lg bg-(--color-ink) text-(--color-cream) text-sm uppercase tracking-[0.14em] font-semibold hover:bg-(--color-espresso) active:scale-[0.99] shadow-[0_10px_24px_-10px_rgba(43,32,18,0.55)] transition-all duration-200 disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Lock size={15} />
                  {isProcessing ? "Processing…" : `Pay ₹${total.toFixed(2)}`}
                </button>

                <div className="flex flex-col items-center gap-2.5 pt-1">
                  <span className="text-[10px] uppercase tracking-[0.14em] text-(--color-taupe)">We accept</span>
                  <PaymentMethodChips size="sm" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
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
