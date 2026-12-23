import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parseCustomer } from "../api/_lib/orders";
import { cleaned, FIELDS, SAMPLE } from "../src/app/lib/checkoutForm";
import { demoOrder, fetchOrder, fetchOrders, newDemoId, parseDemoOrders, saveDemoOrder } from "../src/app/lib/orders";

const draft = { items: [{ id: "tin-lemon", name: "Lemon Star", price: 680, calories: 66, image: "x", quantity: 1 }], subtotal: 680, deliveryFee: 250, total: 930, customer: SAMPLE };
const answer = (status: number, body: unknown) => vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(body), { status })));

beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) });
});
afterEach(() => vi.unstubAllGlobals());

describe("demo orders", () => {
  it("are kept in the browser and shown when the server has no database", async () => {
    answer(503, { error: "orders_not_configured", message: "no" });
    const id = saveDemoOrder(draft);
    expect(id).toMatch(/^CAL-[2-9A-HJ-NP-Z]{8}$/);
    expect(demoOrder(id)).toMatchObject({ isDemo: true, status: "paid", total: 930 });
    expect((await fetchOrders()).map((o) => o.id)).toEqual([id]);
    expect((await fetchOrder(id)).id).toBe(id);
  });
  it("sit beside saved orders, newest first", async () => {
    const id = saveDemoOrder(draft);
    answer(200, { orders: [{ id: "CAL-OLD", createdAt: "2020-01-01T00:00:00Z" }, { id: "CAL-NEW", createdAt: "2999-01-01T00:00:00Z" }] });
    expect((await fetchOrders()).map((o) => o.id)).toEqual(["CAL-NEW", id, "CAL-OLD"]);
  });
  it("a real failure is still reported", async () => {
    answer(500, { error: "server_error", message: "Something went wrong." });
    await expect(fetchOrders()).rejects.toThrow("Something went wrong.");
  });
  it("damaged storage is ignored", () => {
    for (const bad of [null, "", "{", "{}", "[null]", '[{"id":"x"}]']) expect(parseDemoOrders(bad), String(bad)).toEqual([]);
  });
  it("ids differ", () => expect(new Set(Array.from({ length: 200 }, newDemoId)).size).toBe(200));
});

describe("checkout form", () => {
  it("the server accepts whatever the form accepts", () => {
    for (const f of FIELDS) expect(f.check(SAMPLE[f.name]), f.name).toBeNull();
    for (const phone of ["98765 43210", "+91 98765-43210", "09876543210"]) expect(parseCustomer(cleaned({ ...SAMPLE, phone })).phone).toBe("9876543210");
  });
  it("both refuse the same mistakes", () => {
    const wrong = { firstName: " ", lastName: "", phone: "12345", email: "a@b", address: "x", city: "x", pin: "012345" };
    for (const f of FIELDS) {
      expect(f.check(wrong[f.name]), f.name).toBeTruthy();
      expect(() => parseCustomer(cleaned({ ...SAMPLE, [f.name]: wrong[f.name] })), f.name).toThrow();
    }
  });
});
