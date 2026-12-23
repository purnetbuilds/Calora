import { expect, test } from "@playwright/test";
import { DESKTOP, noSideScroll, PHONE, SMALL, watch } from "./helpers";

for (const viewport of [DESKTOP, PHONE, SMALL])
  test(`start a monthly tin at ${viewport.width}px`, async ({ page }) => {
    const fine = watch(page);
    const calls: string[] = [];
    page.on("request", (r) => { if (r.method() === "POST") calls.push(r.url()); });
    await page.setViewportSize(viewport);
    await page.goto("/plans");
    await expect(page.getByText("from all five tins")).toBeVisible();
    await page.getByRole("button", { name: "Nuts" }).click();
    await page.getByRole("button", { name: "Dairy" }).click();
    await expect(page.getByText("from Matcha and Lemon.")).toBeVisible();
    await page.getByRole("radio", { name: "Choco Roll" }).check();
    await expect(page.getByText("Contains nuts, dairy and gluten.")).toBeVisible();
    await page.getByRole("radio", { name: "Surprise me" }).check();
    await page.getByRole("button", { name: "One tin more" }).click();
    await expect(page.getByText("₹1,300")).toBeVisible();
    await noSideScroll(page);
    await page.getByRole("button", { name: "Start", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Every month" })).toBeVisible();
    await expect(page.getByText("2 tins, no nuts or dairy")).toBeVisible();
    await page.reload(); // The choice survives.
    await page.getByRole("button", { name: /sample details/ }).click();
    await page.getByRole("button", { name: "Start for ₹1,300" }).click();
    await expect(page.getByRole("heading", { name: "Your first tin is sealed" })).toBeVisible();
    await expect(page.locator(".receipt")).toContainText(/starting with (Matcha Crinkle|Lemon Star)/);
    await noSideScroll(page);
    expect(calls, "a monthly tin never starts a payment").toEqual([]);
    fine();
  });

test("the closed tin keeps guessing, only among tins that fit", async ({ page }) => {
  await page.goto("/plans");
  const lid = page.locator(".big .lid");
  await expect(lid).toContainText("Raspberry Heart");
  await expect(lid).toContainText("Blueberry Thumbprint", { timeout: 6000 });
  for (const a of ["Nuts", "Dairy", "Gluten"]) await page.getByRole("button", { name: a }).click();
  await expect(lid).toContainText("Lemon Star");
  await expect(page.getByText("Only Lemon Star skips all of those")).toBeVisible();
});

for (const viewport of [DESKTOP, PHONE])
  test(`About shows which tins fit, and links to them, at ${viewport.width}px`, async ({ page }) => {
    const fine = watch(page);
    await page.setViewportSize(viewport);
    await page.goto("/about");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("who can’t have the cookie");
    for (const [title, count] of [["No nuts", 3], ["No dairy", 2], ["No gluten", 2]] as const) {
      const band = page.locator(".band", { has: page.getByRole("heading", { name: title }) });
      await band.scrollIntoViewIfNeeded();
      await expect(band.getByRole("link")).toHaveCount(count);
      await expect(band.getByRole("link").first()).toBeVisible();
    }
    await noSideScroll(page);
    await page.locator(".band").last().getByRole("link", { name: "Lemon Star" }).click();
    await expect(page).toHaveURL(/\/shop#lemon$/);
    fine();
  });
