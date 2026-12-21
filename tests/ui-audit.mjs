import { chromium } from "@playwright/test";

const base = "http://localhost:3000";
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
  ["checkout", "/checkout"],
];

const browser = await chromium.launch();

for (const [label, viewport] of [
  ["desktop", { width: 1440, height: 1000 }],
  ["mobile", { width: 390, height: 844 }],
]) {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  for (const [name, path] of pages) {
    await page.goto(base + path, { waitUntil: "load", timeout: 30000 });
    await page.waitForTimeout(400);
    const report = await page.evaluate(() => {
      const vw = document.documentElement.clientWidth;
      const vh = window.innerHeight;
      const overflow = [...document.querySelectorAll("body *")]
        .filter((el) => {
          const r = el.getBoundingClientRect();
          const style = getComputedStyle(el);
          if (style.position === "fixed" || style.position === "absolute") return false;
          if (r.width === 0 || r.height === 0) return false;
          return r.right > vw + 1 || r.left < -1;
        })
        .slice(0, 12)
        .map((el) => {
          const r = el.getBoundingClientRect();
          const cls = (typeof el.className === "string" ? el.className : "")
            .split(/\s+/)
            .slice(0, 6)
            .join(".");
          return {
            el: el.tagName.toLowerCase() + (cls ? "." + cls : ""),
            left: Math.round(r.left),
            right: Math.round(r.right),
            width: Math.round(r.width),
          };
        });

      const clipped = [...document.querySelectorAll("body *")]
        .filter((el) => {
          const style = getComputedStyle(el);
          if (style.overflowX === "visible") return false;
          if (!el.textContent?.trim()) return false;
          if (el.childElementCount > 0) return false;
          return el.scrollWidth > el.clientWidth + 2;
        })
        .slice(0, 12)
        .map((el) => ({
          el: (() => {
            const cls = (typeof el.className === "string" ? el.className : "")
              .split(/\s+/)
              .slice(0, 5)
              .join(".");
            return `${el.tagName.toLowerCase()}${cls ? "." + cls : ""}`;
          })(),
          text: el.textContent.trim().slice(0, 40),
          scrollWidth: el.scrollWidth,
          clientWidth: el.clientWidth,
        }));

      const badImages = [...document.querySelectorAll("img")].filter((img) => {
        const r = img.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && (img.naturalWidth === 0 || img.naturalHeight === 0);
      }).length;

      const main = document.querySelector("main");
      const header = document.querySelector("header");
      const headerRect = header?.getBoundingClientRect();

      return {
        docWidth: document.documentElement.scrollWidth,
        vw,
        vh,
        horizontalOverflow: document.documentElement.scrollWidth > vw + 1,
        overflow,
        clipped,
        badImages,
        header: headerRect
          ? { height: Math.round(headerRect.height), bottom: Math.round(headerRect.bottom) }
          : null,
        mainTop: main ? Math.round(main.getBoundingClientRect().top) : null,
        mainChildren: main
          ? [...main.children].slice(0, 8).map((el) => {
              const r = el.getBoundingClientRect();
              const cls = (typeof el.className === "string" ? el.className : "")
                .split(/\s+/)
                .slice(0, 4)
                .join(".");
              return {
                el: el.tagName.toLowerCase() + (cls ? "." + cls : ""),
                top: Math.round(r.top),
                height: Math.round(r.height),
                left: Math.round(r.left),
                width: Math.round(r.width),
              };
            })
          : [],
      };
    });
    console.log(`\n### ${label} ${name} ${path}`);
    console.log(JSON.stringify(report, null, 1));
  }
  await context.close();
}

await browser.close();
