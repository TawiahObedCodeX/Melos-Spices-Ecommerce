import { chromium } from "@playwright/test";

const base = "http://localhost:3000";
const browser = await chromium.launch();

async function login(context, email, password) {
  const page = await context.newPage();
  await page.goto(base + "/login");
  const main = page.getByRole("main");
  await main.getByLabel("Email address").first().fill(email);
  await main.getByLabel("Password", { exact: true }).first().fill(password);
  await main.getByRole("button", { name: "Sign in" }).first().click();
  await page.waitForURL(/\/account|\/admin/, { timeout: 20000 });
  return page;
}

for (const [label, viewport] of [
  ["desktop", { width: 1440, height: 1000 }],
  ["laptop", { width: 1024, height: 800 }],
  ["mobile", { width: 390, height: 844 }],
]) {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();

  // Login page measurements.
  await page.goto(base + "/login");
  const login = await page.evaluate(() => {
    const card = document.querySelector("main .mx-auto.grid");
    const formCol = document.querySelector("main .mx-auto.grid > div:last-child");
    const headerInner = document.querySelector("header .container");
    const headerKids = headerInner
      ? [...headerInner.children].map((el) => ({
          tag: el.tagName.toLowerCase(),
          cls: (typeof el.className === "string" ? el.className : "")
            .split(/\s+/)
            .slice(0, 3)
            .join("."),
          rect: (() => {
            const r = el.getBoundingClientRect();
            return { x: Math.round(r.x), w: Math.round(r.width) };
          })(),
        }))
      : [];
    const r = (el) => {
      if (!el) return null;
      const b = el.getBoundingClientRect();
      return {
        x: Math.round(b.x),
        y: Math.round(b.y),
        w: Math.round(b.width),
        h: Math.round(b.height),
        right: Math.round(b.right),
      };
    };
    return {
      container: r(document.querySelector("main .container")),
      card: r(card),
      formCol: r(formCol),
      headerKids,
    };
  });
  console.log(`\n### ${label} login`, JSON.stringify(login, null, 1));

  // Header behavior on home.
  await page.goto(base + "/");
  console.log(
    `### ${label} header`,
    JSON.stringify(
      await page.evaluate(() => {
        const inner = document.querySelector("header .container");
        const r = (el) => {
          if (!el) return null;
          const b = el.getBoundingClientRect();
          return { x: Math.round(b.x), w: Math.round(b.width), right: Math.round(b.right) };
        };
        return {
          inner: r(inner),
          kids: inner
            ? [...inner.children].map((el) => ({
                tag: el.tagName.toLowerCase(),
                cls: (typeof el.className === "string" ? el.className : "")
                  .split(/\s+/)
                  .slice(0, 4)
                  .join("."),
                ...r(el),
              }))
            : [],
          heroCopy: r(document.querySelector("main section .animate-fade-up")),
          heroImage: r(document.querySelector("main section .aspect-\\[5\\/4\\]")),
          productCard: r(document.querySelector("main article")),
        };
      }),
      null,
      1,
    ),
  );

  await context.close();
}

// Signed-in account.
{
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const page = await login(context, "customer@example.com", "Customer123!");
  for (const path of ["/account", "/account/orders", "/account/addresses", "/account/profile"]) {
    await page.goto(base + path);
    const data = await page.evaluate(() => {
      const r = (el) => {
        if (!el) return null;
        const b = el.getBoundingClientRect();
        return {
          x: Math.round(b.x),
          y: Math.round(b.y),
          w: Math.round(b.width),
          h: Math.round(b.height),
          right: Math.round(b.right),
        };
      };
      const grid = document.querySelector("main .container > .grid");
      return {
        grid: r(grid),
        aside: r(document.querySelector("main aside")),
        content: r(document.querySelector("main aside + div")),
        docWidth: document.documentElement.scrollWidth,
        vw: document.documentElement.clientWidth,
      };
    });
    console.log(`\n### account ${path}`, JSON.stringify(data));
  }
  await context.close();
}

// Admin.
for (const viewport of [
  { width: 1440, height: 1000 },
  { width: 390, height: 844 },
]) {
  const context = await browser.newContext({ viewport });
  const page = await login(context, "admin@melosspices.com", "Admin123!");
  for (const path of [
    "/admin",
    "/admin/products",
    "/admin/orders",
    "/admin/inventory",
    "/admin/settings",
  ]) {
    await page.goto(base + path);
    await page.waitForTimeout(300);
    const data = await page.evaluate(() => {
      const r = (el) => {
        if (!el) return null;
        const b = el.getBoundingClientRect();
        return {
          x: Math.round(b.x),
          y: Math.round(b.y),
          w: Math.round(b.width),
          h: Math.round(b.height),
          right: Math.round(b.right),
        };
      };
      const tables = [...document.querySelectorAll("table")].map((t) => ({
        rect: r(t),
        scrollWidth: t.scrollWidth,
        parentW: t.parentElement?.clientWidth,
      }));
      const cards = [...document.querySelectorAll("main .grid, main [class*='grid-cols']")]
        .slice(0, 6)
        .map((el) => ({
          cls: (typeof el.className === "string" ? el.className : "")
            .split(/\s+/)
            .slice(0, 5)
            .join("."),
          ...r(el),
        }));
      return {
        docWidth: document.documentElement.scrollWidth,
        vw: document.documentElement.clientWidth,
        sidebar: r(document.querySelector("aside")),
        content: r(document.querySelector("aside + div")),
        tables,
        cards,
      };
    });
    console.log(`\n### admin ${viewport.width} ${path}`, JSON.stringify(data, null, 1));
  }
  await context.close();
}

await browser.close();
