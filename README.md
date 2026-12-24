# BFD — Bhinmal Food Delivery

Connected 4-portal food delivery platform built with **React + TypeScript + Vite + Tailwind CSS + Firebase (Firestore & Auth)**.

## 4 Separate HTML Entry Files (All Connected to One Firebase Backend)

| Portal | HTML File | URL Route | Target Users |
|---|---|---|---|
| **Customer App** | `index.html` | `/` or `/index.html` | Bhinmal customers (Location ON &rarr; Phone OTP &rarr; Name) |
| **Vendor Partner App** | `vendor.html` | `/vendor.html` or `/?app=vendor` | Hotels & Cafes (Admin-issued username & password) |
| **Delivery Partner App** | `delivery.html` | `/delivery.html` or `/?app=delivery` | Delivery riders (Admin-issued username & password) |
| **Web Admin Panel** | `admin.html` | `/admin.html` or `/?app=admin` | Admin (`ganeshbhardwaj198@gmail.com`) |

## Project Structure

- `index.html`, `vendor.html`, `delivery.html`, `admin.html` — Separate HTML pages for each app
- `src/apps/customer/CustomerApp.tsx` — Customer ordering, UPI QR (`7340292864@ybl`) & COD checkout, live tracking
- `src/apps/vendor/VendorApp.tsx` — Hotel kitchen toggle, menu ON/OFF, live order status, 7-day payouts
- `src/apps/delivery/DeliveryApp.tsx` — Online/Offline duty, claim pickups, COD collection, 7-day payouts
- `src/apps/admin/AdminApp.tsx` — Zero-commission monthly fee manager, hotel/rider CRUD, 7-day settlements
- `src/shared/firebase.ts` — Shared Firebase Auth & Firestore connection (`firebase-applet-config.json`)
- `firestore.rules` — Production Firestore security rules

## Local Development & Updates (GitHub Workflow)

```bash
npm install
npm run dev      # Starts on http://localhost:3000
npm run build    # Builds all 4 HTML apps into dist/
```

Any update pushed to GitHub and deployed to your hosting (Firebase Hosting / Cloud Run / Vercel / Netlify) automatically updates all 4 portals and Android TWA/WebView wrappers in real time.
