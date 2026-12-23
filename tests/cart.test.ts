import { describe, expect, it } from "vitest";
import { deliveryFor, MAX_PER_ITEM, parseCart, withQuantity } from "../src/app/lib/cart";

describe("cart", () => {
  it("adds, changes and removes", () => {
    let cart = withQuantity([], "tin-lemon", 1);
    expect(cart).toMatchObject([{ id: "tin-lemon", name: "Lemon Star", price: 680, quantity: 1 }]);
    cart = withQuantity(cart, "tin-lemon", 3);
    expect(cart[0].quantity).toBe(3);
    expect(withQuantity(cart, "tin-lemon", 0)).toEqual([]);
    expect(withQuantity(cart, "tin-lemon", 999)[0].quantity).toBe(MAX_PER_ITEM);
    expect(withQuantity(cart, "nope", 1)).toEqual(cart);
  });
  it("still reads carts saved by the old shop, at the catalog price", () => {
    const old = [{ id: "cc-1", name: "Velvet Dream", price: 1, image: "x", calories: 1, quantity: 2 }];
    expect(parseCart(JSON.stringify(old))).toMatchObject([{ id: "cc-1", price: 360, quantity: 2 }]);
  });
  it("ignores damaged carts and unknown or repeated products", () => {
    for (const bad of [null, "", "{", "{}", "[null]", '[{"id":"tin-lemon"}]', '[{"id":"gone","quantity":1}]', '[{"id":"tin-lemon","quantity":-1}]'])
      expect(parseCart(bad), String(bad)).toEqual([]);
    expect(parseCart('[{"id":"tin-lemon","quantity":1},{"id":"tin-lemon","quantity":2}]')).toHaveLength(1);
  });
  it("delivers free from 2000", () => expect([deliveryFor(1999), deliveryFor(2000)]).toEqual([250, 0]));
});
