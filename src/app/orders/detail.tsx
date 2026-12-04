import React, { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { motion, useReducedMotion } from "motion/react";
import { ArrowLeft, Check, Copy, MapPin, Phone, Mail, Repeat } from "lucide-react";
import { toast } from "sonner";
import { fetchOrder, formatDate, rupees, STATUS_STEPS, type Order } from "../lib/orders";
import { StatusPill } from "./StatusPill";
import { DemoTag } from "./page";

const CARD =
  "bg-(--color-cream) border border-(--color-border) rounded-xl shadow-[0_1px_2px_rgba(43,32,18,0.04),0_12px_32px_-16px_rgba(43,32,18,0.22)]";
const LABEL = "text-[11px] uppercase tracking-[0.1em] text-(--color-ink)/60 font-medium";

export default function OrderDetailPage() {
  const { id = "" } = useParams();
  const justPlaced = (useLocation().state as { justPlaced?: boolean } | null)?.justPlaced === true;
  const reduceMotion = useReducedMotion();
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setOrder(null);
    setError(null);
    fetchOrder(id)
      .then((o) => alive && setOrder(o))
      .catch((e: Error) => alive && setError(e.message));
    return () => {
      alive = false;
    };
  }, [id]);

  return (
    <div className="bg-(--color-bone)/60 flex-1" style={{ fontFamily: "var(--font-sans)" }}>
      <div className="max-w-3xl mx-auto px-4 lg:px-8 py-10 flex flex-col gap-6">
        <Link to="/orders" className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.12em] text-(--color-ink)/70 hover:text-(--color-ink) w-fit">
          <ArrowLeft size={14} /> All orders
        </Link>

        {error && <div className={`${CARD} p-6 text-sm text-(--color-burgundy)`} role="alert">{error}</div>}
        {!error && !order && <div className={`${CARD} h-72 animate-pulse`} aria-busy="true" aria-label="Loading order" />}

        {order && (
          <>
            {justPlaced && (
              <motion.section
                initial={reduceMotion ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                className="rounded-xl bg-(--color-espresso) text-(--color-cream) p-6 sm:p-8 flex items-center gap-5 shadow-[0_20px_44px_-20px_rgba(26,18,16,0.6)]"
                aria-live="polite"
              >
                <motion.span
                  initial={reduceMotion ? false : { scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ type: "spring", stiffness: 420, damping: 14, delay: 0.15 }}
                  className="w-12 h-12 shrink-0 rounded-full bg-(--color-pistachio-deep) flex items-center justify-center"
                >
                  <Check size={24} strokeWidth={3} className="text-white" />
                </motion.span>
                <div className="flex flex-col gap-1">
                  <h1 style={{ fontFamily: "var(--font-display)" }} className="text-2xl sm:text-3xl font-light">
                    Thank you, {order.customer.firstName}! Your order is placed.
                  </h1>
                  <p className="text-sm text-white/70">
                    {order.isDemo
                      ? "This was a demo order: online payments aren't switched on yet, so nothing was charged."
                      : `We've received your payment. A receipt is on its way to ${order.customer.email}.`}
                  </p>
                </div>
              </motion.section>
            )}

            <section className={`${CARD} p-6 sm:p-8 flex flex-col gap-6`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex flex-col gap-1">
                  <span className={LABEL}>Order</span>
                  <div className="flex items-center gap-2">
                    <h2 style={{ fontFamily: "var(--font-display)" }} className="text-3xl font-light text-(--color-ink)">{order.id}</h2>
                    <CopyButton value={order.id} label="Copy order number" />
                  </div>
                  <span className="text-xs text-(--color-ink)/60">Placed {formatDate(order.createdAt)}</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusPill status={order.status} />
                  {order.isDemo && <DemoTag />}
                </div>
              </div>

              <Tracker order={order} />
            </section>

            <section className={`${CARD} p-6 sm:p-8 flex flex-col gap-4`}>
              <h3 style={{ fontFamily: "var(--font-display)" }} className="text-2xl font-light text-(--color-ink)">Items</h3>
              <ul className="flex flex-col divide-y divide-(--color-border)">
                {order.items.map((i) => (
                  <li key={i.id} className="flex items-center gap-4 py-3 first:pt-0 last:pb-0">
                    <img src={i.image} alt="" className="w-14 h-14 rounded-lg object-cover bg-(--color-bone) shrink-0" loading="lazy" />
                    <div className="flex-1 min-w-0 flex flex-col">
                      <span style={{ fontFamily: "var(--font-serif)" }} className="text-base text-(--color-ink)">{i.name}</span>
                      <span className="text-[11px] text-(--color-ink)/60">{i.quantity} × ₹{i.price} · {i.calories} cal each</span>
                    </div>
                    <span style={{ fontFamily: "var(--font-serif)" }} className="font-semibold text-(--color-ink)">{rupees(i.price * i.quantity)}</span>
                  </li>
                ))}
              </ul>
              <dl className="flex flex-col gap-2 pt-4 border-t border-dashed border-(--color-border) text-sm">
                <Row label="Subtotal" value={rupees(order.subtotal)} />
                <Row label="Delivery" value={order.deliveryFee === 0 ? "Free" : rupees(order.deliveryFee)} />
                <div className="flex justify-between items-baseline pt-2">
                  <dt className="text-xs uppercase tracking-[0.14em] font-semibold text-(--color-ink)">Total</dt>
                  <dd style={{ fontFamily: "var(--font-serif)" }} className="text-2xl font-semibold text-(--color-ink)">{rupees(order.total)}</dd>
                </div>
              </dl>
            </section>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <section className={`${CARD} p-6 flex flex-col gap-3`}>
                <h3 className={LABEL}>Delivering to</h3>
                <p className="text-sm text-(--color-ink) font-medium">{order.customer.firstName} {order.customer.lastName}</p>
                <p className="flex gap-2 text-sm text-(--color-ink)/80">
                  <MapPin size={14} className="mt-0.5 shrink-0 text-(--color-gold)" />
                  <span>{order.customer.address}, {order.customer.city} {order.customer.pin}</span>
                </p>
                <p className="flex gap-2 text-sm text-(--color-ink)/80"><Phone size={14} className="mt-0.5 shrink-0 text-(--color-gold)" />+91 {order.customer.phone}</p>
                <p className="flex gap-2 text-sm text-(--color-ink)/80 break-all"><Mail size={14} className="mt-0.5 shrink-0 text-(--color-gold)" />{order.customer.email}</p>
              </section>
              <section className={`${CARD} p-6 flex flex-col gap-3`}>
                <h3 className={LABEL}>Payment</h3>
                <p className="text-sm text-(--color-ink)">
                  {order.isDemo ? "Demo order, not charged" : order.paidAt ? `Paid ${formatDate(order.paidAt)}` : "Awaiting payment"}
                </p>
                {order.paymentId && (
                  <div className="flex items-center gap-2 text-xs text-(--color-ink)/70">
                    <span>Payment ID <span className="font-mono text-(--color-ink)">{order.paymentId}</span></span>
                    <CopyButton value={order.paymentId} label="Copy payment ID" />
                  </div>
                )}
                <p className="flex items-center gap-2 text-sm text-(--color-ink)/80">
                  <Repeat size={14} className="text-(--color-gold)" />
                  {order.frequency === "weekly" ? "Weekly subscription" : "One-time order"}
                </p>
              </section>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <dt className="text-xs uppercase tracking-[0.1em] text-(--color-ink)/60">{label}</dt>
      <dd style={{ fontFamily: "var(--font-serif)" }} className="text-(--color-ink)">{value}</dd>
    </div>
  );
}

function CopyButton({ value, label }: { value: string; label: string }) {
  return (
    <button
      type="button"
      onClick={() => navigator.clipboard.writeText(value).then(() => toast.success("Copied"), () => toast.error("Couldn't copy"))}
      className="p-1.5 rounded-md text-(--color-ink)/50 hover:text-(--color-ink) hover:bg-(--color-bone) transition-colors cursor-pointer"
      aria-label={label}
      title={label}
    >
      <Copy size={13} />
    </button>
  );
}

/** Horizontal (vertical on phones) progress through placed → delivered. */
function Tracker({ order }: { order: Order }) {
  if (order.status === "cancelled") {
    return <p className="text-sm text-(--color-burgundy)">This order was cancelled. If you were charged, the refund goes back to your original payment method.</p>;
  }
  if (order.status === "pending") {
    return <p className="text-sm text-(--color-ink)/70">We're waiting for Razorpay to confirm your payment. This page updates when you reload it.</p>;
  }
  const current = STATUS_STEPS.findIndex((s) => s.status === order.status);
  return (
    <ol className="grid grid-cols-1 sm:grid-cols-4 gap-3 sm:gap-0" aria-label="Order progress">
      {STATUS_STEPS.map((step, i) => {
        const done = i <= current;
        const isCurrent = i === current;
        return (
          <li key={step.status} className="relative flex sm:flex-col items-center sm:items-start gap-3 sm:gap-2" aria-current={isCurrent ? "step" : undefined}>
            {i > 0 && (
              <span
                className={`hidden sm:block absolute top-[11px] h-0.5 rounded-full ${done ? "bg-(--color-pistachio-deep)" : "bg-(--color-border)"}`}
                style={{ left: "calc(-100% + 1.75rem)", right: "calc(100% + 0.25rem)" }}
                aria-hidden
              />
            )}
            <span
              className={`relative z-10 w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                done ? "bg-(--color-pistachio-deep) text-white" : "bg-(--color-bone) text-(--color-ink)/40"
              } ${isCurrent ? "ring-4 ring-(--color-pistachio)" : ""}`}
            >
              {done ? <Check size={13} strokeWidth={3} /> : <span className="w-1.5 h-1.5 rounded-full bg-current" />}
            </span>
            <span className={`text-xs ${done ? "text-(--color-ink) font-medium" : "text-(--color-ink)/55"}`}>{step.label}</span>
          </li>
        );
      })}
    </ol>
  );
}
