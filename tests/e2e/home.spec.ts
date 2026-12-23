import { expect, test, type Page } from "@playwright/test";
import { DESKTOP, noSideScroll, PHONE, SMALL, watch } from "./helpers";

const flavor = (page: Page) => page.locator("#h-rail [aria-pressed=true]");
const isOpen = (page: Page) => expect(page.locator("#h-say p")).toBeVisible({ timeout: 8000 });
const isClosed = (page: Page) => expect(page.locator("#h-cue")).toHaveCSS("opacity", "1", { timeout: 8000 });
/** Waits until the page takes the next flick: the opening or change has landed. */
const settle = async (page: Page) => {
  await page.waitForTimeout(900);
  const rest = () => page.locator("#h-say").evaluate((e) => (e as HTMLElement).style.opacity);
  await expect.poll(rest, { timeout: 8000 }).toBe("1");
  await page.waitForTimeout(700);
};
const open = async (page: Page) => {
  await page.mouse.move(700, 400);
  for (let i = 0; i < 4; i++) await page.mouse.wheel(0, 300);
  await isOpen(page);
  await settle(page);
};

test("waits closed, opens on scroll, then one flick moves one flavor", async ({ page }) => {
  const fine = watch(page);
  await page.setViewportSize(DESKTOP);
  await page.goto("/");
  await page.waitForTimeout(1200);
  await isClosed(page);
  await expect(page.locator("#h-say p")).toBeHidden();
  await open(page);
  await expect(flavor(page)).toHaveAccessibleName("Raspberry Heart");
  await expect(page.locator("#h-badge")).toBeVisible();
  // One trackpad flick sends many events, fading out.
  await page.evaluate(async () => {
    for (const deltaY of [40, 120, 90, 60, 35, 20, 12, 8, 5]) {
      window.dispatchEvent(new WheelEvent("wheel", { deltaY, cancelable: true }));
      await new Promise((r) => setTimeout(r, 16));
    }
  });
  await settle(page);
  await expect(flavor(page)).toHaveAccessibleName("Blueberry Thumbprint");
  await expect(page.locator("#h-stage h1")).toContainText("Blueberry");
  await expect(page.locator("#h-badge")).toBeHidden();
  await noSideScroll(page);
  fine();
});

test("the phone's address bar follows the flavor, then the page", async ({ page }) => {
  const bar = page.locator('meta[name="theme-color"]');
  await page.goto("/");
  await expect(bar).toHaveAttribute("content", "#E03A72");
  await page.waitForTimeout(1200);
  await page.getByRole("button", { name: "Matcha Crinkle" }).click();
  await expect(bar).toHaveAttribute("content", "#CDDC93");
  await page.getByRole("link", { name: "Plans" }).click();
  await expect(bar).toHaveAttribute("content", "#FFD5DC");
});

test("scrolling back from the first flavor closes the tin", async ({ page }) => {
  await page.setViewportSize(DESKTOP);
  await page.goto("/");
  await open(page);
  for (let i = 0; i < 5; i++) await page.mouse.wheel(0, -300);
  await isClosed(page);
  await expect(page.locator("#h-say p")).toBeHidden();
});

test("the first opening always spins the lid, even on a hard flick", async ({ page }) => {
  await page.setViewportSize(DESKTOP);
  await page.goto("/");
  await page.waitForTimeout(600);
  await page.mouse.move(700, 400);
  const turned = page.evaluate(async () => {
    const lid = document.querySelector<HTMLElement>("#h-lid")!, read = () => Number(lid.style.transform.match(/rotate\((.*?)deg/)![1]);
    const start = performance.now(), from = read(), seen = new Set<number>();
    while (performance.now() - start < 2500) { await new Promise(requestAnimationFrame); seen.add(Math.floor((read() - from) / 45)); }
    return seen.size;
  });
  await page.mouse.wheel(0, 4000);
  expect(await turned).toBeGreaterThanOrEqual(6); // Seen in at least six different eighths of a turn
});

test("Shop opens on the flavor being looked at", async ({ page }) => {
  await page.setViewportSize(DESKTOP);
  await page.goto("/");
  await open(page);
  await page.getByRole("button", { name: "Lemon Star" }).click();
  await settle(page);
  await page.locator("#h-say").getByRole("link", { name: "Shop" }).click();
  await expect(page).toHaveURL(/\/shop#lemon$/);
  await expect(page.getByRole("button", { name: "Lemon Star", exact: true })).toHaveAttribute("aria-expanded", "true");
});

test("a flavor chosen while the tin is still opening plays once it is open", async ({ page }) => {
  await page.setViewportSize(DESKTOP);
  await page.goto("/");
  await page.waitForTimeout(600);
  await page.mouse.move(700, 400);
  for (let i = 0; i < 4; i++) await page.mouse.wheel(0, 300);
  await page.getByRole("button", { name: "Matcha Crinkle" }).click();
  await expect(flavor(page)).toHaveAccessibleName("Matcha Crinkle", { timeout: 8000 });
  await isOpen(page);
});

test("works from the keyboard", async ({ page }) => {
  await page.setViewportSize(DESKTOP);
  await page.goto("/");
  await page.waitForTimeout(1200);
  await page.getByRole("button", { name: "Calora tin" }).focus();
  await page.keyboard.press("Enter");
  await isOpen(page);
  await settle(page);
  await page.keyboard.press("ArrowRight");
  await settle(page);
  await expect(flavor(page)).toHaveAccessibleName("Blueberry Thumbprint");
});

test("coming back to Home starts a fresh, working show", async ({ page }) => {
  const fine = watch(page);
  await page.setViewportSize(DESKTOP);
  await page.goto("/");
  await open(page);
  await page.getByRole("link", { name: "About" }).click();
  await expect(page.getByRole("heading", { name: "No nuts" })).toBeVisible();
  await page.getByRole("link", { name: "Calora home" }).click();
  await isClosed(page);
  await expect(page.locator(".bit")).toHaveCount(12);
  await open(page);
  fine();
});

for (const [name, viewport] of [["phone", PHONE], ["small phone", SMALL]] as const)
  test.describe(name, () => {
    test.use({ viewport, hasTouch: true });
    test("a swipe opens the tin and the next moves one flavor", async ({ page }) => {
      await page.goto("/");
      await page.waitForTimeout(800);
      const swipe = (from: number, to: number) => page.evaluate(async ([from, to]) => {
        const stage = document.querySelector("#h-stage")!;
        const fire = (type: string, y: number) => {
          const e = new Event(type, { bubbles: true });
          Object.defineProperty(e, "touches", { value: type === "touchend" ? [] : [{ clientX: 180, clientY: y }] });
          stage.dispatchEvent(e);
        };
        fire("touchstart", from);
        for (let i = 1; i <= 8; i++) { fire("touchmove", from + ((to - from) * i) / 8); await new Promise(requestAnimationFrame); }
        fire("touchend", to);
      }, [from, to]);
      await swipe(560, 160);
      await isOpen(page);
      await settle(page);
      await swipe(500, 300);
      await settle(page);
      await expect(flavor(page)).toHaveAccessibleName("Blueberry Thumbprint");
      await noSideScroll(page);
      // The name, the line under it and the bar of small tins never touch.
      const [title, line, rail] = await Promise.all(["#h-stage h1", "#h-say p", "#h-rail"].map((s) => page.locator(s).boundingBox()));
      expect(title!.x + title!.width).toBeLessThanOrEqual(viewport.width);
      expect(line!.y).toBeGreaterThan(title!.y);
      expect(rail!.y + rail!.height).toBeLessThanOrEqual(viewport.height);
      await page.getByRole("link", { name: "Plans" }).click();
      await expect(page.getByRole("heading", { name: "A tin a month" })).toBeVisible();
    });
  });

test("less motion: still opens and changes, without drifting", async ({ browser }) => {
  const page = await browser.newPage({ viewport: DESKTOP, reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator("#h-rail button")).toHaveCount(5);
  await page.waitForTimeout(1200); // In development React mounts twice; a key between the two goes to the discarded one.
  await page.keyboard.press("ArrowDown");
  await isOpen(page);
  await page.waitForTimeout(900);
  await page.keyboard.press("ArrowDown");
  await expect(flavor(page)).toHaveAccessibleName("Blueberry Thumbprint");
  await page.waitForTimeout(800);
  const place = () => page.locator(".bit").first().evaluate((e) => (e as HTMLElement).style.transform);
  const before = await place();
  await page.waitForTimeout(400);
  expect(await place()).toBe(before);
  await page.close();
});
