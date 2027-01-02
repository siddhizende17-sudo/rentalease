# memory.md — RentEase

Project memory to keep track of progress, decisions, and current work. Update
this file at the end of every work session.

## 1. Memory (Key Context)
- Project: RentEase — monthly furniture & appliance rental platform
  (React/Vite + Express.js + MongoDB with Mongoose).
- Reference docs in repo root: `architecture.md`, `rules.md`, `phases.doc.md`,
  `design.md`.
- Build order: strictly phase-by-phase per `phases.doc.md`.
- UI bar: professional/trustworthy marketplace feel — see `design.md` for
  the full palette and type system (teal-green primary, amber price accent,
  Fraunces + Inter).
- User preferences and project settings: Node.js/npm, React 18/Vite, Express,
  and MongoDB with Mongoose. The catalog is database-backed with labeled demo
  seed data. Deployment target and live payment integration remain unselected.

## 2. What Happened (Log)
| Date | Change / Decision | Notes |
|---|---|---|
| _YYYY-MM-DD_ | Project docs (architecture, rules, phases, design, memory) created | Initial planning, no code written yet |
| 2027-01-01 | Built the responsive React marketplace foundation | Added catalog, product detail modal, cart, checkout, renter dashboard, admin dashboard, mock auth, and Express REST API shell |
| 2027-01-01 | Verified the running application | Production Vite build passed; frontend and API responded successfully; catalog navigation and cart flow were exercised in the browser |
| 2027-01-01 | Completed an implementation-gap audit | The current UI foundation is usable but does not yet satisfy full end-to-end phases. Priority gaps are real Phase 1 auth, database/persistence, role authorization, input validation, test suites, and availability-safe checkout. |
| 2027-01-01 | Started Phase 1 implementation | Added bcrypt password hashing, JWT token creation, role middleware, auth validation, rate limiting, password reset routes, session/cart localStorage, auth UI API integration, and route guards |
| 2027-01-01 | Verified Phase 1 auth units | The 5 authentication unit tests pass; database end-to-end verification is pending MongoDB configuration |
| 2027-01-01 | Selected MongoDB | Configured the app and docs to use MongoDB; added dotenv loading for Express |
| 2027-01-01 | Fixed standalone MongoDB registration compatibility | Replaced Prisma with Mongoose because Prisma requires MongoDB replica-set transactions; Mongoose supports the user's local standalone MongoDB server without service-level changes |
| 2027-01-01 | Verified account creation fix end-to-end | Mongoose connected to local MongoDB; signup and login succeeded through the frontend API proxy; temporary smoke-test users were deleted; frontend build and all 5 auth unit tests pass |
| 2027-01-01 | Completed Phases 1 and 2 | Added complete local auth flows (register/login/logout/reset), hashed reset tokens, token revocation, role-backed session validation, Mongo-backed catalog and renter/admin dashboards, product/rental/delivery/maintenance models, loading/error/empty states, and labeled demo product seeding |
| 2027-01-01 | Verified Phases 1 and 2 end-to-end | Signup, reset, login, renter dashboard, logout revocation, catalog seed data, renter/admin access separation, and six-month admin metrics were tested against local MongoDB through the frontend proxy; production build and 5 auth unit tests pass |
| 2027-01-01 | Completed Phase 3 workflows | Added vendor-scoped product CRUD and soft archive; persisted order, rental, and delivery checkout records; MongoDB atomic inventory reservations; rental extension and return requests; renter/vendor maintenance lifecycle; and category, city, price, availability, and sort filters |
| 2027-01-01 | Verified Phase 3 end-to-end | Seven tests pass, including MongoDB concurrency protection and integration coverage for vendor ownership, checkout persistence, service-city validation, extension, return request, maintenance resolution, and product archive; production build, API health, catalog rendering, city filtering, and mobile city selector smoke checks pass |
| 2027-01-01 | Completed Phase 4 additional features | Added vendor delivery/pickup scheduling, pickup completion and inventory release, interrupted-checkout recovery, saved profile addresses, in-app notifications and scheduled reminders, service-area administration, account management, dispute/damage-claim workflows, and aggregate reports |
| 2027-01-01 | Verified Phase 4 end-to-end | Eight tests pass, including MongoDB integration for profile locations, vendor schedule ownership/conflicts, pickup/rebooking availability, notifications/reminders, account deactivation, service areas, reports, disputes, and checkout recovery; production build and browser signup/profile/address/notification smoke checks pass |
| 2027-01-01 | Started Phase 5 quality assurance | Added Jest, jsdom, Babel, and React Testing Library; added catalog filtering/sorting and product-dialog keyboard-accessibility tests, plus date-clamping and input-validation unit tests; scoped Node's test command to `server/tests/*.test.js` so it does not execute Jest setup files |
| 2027-01-01 | Verified Phase 5 baseline | `npm test` passes all 15 Node tests and 3 UI tests; `npm run build` passes. Product detail dialogs now trap keyboard focus, close on Escape, and restore focus; cart drawer is inert while closed |
| 2027-01-01 | Ran Phase 5 browser journeys and responsive checks | Against local MongoDB, browser-tested registration, logout/login, saved address persistence, checkout, order confirmation, and rental visibility. Checked cart/product-dialog Escape and focus restoration at 360px; no horizontal overflow after layout settled. Removed the synthetic browser-test user and related order/rental/delivery/notification/reservation records afterward |
| 2027-01-01 | Fixed auth dialog state after browser testing | Reopening the auth dialog after registration/logout now starts at sign-in rather than retaining the prior signup mode; added a focused UI regression test |
| 2027-01-01 | Measured local catalog API baseline | 25 concurrent catalog reads returned 6 products; p50 185 ms, p95 226 ms, max 257 ms on this local development setup (not a production load test) |
| 2027-01-01 | Measured simultaneous checkout handling | Two checkouts racing for one test inventory unit completed in 163 ms and 94 ms; exactly one returned 201 and the other 409. Temporary load-test records were cleaned up |
| 2027-01-01 | Remediated npm vulnerability findings | Upgraded Mongoose to 9.14.2, Nodemailer to 11.4.1, Zod to 4.6.7, and aligned Jest/Babel Jest/jsdom environment to 28.1.3 to resolve the parse5 advisory; `npm audit` and `npm audit --omit=dev` now report zero vulnerabilities |
| 2027-01-01 | Completed Mongoose 9 compatibility cleanup | Replaced deprecated `new: true` query options with `returnDocument: 'after'`; MongoDB integration tests pass without Mongoose deprecation warnings |
| 2027-01-01 | Expanded Phase 5 accessibility checks and bundled fonts locally | Added axe scans for expanded catalog filters, empty/error catalog states, registration, and an empty cart; all 10 UI tests pass. Replaced the Google Fonts import with local Inter/Fraunces packages and confirmed both fonts load in-browser without Google Fonts requests |
| 2027-01-01 | Added and ran an isolated repeatable load check | `npm run test:load` used `rentease_loadtest`: 30 catalog reads p95 536 ms (51.7 req/s); 12 concurrent checkouts p95 764 ms, with 4 accepted and 8 expected inventory conflicts. Temporary records were cleaned up; these local results are not a production capacity guarantee |
| 2027-01-01 | Verified Phase 5 changes | `npm test` passes 15 API and 10 UI/accessibility tests; `npm run build` passes and bundles local font assets; `npm audit` reports zero vulnerabilities. Browser checks at 375px confirmed no horizontal overflow, product/cart dialogs close on Escape and restore focus, cart is inert when closed, and the mobile menu exposes expanded state |
| 2027-01-01 | Added repeatable real-browser route and contrast audits | Added Playwright + axe-core Chromium tests against isolated renter/admin fixtures. The three E2E tests scan public routes, auth/reset/product/cart dialogs, checkout, profile, rentals, admin, desktop/mobile layouts, and WCAG color contrast. Fixed contrast, footer button naming, heading hierarchy, and duplicate navigation landmark findings; all three tests pass |
| 2027-01-01 | Expanded the mixed-load profile and verified cleanup | `npm run test:load` now overlaps 5,000 catalog reads (50 workers) with 60 checkout attempts across five stock races. Local p95: catalog 194 ms (499.6 req/s); checkout 1,778 ms. Exactly 20 accepted and 40 inventory conflicts; both browser and load fixture records were verified removed |
| 2027-01-01 | Hardened empty-database API startup | Notification index initialization now creates its collection when absent before inspecting indexes; fresh isolated E2E databases start cleanly |
| 2027-01-02 | Made footer links lead to complete information pages | Added About, Careers, Support, Privacy, and Terms routes with accurate descriptions of current product behavior. Replaced the inert newsletter form with a working catalog link, added responsive information-page styling, and verified footer navigation with UI and browser accessibility tests |
| 2027-01-02 | Verified unauthenticated cart flow | Added browser coverage proving a guest can add an item, view the cart, refresh, and still see the item without signing in; checkout then presents the sign-in prompt. All four Playwright browser tests pass |
| 2027-01-02 | Displayed the signed-in user's name in the profile header | Added a name-and-profile link to the site header and the user's name beneath the profile title. Kept mobile header controls within the viewport; all 11 UI tests, four browser accessibility tests, and production build pass |
| 2027-01-02 | Moved sign-out to the profile page | Replaced the header sign-out control with a styled, visible profile-name link; added profile-page sign-out and a compact mobile header layout. Browser tests verify profile visibility, logout behavior, accessibility, and no mobile overflow; all 11 UI tests, four Playwright tests, and production build pass |
| 2027-01-02 | Scoped vendor navigation to admin roles | Showed “For vendors” only for vendor and platform admins, removed redundant “My profile”/dashboard profile shortcuts in favor of the profile-name link, and verified renter/admin navigation with all four Playwright tests, 11 UI tests, and a production build |
| 2027-01-02 | Polished profile page actions | Styled “Back to rentals” as a proper inline-flex link button and made “Sign out” a distinct destructive-style button; the renter Playwright test verifies the controls are separated on desktop and checks mobile layout, and the production build passes |
| 2027-01-02 | Applied professional dropdown styling across the app | Added consistent custom select controls, focus/hover/disabled states and selected-option styling, plus a raised responsive navigation panel. All four Playwright accessibility tests and the production build pass |
| 2027-01-02 | Restyled rental extension and return buttons | Increased the action area width, gave the extension and return actions distinct green and amber button treatments, and improved hover, focus, disabled, and mobile sizing; all four Playwright tests and the production build pass |
| 2027-01-02 | Redesigned the notification inbox popover | Added an unread summary, clearer read/unread rows, a scrollable full list, loading/empty states, responsive alignment, and accessibility coverage for desktop and mobile; all four Playwright tests and the production build pass |
| 2027-01-02 | Enabled mobile number entry at checkout | Replaced the read-only checkout phone field with an editable required telephone input, save the number to the signed-in user's profile when checkout succeeds, and verify both with integration and browser tests; 15 API tests, 11 UI tests, four Playwright tests, and production build pass |
| 2027-01-02 | Removed duplicate dropdown chevrons | Disabled the fallback CSS chevron when customizable native select pickers are supported, leaving a single picker icon; a browser assertion verifies it and the production build passes |
| 2027-01-02 | Centered notification inbox with a dismissible backdrop | Moved notifications into a centered modal with a blurred page backdrop, outside-click dismissal, Escape/focus handling, and background scroll lock; browser tests verify centering, dismissal, mobile layout, and accessibility |
| 2027-01-02 | Removed the header search control | Removed the redundant header search icon and its navigation/focus logic; the catalog search field remains available from Browse |
| 2027-01-02 | Expanded the demo catalog with 40 products | Added 20 furniture and 20 appliance listings with unique slugs and rental details; verified all 31 unique Unsplash image URLs and seeded 46 demo products into the local database |
| 2027-01-02 | Added image uploads to vendor inventory | Added a file picker, image optimization and preview, and bounded WebP/PNG/JPEG data-image support in product validation; 16 API tests, 11 UI tests, four browser tests, and production build pass |
| 2027-01-02 | Raised the product image size limit | Increased accepted image data/URL length to 2 MiB, source-file selection to 20 MB, and JSON request parsing to 3 MB; integration-tested an upload larger than 1 MiB and all test suites/build pass |
| 2027-01-02 | Improved mobile and tablet layouts | Fixed signed-in header overflow at 320px, wrapped long platform-admin account emails, and collapsed dashboard sidebars on tablet widths to prevent inventory overflow; five browser tests cover 320px, 375px, and 768px layouts, all pass |

## 3. Currently Working On
- **Feature/task:** Phases 1–4 implemented. Phase 5 browser journeys, full-route axe/contrast coverage, responsive checks, local fonts, and bounded mixed-load benchmarking pass locally. Public, renter, checkout, catalog/dialog, and vendor-admin layouts are checked at narrow phone and tablet widths. Footer company/support/legal links work; signed-in header shows the profile name, vendor navigation is role-gated, sign-out is on the profile page, header search has been removed while catalog search remains, demo seed data includes 23 products in each category, and vendor inventory supports optimized image uploads with previews.
- **Current file/module:** `src/App.jsx`, `src/App.test.jsx`, `src/styles.css`, `e2e/accessibility.spec.js`, `playwright.config.js`, and `server/tests/load-test.js`
- **What's next:** For deployment sizing, repeat the mixed-load profile against isolated staging infrastructure configured with representative production traffic and explicit latency/error-rate objectives.

## 4. Audit Decisions
- Database choice: MongoDB with Mongoose, per user's preference. This supports the local standalone MongoDB setup for single-document operations.
- ORM choice: Mongoose. Do not mix database ORMs.
- Styling gap: the project currently uses structured vanilla CSS instead of the Tailwind CSS baseline named by `rules.md`; Tailwind should be adopted or the project docs should explicitly approve the current CSS system.
- Font decision: Inter and Fraunces are bundled locally through Fontsource. Production build contains local WOFF2 assets, and browser checks confirmed the fonts load without Google Fonts requests.
- State gap: the cart persists in localStorage; saved delivery locations persist in the user profile. The JWT remains in React memory and is intentionally cleared on reload; server-side cart sync remains future work.
- Security/consistency gap: authentication validation, JWT verification, role middleware, and rate limiting exist. Checkout uses atomic per-product reservations and a scheduled recovery routine that removes stale pending orders and reconciles completed pickups. Vendor calendar overlap checks currently use a database query and should be made atomic if concurrent vendor scheduling becomes a production requirement.
- UX/accessibility status: loading, empty, network-error, inline-validation, and transient checkout-failure states exist; cart contents survive refresh. Product/auth dialogs and cart drawer use keyboard focus trapping, Escape handling, focus restoration, and closed-drawer inertness. Eleven UI tests plus four Chromium/axe E2E tests cover catalog states, footer information routes, public/authenticated routes, checkout, profile, rentals, admin, dialogs, mobile layouts, and WCAG color contrast. These automated scans pass; manual assistive-technology validation remains advisable.
- API gap: Mongoose-backed auth, catalog CRUD, checkout, rental lifecycle, maintenance, delivery/pickup scheduling, saved addresses, in-app notifications/reminders, service areas, account/dispute management, and reports are implemented. Notification delivery is in-app; SMTP/email and push integrations are not configured.
- Testing status: `npm test` passes 15 Node unit/integration tests and 11 React UI/accessibility tests; `npm run test:e2e` passes four isolated Chromium browser audits covering application and footer information routes plus WCAG contrast; `npm run build` passes; npm audit reports zero known vulnerabilities. The mixed load test runs 5,000 catalog reads at concurrency 50 alongside 60 checkout attempts. Local synthetic results do not establish production capacity; staging traffic profiles and service-level objectives are still needed for deployment sizing.
- Tooling note: Jest 28 runs in ESM mode with Node's `--experimental-vm-modules`. Dependency remediation is complete; both full and production-only npm audits report zero known vulnerabilities. npm reported that the esbuild install script was blocked by package install-script policy; the production build still passes.
- Email setup: local development returns a one-time reset token in the UI; production reset emails require SMTP settings and have not been verified against a real SMTP provider.
- Operations gap: add deployment configuration and monitoring, plus a managed background-job strategy for recovery/reminders; current jobs run in the API process. Demo seed data is labeled, and Bengaluru service hours are seeded by `npm run seed:demo`.

## 5. Update Instructions
- Keep this file accurate — remove outdated or irrelevant entries as phases
  complete.
- Update after every session, even short ones.

## 6. Purpose
- Maintain context across sessions so work doesn't restart from zero.
- Improve productivity and consistency across contributors (including AI
  assistants).
- Ensure no important decision or open issue is forgotten.
