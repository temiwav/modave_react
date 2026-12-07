# Modave — React storefront + admin

Phase 1 frontend rebuild of the Modave ecommerce store (original: `C:\dev\modave-temi`,
PHP). Independent React 19 + TypeScript + Vite + Tailwind CSS 4 app, architecture
informed by `C:\dev\Squar2Cart`. Mock-data backed; Phase 2 swaps services for Firebase.

## Run

```bash
npm install
npm run dev        # http://localhost:5173 (or next free port)
npm run build      # typecheck + production build → dist/
npm run lint       # oxlint
npm run preview    # serve dist/
```

## Layout

- `src/pages/storefront` — home, shop, product, cart, checkout, confirmation, tracking, compare, wishlist
- `src/pages/auth` — sign in / register / forgot password (mock auth)
- `src/pages/account` — dashboard, orders, order detail, addresses, profile
- `src/pages/admin` — login + 14-module dashboard (lazy-loaded)
- `src/pages/content` — about, contact, FAQ, terms, privacy, blog, 404
- `src/context` — auth, cart, wishlist, toast, shop-ui providers (localStorage persistence)
- `src/services` — mock services shaped like the future Firestore/Functions boundary
- `src/data` — typed mock catalogue, orders, customers, admin data
- `src/lib` — cart math, delivery fees, filters, validation, formatting, storage
- `src/config` — site identity, commerce rules, navigation
- `src/index.css` — Ink & Paper design tokens (Tailwind 4 `@theme`)

See `reports/PHASE-1-FRONTEND-REPORT.md` for the full implementation report.
