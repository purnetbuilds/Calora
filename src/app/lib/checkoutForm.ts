import type { CustomerDetails } from "./razorpay";

export type FieldName = keyof CustomerDetails;

export function normalisePhone(v: string) {
  return v.replace(/[\s-]/g, "").replace(/^(\+91|91|0)(?=\d{10}$)/, "");
}

export interface Field {
  name: FieldName;
  label: string;
  autoComplete: string;
  type?: "text" | "tel" | "email";
  numeric?: boolean;
  /** Returns what to fix, or null. Same rules the server enforces in api/_lib/orders.ts. */
  check: (value: string) => string | null;
}

const between = (v: string, min: number, max: number) => v.trim().length >= min && v.trim().length <= max;

export const FIELDS: Field[] = [
  { name: "firstName", label: "First name", autoComplete: "given-name", check: (v) => (between(v, 1, 60) ? null : "Enter your first name") },
  { name: "lastName", label: "Last name", autoComplete: "family-name", check: (v) => (between(v, 1, 60) ? null : "Enter your last name") },
  { name: "phone", label: "Mobile number", autoComplete: "tel", type: "tel", check: (v) => (/^[6-9]\d{9}$/.test(normalisePhone(v)) ? null : "Enter a 10-digit mobile number") },
  { name: "email", label: "Email", autoComplete: "email", type: "email", check: (v) => (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) ? null : "Enter a valid email, like you@example.com") },
  { name: "address", label: "House and street", autoComplete: "street-address", check: (v) => (between(v, 5, 200) ? null : "Enter your house number and street") },
  { name: "city", label: "City", autoComplete: "address-level2", check: (v) => (between(v, 2, 60) ? null : "Enter your city") },
  { name: "pin", label: "PIN code", autoComplete: "postal-code", numeric: true, check: (v) => (/^[1-9]\d{5}$/.test(v.trim()) ? null : "PIN code is 6 digits") },
];

export const EMPTY: CustomerDetails = { firstName: "", lastName: "", phone: "", email: "", address: "", city: "", pin: "" };

/** For people who are only looking around. */
export const SAMPLE: CustomerDetails = {
  firstName: "Asha", lastName: "Sample", phone: "98765 43210", email: "asha@example.com",
  address: "12 Biscuit Lane", city: "Mumbai", pin: "400001",
};

export const cleaned = (form: CustomerDetails): CustomerDetails => ({
  ...(Object.fromEntries(Object.entries(form).map(([k, v]) => [k, v.trim()])) as unknown as CustomerDetails),
  phone: normalisePhone(form.phone),
});
