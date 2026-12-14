import { readFileSync, writeFileSync } from "node:fs";

const p = "prisma/seed.ts";
let s = readFileSync(p, "utf8");

const pairs = [
  ["items", "array"],
  ["deliveryAddress", "object"],
  ["statusHistory", "array"],
  ["payments", "object"],
  ["shipment", "object"],
];

for (const [key, kind] of pairs) {
  const open = kind === "array" ? "\\[" : "\\{";
  const close = kind === "array" ? "\\]" : "\\}";
  const re = new RegExp(
    `      ${key}: \\{\\n        create: (${open}[\\s\\S]*?\\n        ${close}),\\n      \\},`,
    "g",
  );
  let n = 0;
  s = s.replace(re, (m, body) => {
    n += 1;
    return `      ${key}: (r) => r.create(${body}),`;
  });
  console.log(key, n);
}

writeFileSync(p, s);
