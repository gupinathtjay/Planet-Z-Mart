# Planet Z Mart — Project Documentation

> **Tagline:** *Premium Picks. Elevated Living.*

---

## 1. Project Introduction

**Planet Z Mart** is a full-stack e-commerce web application built with React, TypeScript, Tailwind CSS, Express.js, Chart.js, and an embedded atomic JSON relational persistence engine. It delivers a curated online retail experience focused on four core product departments:

1. **Premium Gadgets**
2. **Premium Imported Watches**
3. **Premium Laptop Backpacks**
4. **Premium HardShell Backpacks**

---

## 2. Business Overview

Planet Z Mart positions itself as a modern lifestyle and technology store emphasizing clear specifications, restrained editorial design, dependable local checkout workflows (including Cash on Delivery and manual verification options for bKash, Nagad, and Bank Transfer), and full administrative control over catalog merchandising, featured placement, inventory, and order fulfillment.

---

## 3. Project Objectives

- Deliver an attractive, fast, responsive e-commerce storefront across desktop, tablet, and mobile viewports.
- Empower administrators to curate the homepage **Featured Products** section, promotional banners, announcement messages, stock counts, and pricing dynamically from the database.
- Provide frictionless shopping cart persistence, stock-checked checkout, unique order generation, and self-service order tracking.
- Enforce server-side price, promo, and stock validation, password hashing, and role-based access control (`customer` vs `admin`).
- Run locally on Windows, macOS, and Linux without requiring Docker, MySQL, or external database servers.

---

## 4. Functional Requirements

### Customer Storefront
- Configurable top announcement bar and responsive 3-zone navigation header.
- Homepage featuring Hero Banner, Admin-managed Featured Products, Shop by Category, Best Sellers, Promotional Banner, Store Benefits, clearly labeled Demonstration Testimonials, and Newsletter Subscription.
- Product Catalog (`/shop`) with category filtering, price range limits, availability/featured/best-seller toggles, keyword search, and sorting (`Featured Order`, `Price: Low to High`, `Price: High to Low`, `Newest Arrivals`, `Popularity`).
- Product Details Page (`/product/:slug`) with multi-image gallery, verified specifications table, color selection, stock-aware quantity stepper, Add to Cart, Buy Now, Wishlist toggle, related products, and customer review submission.
- Persistent Shopping Cart Drawer with live subtotal, savings calculation, and delivery threshold indicator.
- Checkout (`/checkout`) collecting delivery details, saved address auto-fill, promo code validation, and Bangladesh payment options (`Cash on Delivery`, `bKash Manual Verification`, `Nagad Manual Verification`, `Bank Transfer`).
- Order Confirmation (`/order-confirmation/:orderNumber`) and Order Tracking (`/track-order`) with a 5-stage progress tracker.
- Customer Account (`/account`) for order history, saved addresses, profile/password updates, and wishlist management.

### Admin Dashboard (`/admin`)
- Analytics Overview with KPIs and **Chart.js** visualizations (Monthly Revenue Trend bar chart and Revenue by Category doughnut chart).
- Product Management: Add, Edit, Delete, upload images (`/api/products/upload-image`), edit specifications, set `Featured` status and display order, toggle `Best Seller` and `Available`.
- Category Management: View and create product categories.
- Order Management: Inspect order items/shipping details and update `Order Status` (`pending`, `confirmed`, `processing`, `shipped`, `delivered`, `cancelled`) and `Payment Status` (`unpaid`, `pending_verification`, `paid`, `refunded`), with automatic restocking on cancellation.
- Customer Management: View customer metrics, order counts, total spend, and activate/suspend customer accounts.
- Promotions, Newsletter Subscribers & Contact Messages management.
- Store Settings: Configure store name, tagline, announcement messages, delivery charges (Dhaka, Outside Dhaka, Free Threshold), payment methods, contact details, social links, and store policies.

---

## 5. Non-Functional Requirements

- **Performance & Reliability:** Atomic temp-file-rename persistence in `data/planetzmart.json` prevents partial writes during server restarts.
- **Security:** `bcryptjs` password hashing, `jsonwebtoken` Bearer authentication, `express-rate-limit` on auth and order routes, strict image MIME/size validation via `multer`, and authoritative server-side order calculation.
- **Usability & Accessibility:** Semantic HTML controls, WCAG AA contrast, visible focus rings, tabular numerals for pricing/tables, and `prefers-reduced-motion` support.
- **Cross-Platform Simplicity:** Zero native C++ build dependencies (no `node-gyp` / MySQL / Docker required).

---

## 6. Technology Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | React 19, TypeScript, Tailwind CSS v4, Lucide React Icons, Chart.js (`react-chartjs-2`) |
| **Backend** | Node.js, Express.js, `tsx` |
| **Database** | Embedded Atomic JSON Relational Store (`data/planetzmart.json`) |
| **Auth & Security** | `bcryptjs`, `jsonwebtoken`, `express-rate-limit`, `multer` |
| **Build Tooling** | Vite 8 |

---

## 7. System Architecture

```text
Browser (React SPA + Context + Chart.js)
        │
        │ HTTP / JSON + Bearer JWT
        ▼
Express Server (server.ts)
  ├── /api/store/*      (Bootstrap, Promo validation, Newsletter, Contact)
  ├── /api/products/*   (Catalog queries, Reviews, Admin CRUD, Multer image upload)
  ├── /api/orders/*     (Authoritative checkout, Tracking, Admin order updates)
  ├── /api/auth/*       (Register, Login, Profile, Addresses, Wishlist)
  ├── /api/admin/*      (Analytics, Customers, Promotions, Subscribers, Settings)
  └── /uploads/*        (Uploaded product images)
        │
        ▼
Embedded Database Engine (server/database/db.ts -> data/planetzmart.json)
```

---

## 8. Database Design

Data is stored relationally in `data/planetzmart.json` across the following collections:
- `users`: Customer and Admin accounts with `passwordHash`, `role`, `isActive`, and `wishlistProductIds`.
- `addresses`: Saved customer delivery addresses linked via `userId`.
- `categories`: Store departments (`id`, `name`, `slug`, `description`, `imageUrl`, `sortOrder`).
- `products`: Catalog items with `categoryId`, `price`, `originalPrice`, `stock`, `isFeatured`, `featuredOrder`, `isBestSeller`, `salesCount`, `images[]`, `specifications[]`, `colors[]`, and `isDemoData`.
- `orders`: Customer orders with `orderNumber` (`PZM-YYYYMMDD-XXXX`), `userId`, shipping metadata, `paymentMethod`, `paymentStatus`, `orderStatus`, itemized `items[]`, and server-computed totals.
- `promotions`: Active promotional banners and promo discount codes (`ELEVATE10`).
- `newsletterSubscribers`: Subscribed email records.
- `reviews`: Product reviews and clearly marked homepage demonstration testimonials (`isDemo: true`).
- `contactMessages`: Customer inquiries submitted via the Contact page.
- `storeSettings`: Brand metadata, announcement messages, delivery fees, payment method configuration, social URLs, and policy texts.

---

## 9. Database Relationships

- `categories (1) ──< products (N)` via `categoryId`
- `users (1) ──< addresses (N)` via `userId`
- `users (1) ──< orders (N)` via `userId` (nullable for guest checkout)
- `users (M) ──< products (N)` via `wishlistProductIds`
- `products (1) ──< reviews (N)` via `productId`
- `orders (1) ──< orderItems (N)` embedded transactionally to preserve historical unit prices

---

## 10. User Roles

- **Customer (`customer`):** Browse, search, filter, manage cart and wishlist, place orders, track orders, manage profile & delivery addresses, submit product reviews. Restricted strictly to their own orders and account records.
- **Administrator (`admin`):** Full store oversight—analytics, product CRUD, featured ordering, image uploads, inventory, order/payment status updates, customer activation, promotions, newsletter subscribers, and store settings.

---

## 11. Homepage Structure

1. **Announcement Bar:** Rotating store messages configured by admin.
2. **Navigation Header:** Brand logo, single-line links (`Home`, `Shop`, `Gadgets`, `Watches`, `Backpacks`, `About Us`, `Contact`), Search, Wishlist, Account, and Shopping Cart drawer trigger.
3. **Hero Section:** Campaign headline (*"Discover a World of Premium."*), dual CTAs, and studio lifestyle imagery.
4. **Featured Products:** Admin-curated featured items ordered by `featuredOrder`.
5. **Shop by Category:** 4 visual category cards linking directly to filtered catalog views.
6. **Our Best Sellers:** Top products ranked by verified order sales count.
7. **Promotional Banner:** Admin-configurable campaign banner with discount code support.
8. **Why Choose Planet Z Mart?:** 5 core shopping benefits.
9. **Customer Perspectives:** Clearly labeled demonstration sample feedback.
10. **Newsletter Subscription & Footer:** Database-backed email capture and structured footer links.

---

## 12. Product Management

Admins manage products from `/admin` under **Products & Featured**:
- Create/edit/delete products, set categories, update prices/discounts, and adjust stock.
- Upload local JPG/PNG/WebP images (up to 5MB) stored under `public/uploads/`.
- Toggle `Featured`, set `Featured Order`, toggle `Best Seller`, and manage specification key-value rows.

---

## 13. Shopping Cart

- Persists in `localStorage` (`pzm_cart_items`) across browser reloads.
- Prevents adding or stepping quantities above live product stock.
- Calculates subtotal, catalog savings, and Dhaka free-delivery threshold progress.

---

## 14. Checkout Process

- Validates customer name, phone, email, street address, and city.
- Supports Cash on Delivery plus manual verification workflows for bKash, Nagad, and Bank Transfer (explicitly noting that live automated payment gateways are not connected).
- Server-side `buildAuthoritativeOrder` recalculates every line item from database prices, applies verified promo codes, computes delivery charges, deducts stock, and issues a unique `PZM-YYYYMMDD-XXXX` Order ID.

---

## 15. Order Management & Tracking

- Customers can inspect orders in `/account` or look up any Order ID at `/track-order`.
- Admins update `Order Status` and `Payment Status` in real time from `/admin`. Cancelling an active order automatically restores item stock.

---

## 16. API Documentation

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Server health check |
| `GET` | `/api/store/bootstrap` | Public | Store settings, categories, active promotions, testimonials |
| `POST` | `/api/store/validate-promo` | Public | Validate promo code |
| `POST` | `/api/store/newsletter` | Public | Save newsletter subscriber |
| `POST` | `/api/store/contact` | Public | Submit contact inquiry |
| `GET` | `/api/products` | Public | Filter, search, and sort products |
| `GET` | `/api/products/:slugOrId` | Public | Product detail, related items, and reviews |
| `POST` | `/api/products/:id/reviews` | Public/Auth | Submit product review |
| `POST` | `/api/products` | Admin | Create product |
| `PUT` | `/api/products/:id` | Admin | Update product / featured order / stock |
| `DELETE` | `/api/products/:id` | Admin | Delete product |
| `POST` | `/api/products/upload-image` | Admin | Upload product image (JPG/PNG/WebP, max 5MB) |
| `POST` | `/api/auth/register` | Public | Register customer account |
| `POST` | `/api/auth/login` | Public | Login and receive JWT |
| `GET` | `/api/auth/me` | Auth | Current user profile & addresses |
| `PUT` | `/api/auth/profile` | Auth | Update profile & password |
| `POST` | `/api/auth/wishlist/:productId` | Auth | Toggle wishlist item |
| `POST/DELETE` | `/api/auth/addresses` | Auth | Add or remove delivery addresses |
| `POST` | `/api/orders` | Public/Auth | Place order with server-side validation |
| `GET` | `/api/orders/my` | Auth | Customer order history |
| `GET` | `/api/orders/track/:orderNumber` | Public/Auth | Track order status |
| `GET` | `/api/orders` | Admin | List all orders |
| `PATCH` | `/api/orders/:id/status` | Admin | Update order and payment status |
| `GET` | `/api/admin/analytics` | Admin | KPIs and Chart.js datasets |
| `GET/PATCH` | `/api/admin/customers` | Admin | Customer overview and status toggle |
| `GET/POST/PUT` | `/api/admin/promotions` | Admin | Manage promotions |
| `GET/DELETE` | `/api/admin/subscribers` | Admin | Manage newsletter subscribers |
| `PUT` | `/api/admin/settings` | Admin | Update store settings |

---

## 17. Security Features

- `bcryptjs` salted password hashing (`10` salt rounds).
- Signed `jsonwebtoken` authentication with local runtime secret fallback (`data/.jwt_secret`).
- Role-based middleware (`requireAuth`, `requireAdmin`) isolating private customer orders and admin endpoints.
- Rate limiting via `express-rate-limit` on `/api/auth` and `/api/orders`.
- Strict `multer` MIME type + 5MB size limit for uploaded images.
- Authoritative server-side calculation of prices, promo discounts, delivery charges, and stock levels.

---

## 18. Installation & Local Execution Guide (Windows / macOS / Linux)

### Prerequisites
- **Node.js 20+** (includes `npm`)

### Installation
```bash
npm install
```

### Run in Development Mode
- Default port (`3000`):
```bash
npm run dev
```
- Or run on port `5000` on Windows PowerShell:
```powershell
$env:PORT=5000; npm run dev
```
- Or Windows Command Prompt (`cmd.exe`):
```cmd
set PORT=5000 && npm run dev
```

### Build & Run in Production Mode
```bash
npm run build
npm start
```

### Seeded Demonstration Accounts
- **Demo Customer:** `customer@planetzmart.com` / `Customer@123`
- **Demo Admin:** `admin@planetzmart.com` / `Admin@123`

---

## 19. Testing Results

- **Unit Tests (`npx --yes tsx --test src/utils/commerce.test.ts server/utils/orderMath.test.ts`):** 7/7 tests passing covering BDT formatting, discount calculations, cart totals, catalog filtering/sorting, server-side authoritative order math, stock rejection, and order ID formatting.
- **TypeScript & Production Build (`npm run lint` & `npm run build`):** Passed with zero errors.
- **Headless Browser Verification (`playwright-cli`):** Verified desktop (`1440x900`) and mobile (`390x844`) layouts, Add to Cart -> Checkout -> Order Confirmation, Admin authentication, Chart.js analytics rendering, and catalog category filtering with zero console errors.

---

## 20. Future Improvements

- Automated SSLCommerz / live bKash & Nagad tokenized payment gateway integration.
- Automated SMS/email order dispatch notifications.
- Multi-warehouse stock tracking and courier tracking API webhooks.
