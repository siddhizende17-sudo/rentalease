# phases.doc.md — RentEase

Breakdown of the project into manageable phases.

## Phase 1: Login & Authentication
- User registration (name, email/phone, password, city)
- Login / Logout
- Password reset flow
- JWT-based authentication & role-based authorization (Renter / Vendor-Admin /
  Platform Admin)

## Phase 2: Dashboard
- Product catalog layout, browsable by category (furniture / appliances)
- Overview cards: active rentals, upcoming deliveries, open maintenance
  requests
- Navigation setup (catalog, cart, my rentals, vendor/admin panels)
- Basic data visualization for admins (orders this month, utilization rate)

## Phase 3: CRUD Operations
- **Products:** vendor/admin create, edit, delete, list & detail views
  (category, rental price, security deposit, tenure options, images)
- **Cart & Checkout:** add to cart, select tenure, choose delivery
  date/location, review deposit + monthly rent, place order
- **Orders/Rentals:** view active rentals, rental history, request
  extension/return
- **Maintenance Requests:** create, track status, vendor resolution flow
- Search, filter (by category, city, price range), and sort (price, newest,
  availability)

## Phase 4: Additional Features
- Delivery & pickup scheduling (vendor-managed calendar)
- Availability engine: prevent double-booking across overlapping date ranges
- Admin tools: manage users, service areas, disputes & damage claims, reports
  & analytics
- Notifications: order confirmation, delivery reminder, return/extension
  reminder, maintenance status updates
- User profile with address/city and saved delivery locations

## Phase 5: Testing & Quality Assurance
- Unit testing (models, pricing/tenure calculations, utils, components)
- Integration testing (auth flow, checkout flow, availability/double-booking
  prevention, maintenance request lifecycle)
- Bug fixing from test cycles
- Performance testing (catalog load times, concurrent checkout handling)

## Phase 6: Deployment & Maintenance
- Deploy frontend (Vercel/Netlify) and backend (AWS/Render)
- Set up monitoring and collect user feedback
- Ongoing bug fixes and small improvements
- Plan future enhancements: mobile app, subscription bundles, online payments
  & auto-renewals, smart appliance tracking, furniture customization

---

**Rule for execution:** implement phases strictly in order. A phase is
considered "done" only when its features work end-to-end (UI + API + DB), not
just scaffolded. Log completion of each phase in `memory.md`.
