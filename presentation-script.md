# RentEase Application Presentation Script

**Suggested length:** 6–8 minutes  
**Audience:** product reviewers, classmates, or potential users  
**Demo URL:** `http://localhost:5173`

## Before the presentation

- Start MongoDB and confirm `.env` points to the intended development database.
- In the project terminal, run `npm run dev` and wait for both the API and Vite client to start.
- In a second terminal, run `npm run seed:demo` if the catalog needs sample products.
- Prepare separate demo accounts for a renter, vendor admin, and platform admin. New sign-ups receive the renter role; elevated roles must be assigned by a platform admin or provisioned in the development database before the demo.
- Sign in once with each demo account beforehand and check that the corresponding dashboard opens.
- Do not show `.env`, passwords, JWT secrets, or database credentials while presenting.

## Presentation

### 1. Introduction — Home page

**[Open `http://localhost:5173`]**

“Hello everyone. I’m presenting RentEase, a furniture and appliance rental application. The idea is to help people furnish a home without buying every item upfront. Customers can browse products, choose a rental period, arrange delivery, and manage their rentals. Vendors manage inventory and service work, while platform administrators oversee the marketplace.”

“This is the home page. It introduces the service, explains the basic rental process, and highlights the collection. The navigation gives us access to browsing, the cart, sign-in, and role-specific areas.”

### 2. Browse products — Catalog

**[Click Browse, or open `/catalog`]**

“The catalog is backed by the application database. Visitors can search products, filter by category, delivery city, availability, and monthly price, and sort the results. Sample listings are marked so they are distinguishable from vendor listings.”

**[Search or change a filter. Open a product.]**

“Opening a product shows its monthly price, refundable deposit, and rental-tenure choices. I can add it to the cart from the card or product details.”

### 3. Cart and checkout

**[Add an item and open the cart.]**

“The cart shows selected items, quantities, monthly rent, and the refundable deposit. Cart contents are kept across page refreshes on this browser.”

**[Choose Continue to checkout.]**

“Checkout requires a signed-in renter. The renter can choose a saved delivery location or enter an address, select from the delivery time options, and review the order before confirming.”

“Inventory availability is checked by the API when an order is placed, so simultaneous requests cannot reserve more units than are available. This demo records the rental and delivery; payment is currently listed as payment at delivery. It does not process online payments.”

**[If not signed in, show the sign-in prompt; do not place a test order unless the demo database is intended for it.]**

### 4. Renter account — Rentals and profile

**[Sign in as the renter demo account. Open My rentals.]**

“The renter dashboard summarizes active rentals, upcoming deliveries, and open service requests. From here, renters can review rental history, request an extension or return, submit a maintenance request, and open a support case.”

**[Open My profile.]**

“The profile page lets renters update their personal details and save delivery locations for faster checkout. The notification bell provides in-app account and rental updates.”

### 5. Vendor workspace

**[Sign out, sign in as the vendor-admin demo account, then choose For vendors or open `/admin`.]**

“Vendor admins use the vendor workspace. They can add, edit, or archive their products, including price, deposit, stock, image, and service cities. Vendor access is scoped to the vendor’s own inventory and assigned service work.”

“The workspace also includes maintenance requests, delivery and pickup scheduling, dispute handling, and business reports. Vendors can update delivery times and move jobs through their available statuses.”

**Presenter note:** The admin route is protected. A renter account cannot open it; the app redirects that user away. The vendor account must already have the `VENDOR_ADMIN` role.

### 6. Platform administration

**[Sign out, sign in as the platform-admin demo account, then open `/admin`.]**

“The platform admin sees the marketplace overview: rental activity, monthly rental value, utilization, requests, and upcoming deliveries. They also have the vendor workspace tools, plus platform-wide user and service-area management.”

“From User accounts, the platform admin can change account roles or deactivate an account. Service-area settings control which cities are active and the configured delivery hours.”

“Platform admins have broader access than vendors. This account should be restricted to trusted operators.”

### 7. How the application works

**[Optionally show the project terminal or describe without exposing configuration.]**

“The frontend is built with React and Vite. The API is built with Express, and MongoDB with Mongoose stores accounts, products, orders, rentals, delivery jobs, maintenance requests, notifications, service areas, and support cases. The API validates requests and checks the user’s role before allowing protected operations.”

“The application has automated unit and UI tests, real-browser accessibility checks, and an isolated load-test command. Inter and Fraunces are bundled locally, so the application does not depend on Google Fonts being reachable.”

### 8. Closing

“To recap, RentEase connects three workflows: renters find and manage rentals, vendors manage inventory and service fulfillment, and platform administrators manage marketplace-wide settings and accounts. The core browsing, checkout, rental, and operations workflows are implemented and tested.”

“Some production work remains before launch: deploy to production infrastructure, run load tests using representative staging traffic, configure real email delivery and monitoring, and integrate online payments if required. Thank you. I’m happy to take questions.”

## Role and page quick reference

| Role | Pages and access | Main tasks |
|---|---|---|
| Visitor | Home, catalog, product details, cart, sign-in | Discover and filter products; build a cart; create an account or sign in |
| Renter | Visitor pages, checkout, `/rentals`, `/profile` | Place rentals, manage saved locations, request extensions/returns, submit maintenance or support cases |
| Vendor admin | Visitor pages and `/admin` | Manage owned inventory, vendor-scoped operations, deliveries/pickups, maintenance, disputes, and reports |
| Platform admin | All vendor tools plus platform controls | Manage users and roles, service areas and hours, and marketplace-wide operations and reports |

## Page routes

| Route | Purpose |
|---|---|
| `/` | Home page and featured products |
| `/catalog` | Searchable and filterable rental catalog |
| `/checkout` | Delivery details, schedule selection, and order confirmation |
| `/rentals` | Signed-in renter dashboard, rental actions, maintenance, and support |
| `/profile` | Signed-in user's details and saved delivery addresses |
| `/admin` | Role-protected vendor and platform-admin workspace |

## Presenter troubleshooting notes

- **`/admin` returns to the home page:** confirm you signed in with a `VENDOR_ADMIN` or `PLATFORM_ADMIN` account. New registrations are renters by default.
- **Catalog is empty:** confirm MongoDB is running, `.env` has the correct `DATABASE_URL`, and run `npm run seed:demo`.
- **The app does not load:** confirm `npm run dev` is still running and inspect its terminal for startup errors.
- **No elevated demo account exists:** prepare one in the development database before the presentation, or ask an existing platform admin to assign the role. There is no built-in default admin username or password.
- **Keep private configuration private:** never paste or project values from `.env`.
