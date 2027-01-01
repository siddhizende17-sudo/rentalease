# design.md — RentEase

UI/UX guidelines and visual design system for the application. The bar here is
**professional and trustworthy** — renters are committing to a recurring
monthly payment and letting a delivery crew into their home, so the UI needs
to read as a serious marketplace, not a student side-project.

## 1. UI/UX Principles
- Clean, image-forward product browsing — the product photo and price are
  the two things a renter scans for first; don't bury them in chrome.
- Consistent patterns across catalog, product detail, cart, and dashboards —
  a price badge should look identical everywhere it appears.
- Mobile-first: most relocating renters will compare products on their phone.
- Build trust deliberately: visible deposit amount, tenure options, and
  delivery timeline up front — no hidden costs revealed only at checkout.
- Reuse components (ProductCard, PriceTag, StatusBadge, Button) rather than
  rebuilding similar UI per page.
- Avoid generic SaaS-template tells: no identical rounded cards with the same
  soft drop-shadow on every element, no tracked-out ALL-CAPS labels on every
  heading, no decorative gradients with nothing behind them.

## 2. Color & Theme

The palette is grounded in the subject — home furnishing and appliances — not
a generic SaaS or AI-default look (avoid cream-background + terracotta-accent,
avoid the identical-card-with-soft-shadow kit).

| Role | Color | Hex | Use |
|---|---|---|---|
| Background | Warm paper | `#FAF8F4` | Page background |
| Surface | White | `#FFFFFF` | Cards, panels |
| Ink | Deep charcoal-green | `#1E2B27` | Primary text, headings |
| Primary | Deep teal-green | `#2F5D52` | Primary buttons, links, nav, active states — evokes upholstery/interiors, signals trust |
| Primary dark | `#214A41` | Hover/pressed state |
| Accent | Warm amber | `#D98E2B` | Price figures, highlights, "available now" badges |
| Muted text | Warm grey | `#6B6F6C` | Secondary text, captions |
| Line | `#E4E0D6` | Borders, dividers |
| Success | `#3F8F5F` | Confirmed, delivered |
| Warning | `#D9A02B` | Pending, awaiting confirmation |
| Error | `#C4483C` | Failed, overdue, damage flagged |

Dark mode: invert to a near-black warm base (`#15201D`) with the same primary
teal lightened (`#5E9C8E`) for contrast — do not simply invert every color
1:1; re-check contrast on the amber accent in dark mode specifically, as it
can vibrate against a dark background if left unchanged.

## 3. Fonts & Typography

| Role | Typeface | Notes |
|---|---|---|
| Display / headings | **Fraunces** (serif, variable) | Used for page titles, hero copy, and large price figures — gives the brand warmth without tipping into "generic SaaS sans everywhere" |
| Body / UI | **Inter** | All body copy, labels, form fields, buttons — optimized for legibility at small sizes |

- **Type scale:** H1 2.25rem / H2 1.75rem / H3 1.375rem / Body 1rem / Caption
  0.875rem, with a consistent 1.5 line-height on body text.
- **Weights:** Fraunces at Medium/SemiBold for headings; Inter at Regular
  (body), Medium (labels/buttons), SemiBold (emphasis only — don't bold whole
  sentences).
- Price figures get their own treatment: Fraunces SemiBold, amber accent
  color, e.g. **₹2,499/mo** — this is the single most important number on a
  product card and should be unmistakable at a glance.
- Avoid accenting only one word in a headline and avoid all-caps labels as a
  default — use sentence case with the amber accent color doing the emphasis
  work instead of type tricks.

## 4. Core Components

- **ProductCard:** image (4:3), product name, category tag, price/mo in
  accent color, deposit amount in muted text, availability badge. Rounded
  corners (6px) — not the heavy 16–20px "app tile" look — with a single hairline
  border rather than a drop shadow.
- **PriceTag:** consistent across catalog, detail, cart, and checkout — same
  font, same color, same "/mo" suffix placement.
- **StatusBadge:** pill-shaped, color-coded by state (Available / Rented /
  Under Maintenance / Pending Pickup), always paired with text, never color
  alone (accessibility).
- **Buttons:** primary (solid teal, white text), secondary (teal outline),
  destructive (solid error red) — reserved for cancel/remove actions only.
- **Forms:** label above field, inline validation message below in error red,
  generous touch targets (44px minimum height) for mobile.

## 5. Memory (UI Preferences)

Persist per-user UI preferences against the user profile in the database (not
just local storage), so they follow the user across devices:
- Theme mode (light/dark)
- Preferred city/service area (pre-filters the catalog)
- Saved delivery address(es)
- Default view (grid vs. list) for the catalog
- Notification preferences (delivery reminders, return reminders)
