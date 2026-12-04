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
export function RazorpayWordmark({ tone = "dark" }: { tone?: "dark" | "light" }) {
  const color = tone === "light" ? "#FFFFFF" : `#${siRazorpay.hex}`;
  return (
    <span className="inline-flex items-center gap-1.5" aria-label="Razorpay">
      <BrandMark icon={siRazorpay} size={18} color={tone === "light" ? "#3395FF" : undefined} />
      <span
        style={{ fontFamily: "var(--font-sans)", color }}
        className="text-[15px] font-semibold tracking-[-0.01em]"
        aria-hidden
      >
        Razorpay
      </span>
    </span>
  );
}

function Chip({ children, label }: { children: React.ReactNode; label: string }) {
  return (
    <li
      title={label}
      className="h-9 min-w-[52px] px-2.5 flex items-center justify-center rounded-md bg-white border border-black/5 shadow-[0_1px_2px_rgba(0,0,0,0.06)]"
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
      className="text-[13px] font-extrabold italic tracking-tight text-[#3A3A3A]"
    >
      UPI
      <span className="inline-block w-1.5 h-1.5 ml-0.5 rotate-45 bg-[#F47C20] align-middle" />
      <span className="inline-block w-1.5 h-1.5 -ml-0.5 rotate-45 bg-[#0E8A3E] align-middle" />
    </span>
  );
}

/** Row of accepted payment methods, UPI apps first (most used in India). */
export function PaymentMethodChips({ size = "md" }: { size?: "sm" | "md" }) {
  const s = size === "sm" ? 16 : 20;
  return (
    <ul className="flex flex-wrap items-center gap-2" aria-label="Accepted payment methods">
      <Chip label="UPI"><UpiBadge /></Chip>
      <Chip label="Google Pay"><BrandMark icon={siGooglepay} size={s + 10} /></Chip>
      <Chip label="PhonePe"><BrandMark icon={siPhonepe} size={s} /></Chip>
      <Chip label="Paytm"><BrandMark icon={siPaytm} size={s + 12} /></Chip>
      <Chip label="Visa"><BrandMark icon={siVisa} size={s + 10} /></Chip>
      <Chip label="Mastercard"><BrandMark icon={siMastercard} size={s + 2} /></Chip>
    </ul>
  );
}
