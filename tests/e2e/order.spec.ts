import { expect, test, type Page } from "@playwright/test";
import { DESKTOP, noSideScroll, PHONE, SMALL, watch } from "./helpers";

const fillCart = (page: Page, items: Record<string, number>) =>
  page.addInitScript((cart) => { if (!sessionStorage.getItem("seeded")) { sessionStorage.setItem("seeded", "1"); localStorage.setItem("calora_cart_v1", JSON.stringify(cart)); } }, Object.entries(items).map(([id, quantity]) => ({ id, quantity })));

for (const viewport of [DESKTOP, PHONE, SMALL])
  test(`from Shop to a sealed order at ${viewport.width}px`, async ({ page }) => {
    const fine = watch(page);
    await page.setViewportSize(viewport);
    await page.goto("/shop");
    await page.getByRole("button", { name: "Add Lemon Star" }).click();
    await page.getByRole("button", { name: "Add Raspberry Heart" }).click();
    await page.locator("#bag").click();
    await page.getByRole("dialog").getByRole("button", { name: "Checkout" }).click();
    await expect(page.getByRole("heading", { name: "Where to?" })).toBeVisible();
    await expect(page.getByText("₹640 more and delivery is free.")).toBeVisible();
    await page.locator(".order").getByRole("button", { name: "Add Lemon Star" }).click();
    await expect(page.getByText("Free", { exact: true })).toBeVisible();

    const pay = page.getByRole("button", { name: "Pay ₹2,040" });
    await pay.click();
    await expect(page.getByLabel("First name")).toBeFocused();
    await expect(page.locator(".err")).toHaveCount(7);
    for (const [label, value] of Object.entries({ "First name": "Sample", "Last name": "Shopper", "Mobile number": "+91 98765 43210", Email: "sample@example.com", "House and street": "1 Sample Street", City: "Mumbai", "PIN code": "400050" }))
      await page.getByLabel(label).fill(value);
    await expect(page.locator(".err")).toHaveCount(0);
    await noSideScroll(page);
    await pay.click();

    await expect(page).toHaveURL(/\/orders\/CAL-[A-Z0-9]{8}$/);
    await expect(page.getByRole("heading", { name: "Sealed and ready" })).toBeVisible();
    await expect(page.locator(".sealed-tin")).toHaveCount(2);
    await expect(page.locator(".receipt")).toContainText("₹2,040");
    await expect(page.locator("#bag")).toHaveAccessibleName("Goodies, 0 tins");
    await noSideScroll(page);
    await page.reload();
    await expect(page.getByText(/Thanks, Sample/)).toBeVisible();
    await page.locator(".acts").getByRole("link", { name: "My orders" }).click();
    await expect(page.locator(".past li")).toHaveCount(1);
    await expect(page.locator(".past li")).toContainText("Lemon Star, Raspberry Heart");
    await page.goto("/checkout");
    await expect(page.getByRole("heading", { name: "Nothing to send yet" })).toBeVisible();
    fine();
  });

test("the demo strip fills the form and clears it again", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("calora_cart_v1", '[{"id":"tin-lemon","quantity":1}]'));
  await page.goto("/checkout");
  await page.getByRole("button", { name: "Fill it for me" }).click();
  await expect(page.getByLabel("City")).toHaveValue("Mumbai");
  await page.getByRole("button", { name: "Clear", exact: true }).click();
  await expect(page.getByLabel("City")).toHaveValue("");
  await expect(page.getByRole("button", { name: "Fill it for me" })).toBeVisible();
});

test("the lids drop once, and not again on reload", async ({ page }) => {
  await fillCart(page, { "tin-choc": 1 });
  await page.goto("/checkout");
  await page.getByRole("button", { name: "Fill it for me" }).click();
  await page.getByRole("button", { name: /^Pay/ }).click();
  await expect(page.locator(".sealed-tin")).toBeVisible();
  const dropping = () => page.locator(".sealed-tin .lid").evaluate((e) => e.getAnimations().length);
  expect(await dropping()).toBe(1);
  await expect.poll(dropping).toBe(0);
  await page.reload();
  await expect(page.locator(".sealed-tin")).toBeVisible();
  expect(await dropping()).toBe(0);
});

test("a failed payment says so and keeps the tins", async ({ page }) => {
  await fillCart(page, { "tin-choc": 1 });
  await page.route("**/api/orders", (r) => r.fulfill({ status: 502, json: { message: "Could not start payment. Please try again." } }));
  await page.goto("/checkout");
  await page.getByRole("button", { name: "Fill it for me" }).click();
  await page.getByRole("button", { name: /^Pay/ }).click();
  await expect(page.getByRole("alert")).toHaveText("Could not start payment. Please try again.");
  await expect(page.locator("#bag")).toHaveAccessibleName("Goodies, 1 tin");
  await expect(page.getByRole("button", { name: /^Pay/ })).toBeEnabled();
});

test("orders saved on the server show their progress, old desserts included", async ({ page }) => {
  const order = {
    id: "CAL-ABCDEFGH", status: "out_for_delivery", isDemo: false, frequency: "once", paymentId: "x", createdAt: "2026-12-01T10:00:00Z", paidAt: "2026-12-01T10:00:00Z",
    items: [{ id: "cc-1", name: "Velvet Dream", price: 360, calories: 130, image: "/tins/f-crumb.webp", quantity: 2 }, { id: "tin-lemon", name: "Lemon Star", price: 680, calories: 66, image: "/tins/packed-lemon.webp", quantity: 1 }],
    subtotal: 1400, deliveryFee: 250, total: 1650, customer: { firstName: "Sample", lastName: "S", phone: "9876543210", email: "s@example.com", address: "1 Sample Street", city: "Mumbai", pin: "400050" },
  };
  await page.route("**/api/orders*", (r) => r.fulfill({ json: r.request().url().includes("id=") ? { order } : { orders: [order] } }));
  await page.goto("/orders");
  await page.getByRole("link", { name: /Velvet Dream, Lemon Star/ }).click();
  await expect(page.getByRole("heading", { name: "Nearly there" })).toBeVisible();
  await expect(page.locator("[aria-current=step]")).toHaveText("Out for delivery");
  await expect(page.locator(".receipt")).toContainText("2 × Velvet Dream");
});

test("pages that don't exist, and orders nobody made", async ({ page }) => {
  await page.goto("/nowhere");
  await expect(page.getByRole("heading", { name: "Someone got here first" })).toBeVisible();
  await page.goto("/orders/CAL-22222222");
  await expect(page.getByRole("heading", { name: "We can’t find that order" })).toBeVisible();
});

test("a page file that fails once is fetched again", async ({ page }) => {
  let failed = 0;
  await page.route("**/about/page*", (r) => (failed++ < 1 ? r.abort() : r.continue()));
  await page.goto("/shop");
  await page.locator(".bar").getByRole("link", { name: "About" }).click();
  await expect(page.getByRole("heading", { name: "No nuts" })).toBeVisible();
  await expect(page).toHaveURL(/\/about$/);
});
