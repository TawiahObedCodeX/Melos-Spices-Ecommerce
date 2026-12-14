// Plain CSS side-effect imports (e.g. `import "./globals.css"`) are handled by
// Next.js at build time. This ambient declaration satisfies TypeScript's
// `noUncheckedSideEffectImports` check, which newer TypeScript/editor versions
// enable by default.
declare module "*.css";
