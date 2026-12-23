import { expect, it } from "vitest";
import { firstTin, parseMonthly } from "../src/app/lib/monthly";

it("keeps a good choice and drops a stale or damaged one", () => {
  expect(parseMonthly({ pick: "any", tins: 2, avoid: ["gluten", "bogus"] })).toEqual({ pick: "any", tins: 2, avoid: ["gluten"] });
  expect(parseMonthly({ pick: "lemon", tins: 1 })).toEqual({ pick: "lemon", tins: 1, avoid: [] });
  for (const bad of [undefined, null, 3, {}, { pick: "gone", tins: 1 }, { pick: "any", tins: 0 }, { pick: "any", tins: 1.5 }, { pick: "any", tins: 10 }]) expect(parseMonthly(bad)).toBeNull();
});
it("a surprise never contains what they avoid", () => {
  for (const r of [0, 0.5, 0.999]) {
    expect(["blueberry", "lemon"]).toContain(firstTin({ pick: "any", tins: 1, avoid: ["gluten"] }, () => r).id);
    expect(firstTin({ pick: "any", tins: 1, avoid: ["nuts", "dairy", "gluten"] }, () => r).id).toBe("lemon");
  }
  expect(firstTin({ pick: "choc", tins: 1, avoid: [] }).id).toBe("choc");
});
