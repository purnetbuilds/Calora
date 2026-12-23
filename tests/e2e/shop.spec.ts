import { expect, test, type Page } from "@playwright/test";
import { DESKTOP, noSideScroll, PHONE, SMALL, watch } from "./helpers";

const bag = (page: Page) => page.locator("#bag");
const add = (page: Page, name: string) => page.locator(".tins").getByRole("button", { name: `Add ${name}` }).click();

for (const viewport of [DESKTOP, PHONE, SMALL])
  test(`add, open, remove at ${viewport.width}px`, async ({ page }) => {
    const fine = watch(page);
    await page.setViewportSize(viewport);
    await page.goto("/shop");
    await expect(page.locator(".tile .in img")).toHaveCount(5);
    await add(page, "Blueberry Thumbprint");
    await add(page, "Blueberry Thumbprint");
    await add(page, "Raspberry Heart");
    await expect(bag(page)).toHaveAccessibleName("Goodies, 3 tins");
    await expect(page.locator(".fly")).toHaveCount(0);
    await page.getByRole("button", { name: "Matcha Crinkle", exact: true }).click({ position: { x: 20, y: 12 } });
    await expect(page.getByText("Contains gluten")).toBeVisible();
    await expect(page.locator("#matcha").getByRole("button", { name: "Add Matcha Crinkle" })).toBeInViewport();
    await noSideScroll(page);
    await bag(page).click();
    const goodies = page.getByRole("dialog", { name: "Goodies" });
    await expect(goodies.getByText("₹2,120")).toBeVisible();
    await goodies.getByRole("button", { name: "Remove one Raspberry Heart" }).click();
    await expect(goodies.getByText("Raspberry Heart")).toHaveCount(0);
    await expect(goodies.getByRole("button", { name: "Close" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(goodies).toBeHidden();
    await page.reload();
    await expect(bag(page)).toHaveAccessibleName("Goodies, 2 tins");
    fine();
  });

test("filters close the tins that don't fit, and are remembered", async ({ page }) => {
  await page.goto("/shop");
  const left = () => page.locator(".tile:not(.out)");
  await page.getByRole("button", { name: "No nuts" }).click();
  await expect(left()).toHaveCount(3);
  await expect(page.locator("#blueberry")).toContainText("Contains nuts");
  await expect(page.locator("#blueberry").getByRole("button", { name: "Add" })).toHaveCount(0);
  await page.getByRole("button", { name: "No dairy" }).click();
  await page.getByRole("button", { name: "No gluten" }).click();
  await expect(left()).toHaveCount(1);
  await expect(left()).toHaveId("lemon");
  await page.reload();
  await expect(left()).toHaveCount(1);
});

test("a link to a flavor opens it, also from inside Shop", async ({ page }) => {
  await page.goto("/shop#lemon");
  await expect(page.getByRole("button", { name: "Lemon Star", exact: true })).toHaveAttribute("aria-expanded", "true");
  await page.goto("/shop#matcha");
  await expect(page.getByRole("button", { name: "Matcha Crinkle", exact: true })).toHaveAttribute("aria-expanded", "true");
  await page.getByRole("button", { name: "Matcha Crinkle", exact: true }).click({ position: { x: 20, y: 12 } });
  await expect(page.locator(".is-open")).toHaveCount(0);
});

test("a cart from the old shop still shows and can be emptied", async ({ page }) => {
  await page.addInitScript(() => localStorage.getItem("calora_cart_v1") ?? localStorage.setItem("calora_cart_v1", JSON.stringify([{ id: "cc-1", name: "Velvet Dream", price: 360, image: "x", calories: 130, quantity: 1 }, { id: "gone", name: "Gone", price: 1, image: "x", calories: 1, quantity: 1 }])));
  await page.goto("/shop");
  await expect(bag(page)).toHaveAccessibleName("Goodies, 1 tin");
  await bag(page).click();
  await page.getByRole("button", { name: "Remove one Velvet Dream" }).click();
  await expect(page.getByText("Nothing in here yet.")).toBeVisible();
});

test("names and prices fit when the phone's text is enlarged", async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 758 });
  await page.goto("/shop");
  await page.addStyleTag({ content: ".tile h2{font-size:30px}.tile .price{font-size:23px}.tile .per{font-size:16px}.tile .step i{font-size:21px}" });
  await add(page, "Blueberry Thumbprint");
  await page.evaluate(() => dispatchEvent(new Event("resize")));
  await noSideScroll(page);
  const clash = await page.locator(".tile").evaluateAll((tiles) => tiles.flatMap((t) => {
    const box = t.getBoundingClientRect(), price = t.querySelector(".price")!.getBoundingClientRect(), step = t.querySelector(".step")!.getBoundingClientRect();
    const cut = [...t.querySelectorAll("h2 span")].some((s) => s.getBoundingClientRect().right > box.right);
    return cut || (price.right > step.left && price.bottom > step.top && step.bottom > price.top) ? [t.id] : [];
  }));
  expect(clash).toEqual([]);
});
