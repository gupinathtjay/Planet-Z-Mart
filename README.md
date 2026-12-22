# Planet Z Mart

> **Premium Picks. Elevated Living.**

A full-stack e-commerce web application built with **React 19**, **TypeScript**, **Tailwind CSS v4**, **Express.js**, **Chart.js**, and an embedded atomic JSON database (`data/planetzmart.json`).

---

## Features

### Customer Storefront
- Seamless right-to-left **Announcement Ticker** with hover pause and reduced-motion support.
- Responsive **3-zone navigation header** with live search modal, wishlist link, account access, and persistent shopping cart drawer.
- **Interactive horizontal Product Carousels** (arrows, touch swipe, pagination dots) for Featured Products, Best Sellers, Catalog, and Related Products.
- **Product Catalog (`/shop`)** with category filters, price filters, availability/featured/best-seller toggles, keyword search, and sorting.
- **Product Details (`/product/:slug`)** with multi-image gallery, **Specification**, **Product Images** showcase, and **Seller Info** tabs, stock-aware quantity controls, reviews, wishlist toggle, and Add to Cart / Buy Now.
- **Checkout (`/checkout`)** with Cash on Delivery plus **manual verification** options for bKash, Nagad, and Bank Transfer (no automated live payment gateway is connected), server-side price/promo/stock validation, promo code support (`ELEVATE10`), and order confirmation (`/order-confirmation/:orderNumber`).
- **Order Tracking (`/track-order`)** with privacy-safe public summaries for non-owners and full details for signed-in owners/admins.
- **Customer Account (`/account`)** with order history, saved addresses, profile/password management, and wishlist.
- **Store Pages:** `/about`, `/contact`, `/policies/privacy`, `/policies/terms`, `/policies/returns` (Return & Refund Policy currently marked *"Coming soon."*).

### Admin Dashboard (`/admin`)
- Protected by server-side `requireAdmin` JWT authorization (`customer` vs `admin` roles only; no separate Seller Portal exists in this codebase).
- **Analytics Overview:** KPIs and **Chart.js** visualizations (Monthly Revenue & Revenue by Category).
- **Product & Category Management:** Full CRUD, featured ordering, specifications presets (Watch/Bag/Gadget), seller info overrides, image uploads (`JPG/PNG/WebP`, max `5MB`).
- **Smart Importers (require `GEMINI_API_KEY`):**
  - Import product drafts from uploaded screenshots and feature notes.
  - Import product drafts from a public HTTP/HTTPS product link (with SSRF protections and manual redirect hop checks).
- **Orders, Customers, Promotions, Newsletter Subscribers, Contact Inquiries, Reviews & Store Settings.**
- One-click **Clear Demo Data** action for preparing the store for production.

---

## Technology Stack

- **Frontend:** React 19, TypeScript, Tailwind CSS v4, Lucide React, Chart.js (`react-chartjs-2`), Vite 8
- **Backend:** Node.js, Express.js (`tsx server.ts`)
- **Database:** Embedded atomic JSON store (`data/planetzmart.json`, auto-created on startup)
- **Security:** `bcryptjs`, `jsonwebtoken`, `express-rate-limit`, `multer`, SSRF URL/DNS validation, XML escaping on `sitemap.xml`, URL scheme sanitization

---

## Local Setup & Installation

### Prerequisites
- **Node.js 20+** (includes `npm`)

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment variables
Copy `.env.example` to `.env` and fill in your values:
```bash
cp .env.example .env
```
(On Windows PowerShell: `Copy-Item .env.example .env`)

| Variable | Required | Purpose |
| --- | --- | --- |
| `PORT` | No (default `3000`) | HTTP server port |
| `JWT_SECRET` | Recommended in production | Secret string (16+ chars) for signing login JWTs |
| `APP_URL` | Recommended in production | Public origin used in `sitemap.xml` |
| `GEMINI_API_KEY` | Optional | Required only for Admin AI screenshot/link product importers |
| `ADMIN_DEFAULT_PASSWORD` | Recommended on fresh DB | Initial password for seeded admin account (`admin@planetzmart.com`) |
| `CUSTOMER_DEFAULT_PASSWORD` | Optional on fresh DB | Initial password for seeded demo customer account |

### 3. Run in development mode
```bash
npm run dev
```
Open `http://localhost:3000`.

### 4. Build & run in production mode
```bash
npm run build
npm start
```
The production build outputs static assets to `dist/` (including `dist/src/assets` via the Vite plugin in `vite.config.ts`). `npm start` serves both the API (`/api/*`), uploaded files (`/uploads/*`), and the SPA bundle from one Express process.

---

## Important Deployment & Hosting Notes

- **Do NOT deploy to static-only GitHub Pages expecting full functionality.** Because Planet Z Mart requires an Express backend (`/api/*`), authentication, image uploads, and database writes, host it on a Node.js-capable platform (e.g., Render, Railway, Fly.io, Cloud Run, or a VPS).
- **Local data & secrets are excluded from Git:** `.gitignore` excludes `data/` (database + local `.jwt_secret`), `public/uploads/`, `.env*`, and `dist/`. Back up `data/planetzmart.json` and `public/uploads/` separately in production, or migrate to a managed database for multi-instance hosting.
- **Seeded credentials:** Rotate the default admin password immediately in `/account` or set `ADMIN_DEFAULT_PASSWORD` before first launch. Use the Admin Dashboard's **Clear Demo Data** tool to remove sample orders, reviews, and subscribers before going live.
- **Payment methods:** bKash, Nagad, and Bank Transfer are **manual transaction-reference verification workflows**. Live automated payment gateway integrations (SSLCommerz / bKash API) are not included.

---

## Testing & Verification

```bash
npm run lint
npm run build
npx --yes tsx --test src/utils/*.test.ts server/utils/*.test.ts
```

---

## Project Structure

```text
├── server.ts                  # Express entry point (API, static assets, sitemap, SPA fallback)
├── server/
│   ├── database/              # Schema & atomic JSON database wrapper
│   ├── middleware/            # JWT auth, RBAC guards, rate limiters
│   ├── routes/                # auth, products, orders, admin, store routes
│   ├── services/              # Screenshot & URL product extractor (SSRF-protected)
│   └── utils/                 # Authoritative order calculation & unit tests
├── src/
│   ├── components/            # Navbar, Footer, ProductCard, ProductCarousel, CartDrawer, modals
│   ├── context/               # StoreContext (auth, cart, wishlist, routing, store settings)
│   ├── pages/                 # Home, Catalog, ProductDetails, Checkout, Account, Admin, Info
│   ├── services/              # Typed API client wrapper
│   ├── types/                 # Shared TypeScript interfaces
│   └── utils/                 # Commerce, carousel, import helpers & unit tests
├── public/assets/             # Static product & showcase imagery
├── src/assets/images/         # Storefront hero/category/banner imagery (copied into dist/)
└── PROJECT_DOCUMENTATION.md   # Detailed architecture & API reference
```
