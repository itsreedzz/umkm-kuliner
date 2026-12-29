<div align="center">

<img src="./public/icon.png" alt="Warung Makan Redz Logo" width="110" />

# Warung Makan Redz — UMKM Kuliner PWA
**Mobile-first food ordering web app & real-time admin dashboard for culinary UMKM.**

<p>
  <a href="https://warmak-redz.vercel.app/warung-makan-redz">
    <img src="https://img.shields.io/badge/Live_Demo-warmak--redz.vercel.app-FF3B3B?style=for-the-badge&logo=vercel&logoColor=white" alt="Live Demo"/>
  </a>
</p>

<p>
  <img src="https://img.shields.io/badge/Next.js-111111?style=for-the-badge&logo=nextdotjs&logoColor=FF3B3B" alt="Next.js"/>
  <img src="https://img.shields.io/badge/TypeScript-111111?style=for-the-badge&logo=typescript&logoColor=FF3B3B" alt="TypeScript"/>
  <img src="https://img.shields.io/badge/Tailwind_CSS-111111?style=for-the-badge&logo=tailwindcss&logoColor=FF3B3B" alt="Tailwind CSS"/>
  <img src="https://img.shields.io/badge/Supabase-111111?style=for-the-badge&logo=supabase&logoColor=FF3B3B" alt="Supabase"/>
  <img src="https://img.shields.io/badge/PostgreSQL-111111?style=for-the-badge&logo=postgresql&logoColor=FF3B3B" alt="PostgreSQL"/>
  <img src="https://img.shields.io/badge/PWA-111111?style=for-the-badge&logo=pwa&logoColor=FF3B3B" alt="PWA"/>
</p>

</div>

---

## ✨ Features

### Customer Side (`/[slug]`)
- **Mobile-First PWA Storefront** with sticky store header, `Open!!` / `Close!!` status badge, logo, safe-area support (`viewportFit: "cover"`), and bottom navigation (`Daftar Menu`, `Pesanan`, `Profile`).
- **Menu Discovery** with live search, category filter tabs, and scrollable *Menu Terlaris* carousel.
- **Variants & Persistent Cart** via bottom sheet drawer powered by **Zustand + LocalStorage**.
- **Google Auth Gate at Checkout** — requires login before placing an order while keeping the cart intact, plus auto-filling the customer name.
- **GPS Delivery Auto-Fill** — detects current coordinates and resolves street addresses using OpenStreetMap Nominatim (with coordinate fallback).
- **QRIS Custom & WhatsApp Checkout** — supports cash/WA confirmation and direct QRIS image download (`Unduh QRIS`).
- **Real-Time Order Tracking & Reviews** — live status steps, courier GPS map (OpenStreetMap), and 1–5 star ratings with feedback after order completion.

### Admin Dashboard (`/admin`)
- **Real-Time Orders Board (`/admin/orders`)** with Supabase Realtime updates, audio notification beep, store open/close toggle, and courier GPS sharing.
- **Menu Management (`/admin/menu`)** for managing products, categories, pricing, availability, and images stored on Supabase Storage.
- **Reports & Settings (`/admin/reports`)** showing accurate daily revenue and top-selling items (strictly counting **`paid`** + **`completed`** orders), customer reviews, and QRIS Custom settings.
- **Automated Excel Recap & Reset (`/admin/history`)** — atomically archives orders, menu summary, and reviews via PostgreSQL RPC into `daily_recaps`, downloads a 4-sheet `.xlsx` report automatically, and resets active order tables while keeping store, menu, and QRIS intact.

### PWA & Observability
- **Installable PWA Experience** — enhanced `app/manifest.ts` with app `id`, `scope`, Indonesian locale (`lang: "id"`), app shortcuts (*Lihat Menu* & *Pesanan Saya*), Android `maskable` icon (`public/icon-maskable-512.png`), and iOS `app/apple-icon.png`.
- **Real-Time-Safe Service Worker & Offline Fallback** — `public/sw.js` (registered in production via `components/SwRegister.tsx`) uses **Network-First** navigation with a branded `/offline` fallback (reassuring customers their cart stays saved in `LocalStorage`), **Cache-First** for `/_next/static/` & icons, and bypasses `/api/` plus external origins (Supabase, OpenStreetMap, Nominatim).
- **Health Check & Structured Logging** — `GET /api/health` returns `200 ok` / `503 degraded` (`Cache-Control: no-store`, `X-Request-Id`) without exposing env values, backed by `lib/logger.ts` for single-line JSON logs.
- **Error Boundaries & Vercel Telemetry** — custom `app/error.tsx` and `app/global-error.tsx` with `digest` reference and retry button, plus `@vercel/analytics` and `@vercel/speed-insights`.

---

## 🗺️ Route Structure

| Route | Description |
| :--- | :--- |
| `/[slug]` | Public storefront & menu catalog |
| `/[slug]/checkout` | Login-gated checkout (Dine-In, Takeaway, Delivery + GPS) |
| `/[slug]/order` | Customer order history |
| `/[slug]/order/[invoice]` | Live order status, QRIS download, GPS map & review form |
| `/[slug]/profile` | Customer Google account & shortcuts |
| `/admin/login` | Store owner login |
| `/admin/orders` | Real-time order board & courier GPS tracker |
| `/admin/menu` | Product & category management |
| `/admin/reports` | Revenue analytics, reviews, QRIS config & Excel reset |
| `/admin/history` | Daily recap archives with one-click `.xlsx` re-download |
| `/offline` | Branded offline fallback page served by the Service Worker |
| `/api/health` | Readiness health check endpoint (`200 ok` / `503 degraded`) |

---

## 📂 Key Project Structure

```text
umkm-kuliner/
├── app/
│   ├── [slug]/                  # Customer storefront, checkout, orders & profile
│   ├── admin/                   # Admin dashboard (login, orders, menu, reports, history)
│   ├── api/health/route.ts      # Readiness health check endpoint
│   ├── offline/page.tsx         # Offline fallback page
│   ├── apple-icon.png           # iOS Add to Home Screen icon (180x180)
│   ├── error.tsx                # Route-level error boundary
│   ├── global-error.tsx         # Root global error boundary
│   ├── globals.css              # Tailwind CSS v4 styles
│   ├── icon.png                 # App icon
│   ├── layout.tsx               # Root layout, fonts, PWA metadata, SW & Vercel telemetry
│   ├── manifest.ts              # Web app manifest with maskable icon & shortcuts
│   └── page.tsx                 # Root entry page
├── components/
│   └── SwRegister.tsx           # Production-only Service Worker registration
├── lib/
│   ├── exportRecapExcel.ts      # Automated 4-sheet Excel (.xlsx) generator
│   ├── logger.ts                # Structured JSON logger & X-Request-Id helper
│   ├── orderHistory.ts          # Order history helpers
│   ├── supabase.ts              # Supabase client configuration
│   └── utils.ts                 # Shared utility helpers
├── public/
│   ├── icon.png
│   ├── icon-192.png
│   ├── icon-512.png
│   ├── icon-maskable-512.png    # Android maskable PWA icon
│   └── sw.js                    # Service Worker (Network-First + /offline fallback)
└── next.config.ts               # Next.js config & /sw.js cache-control headers
```

---

## 🛠️ Tech Stack
- **Framework:** Next.js (App Router) & TypeScript
- **Styling & UI:** Tailwind CSS v4, shadcn/ui, Lucide Icons, Plus Jakarta Sans
- **State Management:** Zustand (persisted to LocalStorage)
- **Backend & Database:** Supabase (PostgreSQL, Auth, Storage, Realtime, RLS & RPC)
- **PWA:** Native Next.js Manifest, App Shortcuts, Maskable/Apple Icons & Service Worker
- **Observability:** Structured JSON Logger, `/api/health`, Error Boundaries, Vercel Analytics & Speed Insights
- **Excel Export:** SheetJS (`xlsx`)
- **Maps & Geocoding:** OpenStreetMap & Nominatim
- **Deployment:** Vercel

---

## 🚀 Getting Started

1. **Clone the repository**
   ```bash
   git clone [https://github.com/itsreedzz/umkm-kuliner.git](https://github.com/itsreedzz/umkm-kuliner.git)
   cd umkm-kuliner
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure environment variables**
   Create a `.env.local` file in the root directory:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_key
   ```

4. **Run the development server**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) in your browser.

5. **Verify production build & PWA locally**
   ```bash
   npm run lint && npm run build
   npm run start
   ```
   > Check `http://localhost:3000/api/health` for `{ "status": "ok" }`, and inspect **DevTools → Application** for the manifest, shortcuts, and active `sw.js`.

---

## 📦 Database Overview (Supabase PostgreSQL)
- `stores` — store profile, slug, open status, WhatsApp number, QRIS config
- `categories` — menu categories per store
- `products` & `product_variants` — menu items, images, pricing, required/optional options
- `orders` & `order_items` — order headers, item snapshots, GPS coordinates, ratings & reviews
- `daily_recaps` — archived JSON snapshots generated by the `archive_and_reset_store_orders` RPC

---

## ☁️ Deployment (Vercel)
1. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in **Settings → Environment Variables**.
2. Enable **Analytics** and **Speed Insights** from the respective tabs in the Vercel dashboard.
3. After deploying, verify `/api/health` returns `200 OK` with `"status": "ok"` and header `X-Request-Id`.

---

## 👤 Author
Built by **Redz** ([@itsreedzz](https://github.com/itsreedzz)) — [Live App](https://warmak-redz.vercel.app/warung-makan-redz)
