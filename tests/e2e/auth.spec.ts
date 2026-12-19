import { expect, test } from "@playwright/test";

const customer = {
  email: process.env.E2E_CUSTOMER_EMAIL ?? "customer@example.com",
  password: process.env.E2E_CUSTOMER_PASSWORD ?? "Customer123!",
};

const admin = {
  email: process.env.E2E_ADMIN_EMAIL ?? "admin@melosspices.com",
  password: process.env.E2E_ADMIN_PASSWORD ?? "Admin123!",
};

async function login(page: import("@playwright/test").Page, email: string, password: string) {
  await page.goto("/login");
  const form = page.getByRole("main");
  await form.getByLabel("Email address").first().fill(email);
  await form.getByLabel("Password", { exact: true }).first().fill(password);
  await form.getByRole("button", { name: "Sign in" }).first().click();
}

test.describe("authentication and access control", () => {
  test("invalid credentials show an error and stay on the login page", async ({ page }) => {
    await login(page, "nobody@example.com", "WrongPassword123");
    await expect(page.getByRole("main").getByRole("alert")).toContainText(
      /invalid|incorrect|email or password/i,
    );
    await expect(page).toHaveURL(/\/login/);
  });

  test("customer signs in and reaches the account area", async ({ page }) => {
    await login(page, customer.email, customer.password);
    await expect(page).toHaveURL(/\/account/, { timeout: 15_000 });
    await expect(page.getByRole("heading", { name: /welcome back/i })).toBeVisible();
  });

  test("admin signs in and reaches the admin dashboard", async ({ page }) => {
    await login(page, admin.email, admin.password);
    await expect(page).toHaveURL(/\/admin$/, { timeout: 15_000 });
    await expect(page.getByRole("main").getByRole("heading", { level: 1 })).toContainText(
      /good morning|good afternoon|good evening|dashboard/i,
    );
    await expect(page.getByRole("navigation", { name: "Admin" })).toContainText("Orders");
  });

  test("unauthenticated visitors cannot open the admin area", async ({ page }) => {
    await page.goto("/admin/orders");
    await expect(page).toHaveURL(/\/login/);
  });

  test("customer accounts cannot open the admin area", async ({ page }) => {
    await login(page, customer.email, customer.password);
    await expect(page).toHaveURL(/\/account/, { timeout: 15_000 });
    await page.goto("/admin");
    await expect(page).not.toHaveURL(/\/admin$/);
  });
});
