# EasyShop Zero-Gap Implementation Plan

**Goal:** Bring project from ~25% to 100% completion — Zero Gaps, Zero Missing, Zero Partial

---

## Phase 0: Foundation & Git Hygiene (Priority P0)

### 0.1 Fix .gitignore
- [ ] Add patterns: `*.bak`, `*.key`, `*.key.pub`, `*.pem`, `ssh-*`, `*.docx`, `*.pdf`, `*.txt` (large docs)
- [ ] Verify `.env` is ignored

### 0.2 Remove Tracked Secrets
- [ ] Remove all `.bak` files from git history
- [ ] Remove SSH keys (`.key`, `.key.pub`) from git history
- [ ] Run `git filter-branch` or BFG if needed

### 0.3 Add LICENSE
- [ ] Verify MIT LICENSE file exists and matches package.json
- [ ] Add if missing

### 0.4 Consolidate Root Documentation
- [ ] Archive 15+ root PDF/DOCX/TXT files to `docs/archive/`
- [ ] Keep only: README.md, IMPLEMENTATION_PLAN.md, CHANGELOG.md, LICENSE

### 0.5 Fix package.json Repository URL
- [ ] Update `repository.url` to `https://github.com/echelonx-ventures/shopping-2025`

---

## Phase 1: Security Hardening (Priority P0)

### 1.1 Fix Language Service Hardcoded Password (SE-1)
- [ ] backend/language-service/server.js line 160: Replace hardcoded password with env var

### 1.2 Add Helmet.js to All Node Services (SE-5)
Services missing Helmet: api-gateway, payment-service, notification-service, reviews-service, currency-service, language-service, loyalty-service, admin-config-service, admin-seller-service, order-service
- [ ] Add `helmet()` middleware to each

### 1.3 Add Request Body Limits (SE-4)
Services missing `express.json({ limit: '10kb' })`: api-gateway, payment-service, notification-service, reviews-service, currency-service, language-service, loyalty-service, admin-config-service, admin-seller-service, order-service
- [ ] Add body parser with limit to each

### 1.4 Fix CORS Wildcards (SE-2, SE-3)
- [ ] AI Service: Replace `allow_origins=["*"]` with explicit origins from env
- [ ] Audit all Node services for CORS configuration

### 1.5 Add Rate Limiting to All Services
- [ ] Ensure `express-rate-limit` configured on all 13 services

---

## Phase 2: API Gateway Implementation (Priority P0)

### 2.1 Create backend/api-gateway/server.js
- [ ] Express app with Helmet, CORS, rate limiting, body limit
- [ ] JWT authentication proxy middleware
- [ ] Service routing: `/api/users` → user-service:3001, `/api/products` → product-service:3002, etc.
- [ ] Health check endpoint
- [ ] Request logging
- [ ] Error handling

### 2.2 Configure Service Registry
- [ ] Define service URLs in .env (USER_SERVICE_URL, PRODUCT_SERVICE_URL, etc.)
- [ ] Add service discovery / health checks

---

## Phase 3: Missing Backend Services Implementation (Priority P0)

### 3.1 Payment Service (backend/payment-service/server.js)
- [ ] Stripe integration (PaymentIntent, webhooks)
- [ ] PayPal integration (optional)
- [ ] COD support
- [ ] Order payment verification
- [ ] Refund handling
- [ ] Webhook signature verification
- [ ] Unit tests

### 3.2 Notification Service (backend/notification-service/server.js)
- [ ] Email templates (order confirmation, shipping, password reset, welcome)
- [ ] SMTP integration (nodemailer)
- [ ] SMS integration (Twilio or similar)
- [ ] Push notification support (Firebase)
- [ ] Notification preferences per user
- [ ] Queue/async processing (bullmq or simple queue)
- [ ] Unit tests

### 3.3 Reviews Service (backend/reviews-service/server.js)
- [ ] CRUD: create, read, update, delete reviews
- [ ] Approve/reject moderation
- [ ] Rating aggregation (triggers in DB handle this)
- [ ] Helpful votes
- [ ] Seller response to reviews
- [ ] Unit tests

### 3.4 Currency Service (backend/currency-service/server.js)
- [ ] Exchange rate fetching (external API or fixed rates)
- [ ] Currency conversion endpoint
- [ ] Supported currencies list
- [ ] Cache rates (Redis or in-memory with TTL)
- [ ] Unit tests

### 3.5 Language Service (backend/language-service/server.js)
- [ ] Fix hardcoded password (SE-1)
- [ ] Translation management CRUD
- [ ] Locale detection
- [ ] Fallback language handling
- [ ] Unit tests

### 3.6 Loyalty Service (backend/loyalty-service/server.js)
- [ ] Points calculation (per config)
- [ ] Tier management (Bronze, Silver, Gold, Platinum)
- [ ] Rewards catalog CRUD
- [ ] Redemption logic
- [ ] Points expiry job
- [ ] Referral points
- [ ] Unit tests

### 3.7 Admin Config Service (backend/admin-config-service/server.js)
- [ ] System config CRUD (key-value with types)
- [ ] Feature flags
- [ ] Category-based config
- [ ] Cache with invalidation
- [ ] Unit tests

### 3.8 Admin/Seller Service (backend/admin-seller-service/server.js)
- [ ] Admin: User management, order management, analytics
- [ ] Seller: Product CRUD, order management, payouts, dashboard stats
- [ ] Role-based access control
- [ ] Unit tests

---

## Phase 4: Frontend API Layer (Priority P0)

### 4.1 Create frontend/web/src/services/api.js
- [ ] Axios instance with baseURL, interceptors
- [ ] Auth token management (attach, refresh on 401)
- [ ] Service modules: authApi, productApi, orderApi, cartApi, wishlistApi, reviewApi, loyaltyApi, currencyApi, languageApi, notificationApi, paymentApi, adminApi, sellerApi
- [ ] Error handling standardization
- [ ] Request/response transformers

### 4.2 Update Redux Store & Slices
- [ ] Verify authSlice, cartSlice, productSlice, orderSlice, wishlistSlice, reviewSlice, loyaltySlice, currencySlice, languageSlice, notificationSlice
- [ ] Ensure all thunks use api.js
- [ ] Add proper loading/error states

### 4.3 Wire Frontend Pages to Real APIs
- [ ] Checkout: Stripe Elements integration, createOrder thunk
- [ ] ProductDetail: Wishlist backend sync
- [ ] ProductList: Fetch categories from API
- [ ] Profile: Notification preferences
- [ ] OrderHistory: Cancel API
- [ ] Loyalty: Backend endpoints
- [ ] Reviews: Backend endpoints
- [ ] Wishlist: Backend endpoints

---

## Phase 5: Testing (Priority P1)

### 5.1 Backend Unit Tests (Jest + Supertest)
For each of 13 services:
- [ ] Health endpoint
- [ ] Auth middleware
- [ ] CRUD endpoints (happy path + validation errors)
- [ ] Edge cases
- [ ] Aim for >80% coverage

### 5.2 Frontend Tests (React Testing Library + Jest)
- [ ] Login page
- [ ] Register page
- [ ] ProductList page (search, filter, pagination)
- [ ] Cart page (update, remove)
- [ ] Checkout page (stepper, validation, Stripe mock)
- [ ] ProductDetail page
- [ ] OrderHistory page
- [ ] Profile page

### 5.3 Integration Tests
- [ ] Full order flow: cart → checkout → payment → order created → notification sent
- [ ] User registration → login → profile update
- [ ] Product review submission → approval → rating update

---

## Phase 6: Docker & DevOps (Priority P1)

### 6.1 Fix Dockerfiles (All 13 Services + Frontend + AI)
Each Dockerfile:
- [ ] Multi-stage build (builder → runtime)
- [ ] Non-root user
- [ ] Proper caching (package.json first)
- [ ] Health check
- [ ] Correct CMD

### 6.2 Fix docker-compose.yml
- [ ] Reference actual Dockerfiles
- [ ] Service dependencies (db → services → gateway)
- [ ] Networks, volumes
- [ ] Environment variables
- [ ] Health checks

### 6.3 CI/CD Pipeline Fixes
- [ ] Ensure `npm test` passes in CI
- [ ] Add Docker build step
- [ ] Add security scanning (trivy/snyk)

---

## Phase 7: Portal Integration (Priority P2)

### 7.1 Admin Portal
- [ ] Connect Dashboard to real APIs (stats, recent orders, users)
- [ ] ProductManagement: Full CRUD with images
- [ ] UserManagement: List, edit, ban, role change
- [ ] Add OrderManagement page
- [ ] Add Analytics page

### 7.2 Seller Portal
- [ ] Connect Dashboard to real APIs
- [ ] AddProduct: Image upload, variants, categories
- [ ] ProductList: Seller's products with stock/status
- [ ] ProductManagement: Edit, delete, duplicate
- [ ] Add OrderManagement page
- [ ] Add Payouts page

---

## Phase 8: Mobile App Completion (Priority P2)

### 8.1 Flutter Setup
- [ ] Complete pubspec.yaml with all dependencies
- [ ] Add analysis_options.yaml (linting rules)
- [ ] Configure flavors (dev, staging, prod)

### 8.2 State Management
- [ ] Add Provider/Riverpod providers for auth, cart, products, orders
- [ ] Create API service (Dio/HTTP) with interceptors
- [ ] Connect all screens to providers

### 8.3 Screen Implementation
- [ ] Verify all 12 screens compile and run
- [ ] Add missing: Wishlist, Reviews, Loyalty, Notifications
- [ ] Implement deep linking
- [ ] Add push notification handling

---

## Phase 9: Polish & Documentation (Priority P3)

### 9.1 Documentation Consolidation
- [ ] Archive old docs to `docs/archive/`
- [ ] Create `docs/architecture.md`
- [ ] Create `docs/api-reference.md`
- [ ] Create `docs/deployment.md`
- [ ] Create `docs/development.md`
- [ ] Update README.md to be concise with links to docs/

### 9.2 Code Quality
- [ ] ESLint/Prettier on all JS/TS
- [ ] Dart analyze on Flutter
- [ ] Remove console.logs, TODO comments
- [ ] Add JSDoc to public APIs

### 9.3 Final Verification
- [ ] Run full test suite
- [ ] Build all Docker images
- [ ] Run docker-compose up locally
- [ ] Verify all 13 services healthy
- [ ] Verify frontend loads and works
- [ ] Verify admin/seller portals work
- [ ] Verify mobile builds

---

## Progress Tracker

| Phase | Tasks | Complete | % |
|-------|-------|----------|---|
| 0: Foundation | 5 | 0 | 0% |
| 1: Security | 5 | 0 | 0% |
| 2: API Gateway | 2 | 0 | 0% |
| 3: Backend Services | 8 | 0 | 0% |
| 4: Frontend API | 3 | 0 | 0% |
| 5: Testing | 3 | 0 | 0% |
| 6: Docker/DevOps | 3 | 0 | 0% |
| 7: Portals | 2 | 0 | 0% |
| 8: Mobile | 3 | 0 | 0% |
| 9: Polish | 3 | 0 | 0% |
| **Total** | **37** | **0** | **0%** |

---

## Implementation Order (Sequential)

1. Phase 0: Foundation (git hygiene, license, docs)
2. Phase 1: Security (hardcoded password, Helmet, body limits, CORS)
3. Phase 2: API Gateway (unified entry point)
4. Phase 3: Backend Services (8 services - can parallelize within phase)
5. Phase 4: Frontend API Layer (api.js + Redux + wiring)
6. Phase 5: Testing (backend + frontend + integration)
7. Phase 6: Docker & DevOps
8. Phase 7: Portal Integration
8. Phase 8: Mobile App
9. Phase 9: Polish & Documentation

---

## Verification Criteria (Definition of Done)

Each task is complete when:
- [ ] Code written and linted
- [ ] Unit tests pass (>80% coverage for backend)
- [ ] Integration tests pass (where applicable)
- [ ] Docker build succeeds
- [ ] Service starts and health check passes
- [ ] Manual verification of key flows
- [ ] No console errors in browser
- [ ] No security warnings (npm audit, dart analyze)