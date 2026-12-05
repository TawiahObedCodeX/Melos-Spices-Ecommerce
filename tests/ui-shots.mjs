import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";

const base = "http://localhost:3000";
const outDir = "tmp-ui";
await mkdir(outDir, { recursive: true });

const pages = [
  ["home", "/"],
  ["shop", "/shop"],
  ["product", "/product/tellicherry-black-pepper"],
  ["cart", "/cart"],
  ["login", "/login"],
  ["register", "/register"],
  ["categories", "/categories"],
  ["search", "/search?q=cinnamon"],
  ["about", "/about"],
  ["faq", "/faq"],
];

const browser = await chromium.launch();

async function shots(label, viewport) {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  for (const [name, path] of pages) {
    await page.goto(base + path, { waitUntil: "load", timeout: 30_000 });
    await page.waitForTimeout(600);
    await page.screenshot({ path: `${outDir}/${label}-${name}.png`, fullPage: false });
  }
  await context.close();
}

await shots("desktop", { width: 1440, height: 1000 });
await shots("mobile", { width: 390, height: 844 });

// Signed-in account and admin.
async function authShots(email, password, prefix, paths) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const page = await context.newPage();
  await page.goto(base + "/login");
  const main = page.getByRole("main");
  await main.getByLabel("Email address").first().fill(email);
  await main.getByLabel("Password", { exact: true }).first().fill(password);
  await main.getByRole("button", { name: "Sign in" }).first().click();
  await page.waitForURL(/\/account|\/admin/, { timeout: 20_000 });
  for (const [name, path] of paths) {
    await page.goto(base + path, { waitUntil: "load", timeout: 30_000 });
    await page.waitForTimeout(600);
    await page.screenshot({ path: `${outDir}/${prefix}-${name}.png`, fullPage: false });
  }
  await context.close();
}

await authShots("customer@example.com", "Customer123!", "account", [
  ["account", "/account"],
  ["orders", "/account/orders"],
  ["addresses", "/account/addresses"],
]);
await authShots("admin@melosspices.com", "Admin123!", "admin", [
  ["dashboard", "/admin"],
  ["admin-products", "/admin/products"],
  ["admin-orders", "/admin/orders"],
]);

await browser.close();
console.log("done");
