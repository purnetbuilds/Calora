import { describe, expect, it } from "vitest";
import { TINS } from "../src/app/data/tins";

const light = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [light(a), light(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

// WCAG AA: 4.5 for normal text, 3 for large text.
describe("text can be read on every tin's color", () => {
  for (const { id, colors: c } of TINS)
    it(id, () => {
      // Small text sits at the bottom of each panel, on the second color. Names are large and sit at the top.
      expect(contrast(c.ink, c.bg[1])).toBeGreaterThanOrEqual(4.5);
      for (const bg of c.bg) expect(contrast(c.title, bg)).toBeGreaterThanOrEqual(3);
      for (const bg of c.bg) expect(contrast(c.ink, bg)).toBeGreaterThanOrEqual(3);
      // The print covers the middle of the lid, between its light and dark ends.
      expect(Math.max(...c.lid.map((l) => contrast(c.onLid, l)))).toBeGreaterThanOrEqual(3);
    });
  it("shared page colors", () => {
    for (const bg of ["#ffd5dc", "#fff4e6", "#ffdde2", "#ffd23f"]) expect(contrast("#5b0a25", bg)).toBeGreaterThanOrEqual(4.5);
    expect(contrast("#a00f37", "#ffd5dc")).toBeGreaterThanOrEqual(4.5);
  });
});
