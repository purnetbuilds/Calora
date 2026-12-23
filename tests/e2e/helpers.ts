import { expect, type Page } from "@playwright/test";

/** Fails the test if the page throws, or a file is missing. */
export function watch(page: Page) {
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) problems.push(m.text()); });
  // The server has no order database in tests, so /api/orders answering 503 is expected.
  page.on("response", (r) => { if (r.status() >= 400 && !r.url().includes("/api/orders")) problems.push(`${r.status()} ${r.url()}`); });
  return () => expect(problems).toEqual([]);
}

export const noSideScroll = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

export const DESKTOP = { width: 1440, height: 810 };
export const PHONE = { width: 390, height: 844 };
export const SMALL = { width: 360, height: 640 };
