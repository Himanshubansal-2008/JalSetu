# JalSetu (जलसेतू)

**A mobile Operation & Maintenance (O&M) tool for Gram Panchayats running rural drinking water schemes under the Jal Jeevan Mission.**

Built with React Native (Expo), Node.js/Express, Prisma and PostgreSQL.

---

## 1. Problem Statement

> Development of a handheld device / mobile based O&M tool for asset and consumables inventories and finance management in the context of a drinking water supply scheme. *(Ministry of Jal Shakti, Department of Drinking Water and Sanitation, 2024)*

Village water schemes commonly suffer from untracked equipment breakdowns, chemical stock-outs (for example chlorine), poorly recorded cash collections and little accountability for field work. JalSetu gives a Gram Panchayat (GP) one app to record assets on a map, track consumable stock, keep a cash book, and bill households.

---

## 2. Features

### Assets and GIS
- Register pumps, valves, tanks, pipelines, sources, treatment plants and standposts with GPS location, photo, install date and type-specific attributes
- Pick a location on the map or use current GPS
- Map view with markers coloured by status (working, faulty, under repair)
- Per-asset history timeline: inspections, repairs, status changes, notes and photos, each showing who did it

### Consumables inventory
- Items with unit, quantity and reorder level
- Stock IN (admin) and stock OUT (admin and worker), optionally linked to an asset
- Negative stock is blocked
- Low-stock badges and alerts
- **Rolling 90-day moving-average forecast** with an estimated depletion date, per item

### Finance and cash book
- Record receipts (grants, water tax, donations) and expenses (repairs, purchases, electricity), optionally linked to an asset
- Auto-generated cash book with opening balance, running balance and closing balance
- Ledger entries are never hard-deleted: they are **voided with a reason**, and the cash book excludes them from balances
- Every opening-balance change is recorded in an audit table
- Monthly summary by category

### Consumers and billing
- Consumer register with house number and monthly charge
- Batch-generate monthly bills (duplicates for the same consumer and month are prevented)
- Mark a bill paid, which creates the cash-book receipt in the same database transaction
- Revert, cancel, waive or reopen bills with documented reasons
- Bill preview and printable PDF, shareable through the phone's share sheet

### Users, roles and onboarding
- A new GP registers and stays **pending until a super admin approves it**
- The GP admin creates and manages workers (activate, deactivate, reset password)
- Deactivating a user or un-approving a GP takes effect immediately, because the server checks the database on every request

### Mobile experience
- Role-based navigation (different tabs for super admin, admin and worker)
- Loading, error and empty states on data screens, and `FlatList` for long lists
- Visible action status (saving, saved, failed with Retry) on key actions
- Permission requests for camera, gallery, location and notifications, with a clear message and an "Open Settings" route when denied
- Photo preview before saving, with upload to Cloudinary only when the form is saved
- Draft recovery for the unsaved asset form (AsyncStorage)
- Offline banner and automatic refresh when the connection returns
- Local notifications for faults and low stock, with tap-to-open on the right screen (including when the app was closed), and no duplicate alert for the screen you are already viewing

---

## 3. Problem Statement Coverage

| # | Requirement | Status |
|---|---|---|
| a | Record assets on GIS with attributes | Done |
| b | Asset details: location, install date, history | Done |
| c | Consumables inventory, forecast, replenishment planning | Done (moving-average forecast and low-stock alerts) |
| d | Record receipts credited to the GP | Done |
| e | Record expenditure (repairs, replacements, purchases) | Done |
| f | Consumer list, bills, cash book | Done |
| g | User friendly, easy for GP-level operation | Role-based screens, simple forms |

---

## 4. Roles

| Role | Typical user | Can do |
|---|---|---|
| **SUPER_ADMIN** | District or state officer | Approve or reject GP registrations, view all GPs |
| **ADMIN** | Sarpanch, secretary, clerk | Everything within their GP: assets, stock in, finance, consumers, bills, workers |
| **WORKER** | Pump operator, lineman | Add and update assets, log notes and photos, stock OUT. No finance, consumers or bills |

Every data query is scoped by the `gpId` in the user's token, so one GP cannot see another GP's data.

---

## 5. Tech Stack

| Layer | Technology |
|---|---|
| Mobile app | React Native with Expo (SDK 58), React Navigation 7 |
| State and storage | Zustand, AsyncStorage (drafts), SecureStore (session token) |
| Maps and location | `react-native-maps`, `expo-location` |
| Media | `expo-image-picker`, Cloudinary (unsigned upload preset) |
| PDF and sharing | `expo-print`, `expo-sharing` |
| Notifications | `expo-notifications` |
| Network status | `@react-native-community/netinfo` |
| Backend | Node.js, Express 5, helmet, rate limiting, CORS allowlist |
| Database | PostgreSQL (Neon) with Prisma ORM and migrations |
| Auth | JWT with `bcryptjs`, token versioning for revocation |

---

## 6. Key Design Decisions

- **Money is stored as integer paise**, never floating point.
- **Atomic posting:** paying a bill and creating its ledger receipt happen in one `prisma.$transaction`.
- **Non-destructive ledger:** voiding keeps who, when and why.
- **Idempotency protection** on create-style endpoints, so a retry after a flaky connection does not create duplicates.
- **Multi-tenant by design:** `gpId` on every table and every query.
- **Demo safety:** one-tap demo login only works when `DEMO_MODE=true`.
- **Alerts use polling, not push.** The app polls `/api/alerts` and raises local notifications. Real push (FCM) would need a server-side sender and device tokens, which is listed under future scope.

---

## 7. Project Structure

```
JalSetu/
├── mobile/                      # Expo / React Native app
│   ├── assets/
│   └── src/
│       ├── api/                 # Axios client, 401 handling
│       ├── components/          # Reusable UI (ActionStatus, PayBillModal, ...)
│       ├── hooks/               # useActionStatus, useNetworkStatus
│       ├── navigation/          # Root, role-based tabs, per-module stacks
│       ├── screens/
│       ├── services/            # Notifications and alert polling
│       ├── store/               # Zustand auth store
│       ├── utils/               # Money helpers, storage, PDF, photo helper
│       ├── strings.js
│       └── theme.js
├── server/
│   ├── prisma/                  # schema.prisma, migrations/, seed.js
│   ├── scripts/                 # promote-super-admin.js
│   └── src/
│       ├── controllers/
│       ├── middleware/          # auth, roles, rate limit, idempotency
│       ├── routes/
│       ├── utils/
│       └── index.js
├── jalsetu-er-diagram.svg
└── README.md
```

---

## 8. Getting Started

### Prerequisites
- Node.js 20 or newer
- A PostgreSQL database (Neon free tier works)
- Expo Go on a phone, or an Android emulator

### Backend

```bash
cd server
npm install
cp .env.example .env          # then fill in the values below
npx prisma migrate deploy     # applies all migrations
node prisma/seed.js           # optional: demo data for Gram Panchayat Shirur
npm run dev                   # starts on PORT (default 4000)
```

**Environment variables (`server/.env`)**

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `JWT_SECRET` | At least 32 random characters |
| `PORT` | Server port |
| `ALLOWED_ORIGINS` | Optional comma-separated CORS allowlist |
| `DEMO_MODE` | `true` enables one-tap demo login. Keep `false` in production |
| `MAIN_ADMIN_PHONE`, `MAIN_ADMIN_PASSWORD` | Super admin credentials used by the bootstrap |
| `RUN_SUPER_ADMIN_BOOTSTRAP` | `true` creates the super admin on server start |
| `SUPERADMIN_SECRET` | Optional key for headless approval calls (header `x-superadmin-secret`) |

**Create the super admin** (needed once, otherwise nobody can approve GP registrations):

```bash
npm run bootstrap:super-admin
```

### Mobile

```bash
cd mobile
npm install
cp .env.example .env
npx expo start
```

**Environment variables (`mobile/.env`)**

| Variable | Purpose |
|---|---|
| `EXPO_PUBLIC_API_URL` | Backend URL, e.g. `https://your-api.onrender.com/api`. On a real phone use your computer's LAN IP or the deployed URL, not `localhost` |
| `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY` | Maps key for the Android build. Restrict it to your package name and signing certificate |
| `EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME` | Cloudinary cloud name |
| `EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET` | Unsigned upload preset |

Note that `EXPO_PUBLIC_` values are bundled into the app and are not secret.

---

## 9. Demo Walkthrough

With `DEMO_MODE=true`, the login screen shows one-tap demo buttons.

1. **Worker:** log in, add a valve on the map, mark it faulty with a photo, record a chlorine stock OUT so it drops below the reorder level.
2. **Admin:** see the worker's entries in the asset history, log the repair expense, open the item's forecast, generate bills, pay one.
3. **Cash book:** the receipt and the expense appear, with opening and closing balances. Void an entry to show the audit reason.
4. **Onboarding:** register a new GP, confirm login is blocked while pending, approve it as super admin, then log in to an empty workspace.

---

## 10. API Overview

All protected routes need `Authorization: Bearer <token>`.

| Area | Base path | Access |
|---|---|---|
| Auth (signup, login, demo login, me, change password) | `/api/auth` | Public or authenticated |
| Assets and asset events | `/api/assets` | Admin and worker (delete is admin only) |
| Inventory, stock in/out, forecast | `/api/inventory` | Admin and worker (create, edit, delete and stock IN are admin only) |
| Finance (receipts, expenses, cash book, summary, void) | `/api/finance` | Admin |
| Opening balance | `/api/gp/opening-balance` | Admin |
| Consumers | `/api/consumers` | Admin |
| Bills (generate, pay, unpay, cancel, waive, reopen) | `/api/bills` | Admin |
| Workers | `/api/workers` | Admin |
| Dashboard | `/api/dashboard` | Authenticated |
| Alerts | `/api/alerts` | Authenticated |
| GP approvals and overview | `/api/gps` | Super admin |
| Demo administration | `/api/admin` | Super admin |

Health check: `GET /health`.

---

## 11. Database Schema

See [`jalsetu-er-diagram.svg`](jalsetu-er-diagram.svg) for the entity-relationship diagram.

![JalSetu schema](jalsetu-er-diagram.svg)

---

## 12. Deployment

### Backend (Render or similar)
- Root directory: `server`
- Build command: `npm install && npx prisma migrate deploy`
- Start command: `npm start`
- Set the environment variables from section 8
- Create the super admin once, either by setting `RUN_SUPER_ADMIN_BOOTSTRAP=true` for a single deploy and then back to `false`, or by running `npm run bootstrap:super-admin` locally against the production `DATABASE_URL`
- The free tier sleeps when idle, so open `/health` a few minutes before a demo

### Android APK (EAS)

```bash
npm install -g eas-cli
eas login
cd mobile
eas build -p android --profile preview
```

Provide `EXPO_PUBLIC_API_URL` and the other public variables to the build, for example as EAS project secrets or environment settings.

---
