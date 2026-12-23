import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { priceCart } from "../api/_lib/razorpay";
import { TIN_PRODUCTS } from "../src/app/data/products";
import { allergensIn, factLine, listWords, TINS, tinPicture, tinProduct, tinsWithout } from "../src/app/data/tins";
import { deliveryFor } from "../src/app/lib/cart";

const ids = (tins: { id: string }[]) => tins.map((t) => t.id);

describe("the five tins", () => {
  it("each has a product, and every product has a tin", () => {
    expect(TINS.map((t) => t.productId)).toEqual(TIN_PRODUCTS.map((p) => p.id));
    for (const t of TINS) expect(tinProduct(t).name).toBe(t.title.join(" "));
  });
  it("the server charges the shown price", () => {
    for (const p of TIN_PRODUCTS) {
      const priced = priceCart({ items: [{ id: p.id, quantity: 2 }] });
      expect(priced.subtotal).toBe(p.price * 2);
      expect(priced.deliveryFee).toBe(deliveryFor(p.price * 2));
    }
    expect(priceCart({ items: [{ id: "tin-choc", quantity: 3 }] }).deliveryFee).toBe(deliveryFor(2280));
  });
  it("only new flavors wear the sticker", () => expect(ids(TINS.filter((t) => t.isNew))).toEqual(["raspberry", "matcha"]));
  it("every picture exists", () => {
    for (const t of TINS)
      for (const n of [`packed-${t.id}`, `full-${t.id}`, `tin-lid-${t.id}`, "tin-base", ...t.cookies.map((c) => c[0]), ...Object.values(t.show).flat()])
        expect(existsSync(`public${tinPicture(n)}`), n).toBe(true);
  });
});

describe("leaving things out", () => {
  it("keeps only the tins that fit", () => {
    expect(ids(tinsWithout([]))).toHaveLength(5);
    expect(ids(tinsWithout(["nuts"]))).toEqual(["raspberry", "matcha", "lemon"]);
    expect(ids(tinsWithout(["dairy"]))).toEqual(["matcha", "lemon"]);
    expect(ids(tinsWithout(["gluten"]))).toEqual(["blueberry", "lemon"]);
  });
  it("always leaves one tin, so dessert for every diet is true", () => expect(ids(tinsWithout(["nuts", "dairy", "gluten"]))).toEqual(["lemon"]));
  it("says what is inside", () => {
    expect(TINS.map(factLine)).toEqual(["Contains dairy and gluten.", "Contains nuts and dairy.", "Contains gluten.", "No nuts, dairy or gluten.", "Contains nuts, dairy and gluten."]);
    expect(allergensIn(TINS[4])).toEqual(["nuts", "dairy", "gluten"]);
    expect([listWords([]), listWords(["a"]), listWords(["a", "b"])]).toEqual(["", "a", "a and b"]);
  });
});
