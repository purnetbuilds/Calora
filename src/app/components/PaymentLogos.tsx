import React from "react";
import {
  siGooglepay,
  siMastercard,
  siPaytm,
  siPhonepe,
  siRazorpay,
  siVisa,
  type SimpleIcon,
} from "simple-icons";

// Official brand marks from simple-icons (CC0 paths). UPI isn't in the set,
// so it renders as a text badge rather than a hand-drawn copy of its logo.

function BrandMark({ icon, size = 18, color }: { icon: SimpleIcon; size?: number; color?: string }) {
  return (
    <svg
      role="img"
      aria-label={icon.title}
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill={color ?? `#${icon.hex}`}
      className="shrink-0"
    >
      <path d={icon.path} />
    </svg>
  );
}

/** Razorpay mark + wordmark. `tone="light"` for dark backgrounds. */
export function RazorpayWordmark({ tone = "dark", size = "md" }: { tone?: "dark" | "light"; size?: "sm" | "md" }) {
  const sm = size === "sm";
  const color = tone === "light" ? "#FFFFFF" : `#${siRazorpay.hex}`;
  return (
    <span className={`inline-flex items-center ${sm ? "gap-1" : "gap-1.5"}`} aria-label="Razorpay">
      <BrandMark icon={siRazorpay} size={sm ? 13 : 18} color={tone === "light" ? "#3395FF" : undefined} />
      <span
        style={{ fontFamily: "var(--font-sans)", color }}
        className={`${sm ? "text-[13px]" : "text-[15px]"} font-semibold tracking-[-0.01em] leading-none`}
        aria-hidden
      >
        Razorpay
      </span>
    </span>
  );
}

function Chip({ children, label, index }: { children: React.ReactNode; label: string; index: number }) {
  return (
    <li
      title={label}
      style={{ zIndex: index + 1 }}
      className="relative -ml-2 first:ml-0 h-11 w-11 shrink-0 flex items-center justify-center rounded-full bg-white ring-[2.5px] ring-(--color-espresso) shadow-[-3px_0_6px_rgba(0,0,0,0.28)] transition-transform duration-200 ease-out hover:-translate-y-0.5"
    >
      {children}
    </li>
  );
}

function UpiBadge() {
  return (
    <span
      aria-label="UPI"
      style={{ fontFamily: "var(--font-sans)" }}
      className="text-[11px] font-extrabold italic tracking-tight text-[#3A3A3A] whitespace-nowrap"
    >
      UPI
      <span className="inline-block w-1 h-1 ml-px rotate-45 bg-[#F47C20] align-middle" />
      <span className="inline-block w-1 h-1 rotate-45 bg-[#0E8A3E] align-middle" />
    </span>
  );
}

const METHODS: { label: string; node: React.ReactNode }[] = [
  { label: "UPI", node: <UpiBadge /> },
  { label: "Google Pay", node: <BrandMark icon={siGooglepay} size={28} /> },
  { label: "PhonePe", node: <BrandMark icon={siPhonepe} size={20} /> },
  { label: "Paytm", node: <BrandMark icon={siPaytm} size={28} /> },
  { label: "Visa", node: <BrandMark icon={siVisa} size={26} /> },
  { label: "Mastercard", node: <BrandMark icon={siMastercard} size={22} /> },
];

/**
 * Accepted payment methods as an overlapping stack of round chips, UPI apps
 * first (most used in India). Each chip overlaps the next just enough to keep
 * every logo recognisable while taking a fraction of the width.
 */
export function PaymentMethodChips() {
  return (
    <ul className="flex items-center" aria-label="Accepted payment methods">
      {METHODS.map((m, i) => (
        <Chip key={m.label} label={m.label} index={i}>
          {m.node}
        </Chip>
      ))}
    </ul>
  );
}
