import React from "react";
import { STATUS_LABEL, type OrderStatus } from "../lib/orders";

const TONE: Record<OrderStatus, string> = {
  pending: "bg-(--color-bone) text-(--color-ink)",
  paid: "bg-(--color-gold)/15 text-[#7A5A22]",
  preparing: "bg-(--color-rose) text-(--color-burgundy)",
  out_for_delivery: "bg-[#DCE8F5] text-[#2A4A6B]",
  delivered: "bg-(--color-pistachio) text-[#2F5130]",
  cancelled: "bg-(--color-burgundy)/10 text-(--color-burgundy)",
};

export function StatusPill({ status }: { status: OrderStatus }) {
  return (
    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 whitespace-nowrap rounded-full text-[10px] uppercase tracking-[0.1em] font-semibold ${TONE[status]}`}>
      <span className="w-1.5 h-1.5 rounded-full bg-current opacity-70" aria-hidden />
      {STATUS_LABEL[status]}
    </span>
  );
}
