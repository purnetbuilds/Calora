import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, Package } from "lucide-react";
import { fetchOrders, formatDate, rupees, type Order } from "../lib/orders";
import { StatusPill } from "./StatusPill";

const CARD =
  "bg-(--color-cream) border border-(--color-border) rounded-xl shadow-[0_1px_2px_rgba(43,32,18,0.04),0_12px_32px_-16px_rgba(43,32,18,0.22)]";

export default function OrdersPage() {
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    fetchOrders()
      .then((o) => alive && setOrders(o))
      .catch((e: Error) => alive && setError(e.message));
    return () => {
      alive = false;
    };
  }, []);

  return (
    <div className="bg-(--color-bone)/60 flex-1" style={{ fontFamily: "var(--font-sans)" }}>
      <div className="max-w-3xl mx-auto px-4 lg:px-8 py-12">
        <div className="flex flex-col gap-1 mb-8">
          <p className="text-xs uppercase tracking-[0.18em] text-(--color-gold) font-medium">Your account</p>
          <h1 style={{ fontFamily: "var(--font-display)" }} className="text-4xl sm:text-5xl font-light text-(--color-ink)">
            My Orders
          </h1>
          <p className="text-xs text-(--color-ink)/60 mt-1">Orders placed from this browser.</p>
        </div>

        {error && (
          <div className={`${CARD} p-6 text-sm text-(--color-burgundy)`} role="alert">{error}</div>
        )}

        {!error && orders === null && (
          <ul className="flex flex-col gap-4" aria-busy="true" aria-label="Loading orders">
            {[0, 1, 2].map((i) => (
              <li key={i} className={`${CARD} h-28 animate-pulse`} />
            ))}
          </ul>
        )}

        {orders && orders.length === 0 && (
          <div className={`${CARD} p-10 flex flex-col items-center text-center gap-4`}>
            <div className="w-16 h-16 rounded-full bg-(--color-bone) flex items-center justify-center">
              <Package size={26} className="text-(--color-ink)" />
            </div>
            <div className="flex flex-col gap-1">
              <h2 style={{ fontFamily: "var(--font-display)" }} className="text-2xl font-light text-(--color-ink)">No orders yet</h2>
              <p className="text-sm text-(--color-ink)/65">When you place an order, it will show up here.</p>
            </div>
            <Link
              to="/shop"
              className="mt-2 px-6 py-3 rounded-md bg-(--color-ink) text-(--color-cream) text-xs uppercase tracking-[0.14em] font-medium hover:bg-(--color-espresso) transition-colors"
            >
              Browse treats
            </Link>
          </div>
        )}

        {orders && orders.length > 0 && (
          <ul className="flex flex-col gap-4">
            {orders.map((o) => {
              const count = o.items.reduce((n, i) => n + i.quantity, 0);
              return (
                <li key={o.id}>
                  <Link
                    to={`/orders/${o.id}`}
                    className={`${CARD} group flex items-start gap-3.5 sm:gap-4 p-4 sm:p-5 hover:border-(--color-ink)/30 hover:-translate-y-0.5 transition-all duration-200`}
                  >
                    {/* Fanned thumbnails: 2 on phones, 3 from sm up */}
                    <div className="flex -space-x-5 sm:-space-x-4 shrink-0 pt-0.5">
                      {o.items.slice(0, 3).map((i, idx) => (
                        <img
                          key={i.id}
                          src={i.image}
                          alt=""
                          style={{ zIndex: 3 - idx }}
                          className={`relative w-12 h-12 sm:w-14 sm:h-14 rounded-lg object-cover ring-2 ring-(--color-cream) bg-(--color-bone) ${idx === 2 ? "hidden sm:block" : ""}`}
                          loading="lazy"
                        />
                      ))}
                    </div>
                    <div className="flex-1 min-w-0 flex flex-col gap-1.5">
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="text-sm font-medium text-(--color-ink)">{o.id}</span>
                        <span style={{ fontFamily: "var(--font-serif)" }} className="text-base sm:text-lg font-semibold text-(--color-ink) whitespace-nowrap">
                          {rupees(o.total)}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <StatusPill status={o.status} />
                        {o.isDemo && <DemoTag />}
                      </div>
                      <span className="text-xs text-(--color-ink)/65 truncate">
                        {count} {count === 1 ? "item" : "items"} · {o.items.map((i) => i.name).join(", ")}
                      </span>
                      <span className="text-[11px] text-(--color-ink)/55">{formatDate(o.createdAt)}</span>
                    </div>
                    <ChevronRight size={16} className="shrink-0 self-center text-(--color-ink)/40 group-hover:text-(--color-ink) group-hover:translate-x-0.5 transition-all" />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

export function DemoTag() {
  return (
    <span className="whitespace-nowrap px-2 py-0.5 rounded-full border border-dashed border-(--color-ink)/30 text-[10px] uppercase tracking-[0.1em] text-(--color-ink)/65">
      Demo · not charged
    </span>
  );
}
