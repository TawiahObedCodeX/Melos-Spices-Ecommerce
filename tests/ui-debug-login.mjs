import { chromium } from "@playwright/test";

const browser = await chromium.launch();
for (const viewport of [{ width: 1440, height: 1000 }, { width: 390, height: 844 }]) {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  const response = await page.goto("http://localhost:3000/login", { waitUntil: "networkidle" });
  const info = await page.evaluate(() => ({
    url: location.href,
    title: document.title,
    card: Boolean(document.querySelector("main .mx-auto.grid")),
    grids: [...document.querySelectorAll("main [class*='grid']")].slice(0, 5).map((el) => el.className),
    mains: document.querySelectorAll("main").length,
    h: document.querySelector("main")?.getBoundingClientRect().height,
    text: document.body.innerText.slice(0, 120),
  }));
  console.log(viewport.width, response?.status(), JSON.stringify(info, null, 1));
  await context.close();
}
await browser.close();
