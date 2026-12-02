# EasyShop 100% Implementation Plan

> **Goal:** Move every area from its current score to 100%.
> **Order:** Foundation → Security → Frontend → Tests → Portals → Mobile → Polish.
> **Tracker:** Each task has a `[ ]` checkbox. Check `[x]` when the task is fully done (code committed, tests passing).

---

## Phase 0 — Foundation & Hygiene (Prerequisite for Everything)

These tasks are blockers for every later phase. Do them first.

### PH-1: Purge .bak files from git
- [ ] Add `*.bak` to `.gitignore`
- [ ] Run `git rm -r --cached **/*.bak` to untrack all 100+ backup files
- [ ] Verify `.gitignore` now blocks `.bak` from every subfolder
- [ ] Commit with message: "chore: remove .bak files and add to .gitignore"

### PH-2: Create .env.example
- [ ] Create `.env.example` at project root listing every env var used across all services (JWT_SECRET, DB_HOST, DB_USER, DB_PASSWORD, DB_NAME, STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, EMAIL_USER, EMAIL_PASS, all `*_SERVICE_URL` vars, FRONTEND_URL, CORS_ORIGINS, etc.)
- [ ] Add a short comment explaining each var
- [ ] Verify it is NOT excluded by `.gitignore` (the `!.env.example` line already exists)

### PH-3: Add LICENSE file
- [ ] Create `LICENSE` at root with MIT text matching `package.json`'s `"license": "MIT"`

### PH-4: Fix .gitignore gaps
- [ ] Add `*.bak`, `*.key.pub`, `ssh-*` to `.gitignore` (public SSH key is committed)
- [ ] Add `*.docx`, `*.pdf`, `*.txt` (large binary docs — move to docs/ or link externally)

### PH-5: Consolidate root-level documentation
- [ ] Move/merge the 15+ root `.txt`, `.pdf`, `.docx` deployment guides into `docs/deployment/` with a single master `README.md`
- [ ] Delete duplicates (there are at least 5 near-duplicate deployment guides)
- [ ] Keep only: one `.md`, one `.pdf`, one `.txt` summary at root

---

## Phase 1 — Security Fixes (All High/Medium Findings)

### SE-1: Fix hard-coded password in language-service
- [ ] In `backend/language-service/server.js:160` — replace any hard-coded credential with `process.env.*` variable
- [ ] Add the new env var to `.env.example`

### SE-2: Fix CORS wildcard in ai-service
- [ ] In `backend/ai-service/app.py:25` — change `allow_origins=["*"]` to `allow_origins=os.getenv("CORS_ORIGINS", "http://localhost:3000").split(",")`
- [ ] Add `CORS_ORIGINS` to `.env.example` with default `http://localhost:3000,https://easyshop.echelonxventures.org`

### SE-3: Add CORS fix to all Node services
- [ ] Audit every `server.js` for `cors('*')` or `origin: '*'` — replace with env-based allowed origins list
- [ ] Services to check: user-service, product-service, order-service, payment-service, notification-service, admin-seller-service, reviews-service, currency-service, loyalty-service, admin-config-service, api-gateway

### SE-4: Add request body size limits
- [ ] Add `express.json({ limit: '10kb' })` (or appropriate limit) to every service to prevent payload-bomb attacks

### SE-5: Add Helmet.js security headers
- [ ] Add `helmet` middleware to every Node service (12 services) for X-Content-Type-Options, X-Frame-Options, etc.

---

## Phase 2 — Frontend Core (Web App)

This is the biggest gap: backend exists for every feature, but most frontend pages are stubs.

### FE-1: Implement Checkout.js (Critical — purchase flow broken)
- [ ] Build full checkout form: shipping address, billing address, payment method selection
- [ ] Integrate with `payment-service` via `api.js` endpoints
- [ ] Add order summary sidebar (cart items, subtotal, tax, shipping, total)
- [ ] Add Stripe Elements / card input (or redirect to Stripe Checkout)
- [ ] Handle checkout errors (declined card, network error)
- [ ] Redirect to order-confirmation on success
- [ ] Add Redux actions in `orderSlice.js` for checkout

### FE-2: Implement Profile.js (Critical)
- [ ] Display user info (name, email, phone, avatar)
- [ ] Edit profile form with validation
- [ ] Change password form
- [ ] Order history tab (link to OrderHistory.js)
- [ ] Notification preferences toggle (wire to notification-service)
- [ ] Loyalty level & points display (wire to loyalty-service)

### FE-3: Implement OrderHistory.js
- [ ] Fetch orders from `order-service`
- [ ] Display order list with status badges (pending, processing, shipped, delivered, cancelled)
- [ ] Click to expand order details (items, total, tracking)
- [ ] Cancel order button (for pending orders)

### FE-4: Add Reviews UI
- [ ] Create `Reviews.js` component (display on ProductDetail page)
- [ ] Review submission form (rating 1-5 stars, text review, optional photo upload)
- [ ] Wire to `reviews-service` endpoints
- [ ] Display average rating and review list with pagination

### FE-5: Add Wishlist UI
- [ ] Create `Wishlist.js` page
- [ ] Heart/favorite button on product cards (ProductList, ProductDetail, Home)
- [ ] Wire to wishlist backend endpoints (DB table exists)
- [ ] Move item from wishlist to cart

### FE-6: Add Multi-Currency UI
- [ ] Currency selector dropdown in Navbar (USD, EUR, GBP, INR, etc.)
- [ ] Store selected currency in Redux/localStorage
- [ ] Wire to `currency-service` to convert all displayed prices
- [ ] Persist preference across sessions

### FE-7: Add Multi-Language UI
- [ ] Language selector in Navbar (15+ languages)
- [ ] Wire to `language-service` for translated strings
- [ ] Store preference in Redux/localStorage
- [ ] RTL support for Arabic/Hebrew

### FE-8: Add Loyalty Programme UI
- [ ] Loyalty badge/level indicator in Navbar
- [ ] Points balance display on Profile page
- [ ] Rewards shop page (redeem points for discounts)
- [ ] Progress bar to next level
- [ ] Wire to `loyalty-service`

### FE-9: Enhance ProductDetail.js
- [ ] Add product image gallery/carousel
- [ ] Add reviews section (from FE-4)
- [ ] Add "similar products" (from AI recommendations)
- [ ] Add wishlist heart button (from FE-5)

### FE-10: Enhance ProductList.js
- [ ] Add advanced filters sidebar (price range, category, brand, rating, availability)
- [ ] Add sort options (price, rating, newest, popularity)
- [ ] Add search bar with autocomplete
- [ ] Add grid/list view toggle
- [ ] Add pagination or infinite scroll

### FE-11: Enhance Navbar.js
- [ ] Add currency selector (FE-6)
- [ ] Add language selector (FE-7)
- [ ] Add loyalty badge (FE-8)
- [ ] Add search bar with dropdown results
- [ ] Add wishlist link
- [ ] Responsive hamburger menu for mobile

### FE-12: Enhance Footer.js
- [ ] Add proper footer sections: about, quick links, contact, social media, newsletter signup
- [ ] Make it responsive

### FE-13: AI Features UI
- [ ] AI recommendations section on Home page (personalized products)
- [ ] AI chatbot widget (floating button → chat window)
- [ ] Wire to `ai-service` endpoints

---

## Phase 3 — Testing (Zero → Full Coverage)

Currently 0 tests exist. Jest is already in `devDependencies` for backend services.

### TE-1: Setup test infrastructure
- [ ] Add Jest + supertest to ALL backend service `package.json` devDependencies (some already have it)
- [ ] Create `backend/tests/setup.js` — shared test setup (DB mock, env setup)
- [ ] Create `backend/tests/fixtures/` — sample user, product, order data for tests

### TE-2: user-service tests
- [ ] `backend/user-service/tests/auth.test.js` — register, login, password reset, JWT validation
- [ ] `backend/user-service/tests/user.test.js` — get profile, update profile, delete account
- [ ] Ensure `npm test` runs in user-service

### TE-3: product-service tests
- [ ] `backend/product-service/tests/product.test.js` — CRUD, search, filter, categories
- [ ] `backend/product-service/tests/auth.test.js` — unauthenticated access denied

### TE-4: order-service tests
- [ ] `backend/order-service/tests/order.test.js` — create order, get orders, cancel, update status
- [ ] `backend/order-service/tests/auth.test.js` — can only access own orders

### TE-5: payment-service tests
- [ ] `backend/payment-service/tests/payment.test.js` — process payment, refund, webhook handling (mocked)
- [ ] Mock Stripe calls (no real payments)

### TE-6: notification-service tests
- [ ] `backend/notification-service/tests/notification.test.js` — send notification, list, preferences

### TE-7: reviews-service tests
- [ ] `backend/reviews-service/tests/review.test.js` — create, read, update, delete, moderation

### TE-8: ai-service tests
- [ ] `backend/ai-service/tests/test_recommendations.py` — mock ML calls, verify response format
- [ ] `backend/ai-service/tests/test_chatbot.py` — mock LLM, verify response structure

### TE-9: Remaining service tests
- [ ] currency-service: conversion accuracy, supported currencies
- [ ] language-service: translation endpoints, fallback language
- [ ] loyalty-service: level calculation, points earning/redeeming
- [ ] admin-config-service: CRUD settings, feature flags
- [ ] admin-seller-service: seller approval, product approval

### TE-10: Frontend tests
- [ ] `frontend/web/src/pages/__tests__/Login.test.js` — form validation, login dispatch
- [ ] `frontend/web/src/pages/__tests__/Home.test.js` — renders featured products
- [ ] `frontend/web/src/pages/__tests__/Checkout.test.js` — form submission (after FE-1)
- [ ] `frontend/web/src/store/slices/__tests__/authSlice.test.js` — Redux actions/reducers
- [ ] `frontend/web/src/services/__tests__/api.test.js` — mocked API calls

### TE-11: Integration tests
- [ ] `backend/tests/integration.test.js` — full flow: register → login → add to cart → checkout → order created
- [ ] Run with a test Docker Compose stack (or mocked DB)

---

## Phase 4 — Portals (Admin, Seller, Analytics, Support)

### PT-1: Admin Portal
- [ ] Replace stub `admin_portal/src/pages/admin/Dashboard.js` with real dashboard: total users, total products, total orders, revenue charts, recent activity feed
- [ ] Wire to `admin-seller-service` analytics endpoints
- [ ] Add product management page (approve/reject new products)
- [ ] Add user management page (ban/unban, role change)
- [ ] Add system settings page (wire to admin-config-service)
- [ ] Add feature flags page

### PT-2: Seller Portal
- [ ] Replace stub `seller_portal/src/pages/seller/Dashboard.js` with seller dashboard: sales, orders, inventory, earnings
- [ ] Add product management (add/edit/delete own products)
- [ ] Add order management (view, update status of own orders)
- [ ] Add earnings/withdrawal page

### PT-3: Analytics Portal
- [ ] Replace stub `analytics_portal/src/pages/analytics/Dashboard.js` with real charts
- [ ] Add sales analytics (daily/weekly/monthly revenue)
- [ ] Add product analytics (top sellers, low stock alerts)
- [ ] Add user analytics (registration trends, active users)
- [ ] Add AI-powered insights (sales forecast from ai-service)

### PT-4: Support Portal
- [ ] Create support ticket backend in a new service or extend notification-service
- [ ] Add ticket creation form to `support_portal/src/pages/support/TicketList.js`
- [ ] Add ticket detail view with reply thread
- [ ] Add ticket assignment to agents
- [ ] Add ticket status management (open, in-progress, resolved, closed)

---

## Phase 5 — Mobile App (Flutter)

### MO-1: Checkout & Payment
- [ ] Implement `checkout_screen.dart` with shipping address form, payment method, order summary
- [ ] Integrate with payment-service via API
- [ ] Handle payment success/failure screens

### MO-2: Profile & Order History
- [ ] Flesh out `profile_screen.dart` — user info, edit, settings
- [ ] Flesh out `order_history_screen.dart` — order list, status, details

### MO-3: Reviews & Wishlist
- [ ] Add `reviews_screen.dart` to product detail
- [ ] Add `wishlist_screen.dart`
- [ ] Add wishlist toggle on product cards

### MO-4: AI Features
- [ ] Add `recommendations_screen.dart` — AI-powered product recommendations
- [ ] Add floating chat widget for AI chatbot

### MO-5: Settings & Localization
- [ ] Add `settings_screen.dart` — language, currency, notifications toggle
- [ ] Wire to language-service and currency-service

### MO-6: Polish
- [ ] Add `analysis_options.yaml` with lint rules
- [ ] Add pubspec dependencies for missing packages (e.g., cached_network_image, flutter_staggered_grid_view)
- [ ] Ensure all screens have proper error/loading states
- [ ] Add proper offline state handling

---

## Phase 6 — Database & DevOps

### DB-1: Add migration runner
- [ ] Create `database/migrations/` folder with versioned SQL files (001_initial.sql, 002_extended.sql, etc.)
- [ ] Create a simple Node script `database/run-migrations.js` that applies pending migrations
- [ ] Add migration table to track applied migrations

### DB-2: Add seed data runner
- [ ] Create `database/run-seeds.js` — loads `seeds/sample-data.sql`
- [ ] Add seed data for: sample users (admin, seller, customer), sample products (20+), sample categories

### DV-1: Fix CI/CD pipeline
- [ ] Update `.github/workflows/deploy.yml` to use real test commands (after Phase 3)
- [ ] Add caching for npm install
- [ ] Add Docker layer caching
- [ ] Add deployment rollback step

### DV-2: Add health check aggregation
- [ ] Enhance API gateway health endpoint to ping all services and return status map
- [ ] Add `/health/detailed` endpoint

### DV-3: Add monitoring documentation
- [ ] Add `docs/monitoring.md` — how to set up Prometheus + Grafana for the services
- [ ] Add `docs/alerting.md` — alert rules for service downtime, high error rate

---

## Phase 7 — Polish & Documentation

### PO-1: README.md update
- [ ] Add quick-start section with `npm run dev` instructions
- [ ] Add architecture diagram link
- [ ] Add API documentation link
- [ ] Add contribution guidelines

### PO-2: API documentation
- [ ] Verify `docs/api/openapi-spec.yaml` covers all 13 services
- [ ] Add missing endpoints (loyalty, currency, language, reviews, config services)
- [ ] Add example request/response for every endpoint

### PO-3: Consolidate documentation
- [ ] Merge duplicate deployment guides into one master guide
- [ ] Add cross-reference table: "Which guide for which task?"
- [ ] Remove root-level PDF/DOCX files (keep only in docs/)

### PO-4: Clean up package.json references
- [ ] Fix `repository.url` from `your-username/easyshop` to real URL
- [ ] Verify all workspace scripts work (`npm run dev`, `npm run build`, `npm run test`)

### PO-5: Final verification
- [ ] Run `npm run build` — verify frontend builds clean
- [ ] Run `npm run test` — verify all tests pass
- [ ] Run `docker-compose up -d` — verify all services start
- [ ] Run `npm run health:check` — verify all services respond
- [ ] Verify every checkbox above is `[x]`

---

## Progress Tracker

| Phase | Tasks | Current % | Target |
|---|---|---|---|
| Phase 0 — Foundation | 5 | 0% | 100% |
| Phase 1 — Security | 5 | 0% | 100% |
| Phase 2 — Frontend | 13 | 30% (Home, Login, Register, Cart, basic product pages done) | 100% |
| Phase 3 — Testing | 11 | 0% | 100% |
| Phase 4 — Portals | 4 | 10% (structure exists, dashboards stubbed) | 100% |
| Phase 5 — Mobile | 6 | 50% (structure + screens exist, not buildable) | 100% |
| Phase 6 — DB/DevOps | 5 | 30% (schema + docker-compose done) | 100% |
| Phase 7 — Polish | 5 | 20% (README exists, docs verbose) | 100% |
| **Total** | **48** | **~20%** | **100%** |

---

## How to Use This Plan

1. **Work in order** — each phase depends on the previous one.
2. **Check off each task** by changing `[ ]` to `[x]` when the task is fully done.
3. **Ask Euron Code** to execute one task at a time: "Do FE-1" or "Do TE-2".
4. **After each phase**, run the full test suite and `npm run build` to confirm nothing broke.
5. **Estimated effort:**
   - Phase 0: 30 min (cleanup)
   - Phase 1: 1 hour (security fixes)
   - Phase 2: 2-3 days (biggest work — 13 frontend features)
   - Phase 3: 1-2 days (48+ test files)
   - Phase 4: 1 day (4 portals)
   - Phase 5: 1-2 days (mobile polish)
   - Phase 6: 1 day (migrations + DevOps)
   - Phase 7: 1 day (docs + verification)
