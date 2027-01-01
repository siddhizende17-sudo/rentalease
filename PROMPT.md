# Master Build Prompt — RentEase (Furniture & Appliance Rental Platform)

Use this prompt with an AI coding assistant (Claude Code, Cursor, etc.) to build the
application end-to-end. It references the four companion documents that must sit in
the project root: `architecture.md`, `rules.md`, `phases.doc.md`, `design.md` — and a
`memory.md` that the assistant keeps updated as it works.

---

## 1. Project Summary

Build **RentEase**, a web-based monthly rental platform for furniture and
appliances, aimed at students and working professionals who relocate often and
prefer renting over buying (closest reference: RentoMojo).

## 2. Instruction to the AI Assistant

> You are acting as a full-stack engineering partner. Before writing any code:
> 1. Read `architecture.md` to understand the system design and folder structure.
> 2. Read `rules.md` and follow it strictly — it defines approved tech, banned
>    patterns, and the boundaries of what you may decide on your own.
> 3. Read `phases.doc.md` and implement the product **one phase at a time, in
>    order**. Do not start Phase 2 work until Phase 1 is functionally complete.
> 4. Read `design.md` before building any UI and apply its colors, type scale,
>    and component rules consistently — the brief calls for a **professional,
>    trustworthy, marketplace-grade UI**, not a rough prototype.
> 5. After every meaningful step (feature completed, decision made, bug fixed),
>    update `memory.md` so the project has continuity across sessions.
> 6. Ask for clarification only when a requirement is genuinely ambiguous or
>    missing — otherwise make a reasonable choice, note it in `memory.md`, and
>    keep moving.

## 3. Problem Statement

- Buying furniture/appliances is a high upfront cost for people who relocate often.
- Transporting owned items during relocation is difficult.
- Flexible, trustworthy rental plans are hard to find locally.
- Maintenance and support after renting is often poor or absent.

## 4. Objectives

**Primary**
- Provide affordable, flexible monthly rental plans.
- Simplify discovery and access to furniture & appliances for renters.
- Improve the convenience of urban living for relocating users.

**Secondary**
- Reduce unnecessary purchases and promote sustainable consumption.
- Support easy relocation (pickup/delivery scheduling).
- Build toward a scalable, multi-city rental ecosystem.

## 5. Scope

**In scope:** responsive web platform, product catalog (furniture + appliances),
monthly rental plans, delivery/pickup scheduling, cart & checkout, rental
management, maintenance requests.

**Out of scope (Phase 1):** native mobile apps, cross-border rentals, AI-based
dynamic pricing, second-hand resale marketplace.

## 6. User Roles & Core Features

| Role | Key capabilities |
|---|---|
| **User (Renter)** | register/login, browse by category (furniture/appliances), view rental price + deposit + tenure options, add to cart & checkout, choose delivery date/location, manage active rentals, request maintenance, view rental history |
| **Admin / Vendor** | add & manage product inventory, set rental pricing & tenure, manage delivery/pickup schedules, track availability, handle maintenance requests, monitor returns & damages |
| **Platform Admin** | manage users & inventory, monitor orders/rentals, handle disputes & damage claims, generate reports & analytics, manage service areas |

## 7. Non-Functional Requirements

- Page loads under 3 seconds.
- Secure login and payment-ready architecture (even if payments are stubbed in
  Phase 1).
- Accurate, race-condition-safe inventory tracking.
- Simple, mobile-first UI that reads as professional and trustworthy —
  renters are trusting the platform with a recurring payment and physical
  delivery into their home.
- Architecture must support multi-city expansion.

## 8. Tech Stack

- **Frontend:** React.js / Next.js, HTML5/CSS3/JS, Tailwind CSS (or Bootstrap)
- **Backend:** Node.js + Express.js, REST APIs
- **Database:** MongoDB or PostgreSQL
- **Deployment:** Vercel / Netlify (frontend), AWS/Render (backend)

## 9. Core Data Entities

Users, Products (Furniture/Appliances), Categories, Rental Plans, Orders/Rentals,
Deliveries, Maintenance Requests, Vendors, Service Areas.

## 10. Deliverables

- Functional web application (all phases from `phases.doc.md`)
- Admin/vendor dashboard
- PRD & technical documentation (this file set)
- Deployment-ready build

## 11. Success Metrics (KPIs)

Number of active rentals, monthly recurring revenue (MRR), product utilization
rate, customer retention rate, maintenance request resolution time.

## 12. How to Use This Prompt

Paste this entire file as the system/context prompt for your coding assistant at
the start of every session, alongside the current contents of `memory.md` so it
knows exactly where the project left off.
