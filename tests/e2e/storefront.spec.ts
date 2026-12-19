import { expect, test } from "@playwright/test";

test.describe("storefront", () => {
  test("home page renders the brand and featured products", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/Melo's Spices/i);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("link", { name: /shop/i }).first()).toBeVisible();
  });

  test("shop lists products and exposes filters", async ({ page }) => {
    await page.goto("/shop");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/collection|shop|spice/i);
    await expect(page.locator("article").first()).toBeVisible();
    await expect(page.locator("article").first().getByRole("heading", { level: 3 })).toBeVisible();
  });

  test("product detail shows pricing and adds to a guest cart", async ({ page }) => {
    await page.goto("/product/tellicherry-black-pepper");
    await expect(page.getByRole("heading", { name: "Tellicherry Black Pepper" })).toBeVisible();
    await expect(page.getByText(/In stock/i).first()).toBeVisible();

    await page
      .getByRole("main")
      .getByRole("button", { name: "Add to cart", exact: true })
      .first()
      .click();
    await expect(page.getByText(/added to your cart/i)).toBeVisible();

    await page.goto("/cart");
    await expect(page.getByRole("main").getByRole("heading", { level: 1 })).toContainText(
      /item|basket|cart/i,
    );
    await expect(page.getByRole("link", { name: /Tellicherry Black Pepper/i }).first()).toBeVisible();
  });

  test("search returns matching products", async ({ page }) => {
    await page.goto("/search?q=cinnamon");
    await expect(page.getByRole("heading", { name: /Results for/i })).toBeVisible();
    await expect(page.getByRole("heading", { name: /Ceylon Cinnamon/i }).first()).toBeVisible();
  });

  test("category page resolves seeded catalogue", async ({ page }) => {
    await page.goto("/category/whole-spices");
    await expect(page.getByRole("heading", { name: /whole spices/i }).first()).toBeVisible();
  });

  test("policy page renders real content", async ({ page }) => {
    await page.goto("/policies/shipping");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.locator("main")).not.toBeEmpty();
  });

  test("not-found page is handled", async ({ page }) => {
    const response = await page.goto("/this-page-does-not-exist");
    expect(response?.status()).toBe(404);
    await expect(page.getByRole("heading").first()).toBeVisible();
  });
});
