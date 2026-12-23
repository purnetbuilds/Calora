import { expect, it } from "vitest";
import { parseAvoid } from "../src/app/lib/avoid";

it("reads what to leave out, including choices saved by the old quiz", () => {
  expect(parseAvoid('{"flavors":["Nutty"],"avoid":["gluten","added-sugar","nuts","nuts"]}')).toEqual(["nuts", "gluten"]);
});
it("ignores missing or damaged data", () => {
  for (const bad of [null, "", "{", "[]", "null", "3", '{"avoid":"dairy"}', '{"avoid":["bogus"]}']) expect(parseAvoid(bad), String(bad)).toEqual([]);
});
