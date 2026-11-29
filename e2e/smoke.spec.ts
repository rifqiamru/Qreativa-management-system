import { expect, test } from "@playwright/test";

test("protected pages redirect to login with a safe next param", async ({ page }) => {
  await page.goto("/orders");
  await expect(page).toHaveURL(/\/login\?next=%2Forders$/);
  await expect(page.getByRole("heading", { name: "Masuk" })).toBeVisible();
});

test("API routes reject anonymous calls", async ({ request }) => {
  const res = await request.get("/api/does-not-matter");
  expect(res.status()).toBe(401);
});

test("login form validates on the client", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: "Masuk" }).click();
  await expect(page.getByText("Email tidak valid")).toBeVisible();
  await expect(page.getByText("Password wajib diisi")).toBeVisible();
});

test("theme toggle switches to dark mode and persists", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: "Ganti tema" }).click();
  await page.getByRole("menuitem", { name: "Gelap" }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.reload();
  await expect(page.locator("html")).toHaveClass(/dark/);
});

test("no horizontal overflow on auth pages", async ({ page }) => {
  for (const path of ["/login", "/forgot-password", "/offline"]) {
    await page.goto(path);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
});

test("PWA manifest is served", async ({ request }) => {
  const res = await request.get("/manifest.webmanifest");
  expect(res.ok()).toBe(true);
  expect((await res.json()).short_name).toBe("QMS");
});
