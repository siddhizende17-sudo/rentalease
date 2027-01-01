# architecture.md — RentEase

High-level design and structure of the application.

## 1. Architecture Overview

RentEase follows a **client-server, REST-based architecture**:

```
[ React/Next.js Frontend ]  <--- REST API (JSON) --->  [ Express.js Backend ]  <--->  [ MongoDB / PostgreSQL ]
        |                                                        |
   Tailwind UI                                          Auth (JWT) + Business Logic
   State: Context/Redux                                 REST controllers per entity
                                                          Inventory & availability engine
```

**Components**
- **Frontend (SPA):** product catalog, cart/checkout, rental dashboard, delivery
  scheduling; talks to the backend only through REST endpoints.
- **Backend (API server):** Express.js app exposing REST routes, handling auth,
  validation, pricing/tenure rules, and inventory availability; the single
  source of truth for data.
- **Database:** stores Users, Products, Categories, Rental Plans,
  Orders/Rentals, Deliveries, Maintenance Requests, Vendors, Service Areas.
- **Inventory & availability engine:** the part of the backend that decides
  whether a product is available for a requested tenure/date range, and locks
  it once a rental is confirmed — this is the module most prone to race
  conditions, so it gets its own service layer rather than living in a
  controller.
- **Notification layer:** delivery reminders, return/extension reminders,
  maintenance-ticket status updates.

**How components interact**
1. User authenticates → backend issues a JWT.
2. Frontend attaches the JWT to every API call.
3. Backend validates role (User / Vendor-Admin / Platform Admin) before
   performing an action (e.g., only a vendor can update their own inventory).
4. A checkout request goes through: cart validation → availability check →
   deposit + rent calculation → order creation → delivery scheduling.
5. Writes (orders, maintenance requests) go through backend validation before
   hitting the database.

## 2. Folder & File Structure

```
rentease/
├── client/                        # React/Next.js frontend
│   ├── src/
│   │   ├── components/            # Reusable UI (ProductCard, Button, Modal, Navbar, PriceTag)
│   │   ├── pages/                 # Route-level views (Catalog, ProductDetail, Cart, Checkout, MyRentals, VendorDashboard, AdminDashboard)
│   │   ├── features/              # Feature-sliced logic (auth, catalog, cart, rentals, maintenance)
│   │   ├── hooks/                 # Custom React hooks
│   │   ├── context/                # Auth/cart context providers
│   │   ├── services/               # API call wrappers (axios/fetch)
│   │   ├── styles/                 # Tailwind config, global CSS, design tokens
│   │   └── utils/                  # Formatters (currency, dates), validators
│   └── public/
├── server/                         # Express.js backend
│   ├── src/
│   │   ├── config/                 # DB connection, env config
│   │   ├── models/                 # User, Product, Category, RentalPlan, Order, Delivery, MaintenanceRequest, Vendor, ServiceArea
│   │   ├── controllers/            # Request handlers per entity
│   │   ├── routes/                 # REST route definitions
│   │   ├── middleware/             # auth, role-check, error handler, validation
│   │   ├── services/               # Business logic — pricing, availability/inventory locking, scheduling
│   │   └── utils/                  # Helpers (logger, response formatter)
│   └── tests/                      # Unit & integration tests
├── architecture.md
├── rules.md
├── phases.doc.md
├── design.md
├── memory.md
└── README.md
```

## 3. Tech Stack

| Layer | Choice |
|---|---|
| Frontend | React.js / Next.js, Tailwind CSS or Bootstrap |
| Backend | Node.js, Express.js, REST |
| Database | MongoDB with Mongoose |
| Auth | JWT-based sessions |
| Payments | Stubbed/mock in Phase 1; pluggable gateway (Razorpay/Stripe) later |
| Deployment | Vercel/Netlify (frontend), AWS/Render (backend) |
| Version control | Git + GitHub |
