# JalSetu (जलसेतू)

> **Handheld Operation & Maintenance (O&M) Platform for Gram Panchayats managing Drinking Water Supply Schemes.**

JalSetu empowers rural local bodies (Gram Panchayats) under the Jal Jeevan Mission (JJM) framework to oversee water assets on interactive maps, track consumable stocks with automated replenishment alerts, conduct audit-compliant double-entry financial accounting, manage consumer dues, and register field workers with granular role permissions.

---

## 1. Problem Statement

> **Development of a handheld/mobile based Operation & Maintenance tool for asset & consumables inventories and finance management in the context of a drinking water supply scheme.**

Rural drinking water schemes often face challenges with untracked infrastructure breakdowns, stockouts of essential chemicals (such as chlorine), non-traceable cash collections, and lack of field accountability. JalSetu bridges this gap by providing an offline-capable, role-aware mobile application backed by a hardened Express/Prisma PostgreSQL cloud service.

---

## 2. Our Solution

JalSetu gives a Gram Panchayat one unified app to:

1. **Map & Manage Water Assets**: Record pumps, valves, storage tanks, pipelines, borewells, and treatment plants on an interactive GIS map with GPS tagging, specifications, and full maintenance history.
2. **Monitor Consumables & Stock**: Track chlorine, chemical reagents, spare valves, and pipe fittings with low-stock alerts and automatic 3-month consumption forecasting.
3. **Audit-Compliant Accounting**: Record receipts and expenditures in an auto-generated, double-entry Cash Book with signed balances and non-destructive voiding.
4. **Consumer Billing & Payments**: Maintain a household consumer directory, batch-generate monthly water bills, generate printable PDF receipts, and track collection dues.

---

## 3. Key Architectural Decisions

- **Integer Paise Financial Engine**: All monetary values (`amountPaise`, `openingBalancePaise`, `monthlyChargePaise`) are stored and computed purely as 64-bit integers in paise. Floating-point arithmetic is strictly avoided across both client and server to prevent rounding drift.
- **Auditable & Non-Destructive Ledger**: Ledger entries are never hard-deleted; instead, they are flagged with `voided: true`, `voidedAt`, `voidedById`, and a validated `voidReason`. The Cash Book dynamically excludes voided entries from running balances while displaying strikethroughs and audit notes.
- **Persistent Opening Balance Audit**: Every adjustment to `openingBalancePaise` is recorded in an `OpeningBalanceAudit` table inside an atomic `prisma.$transaction`, preserving a permanent historical trace of who changed the balance and why.
- **Redundant Alert Suppression & Remote Polling**: The mobile app tracks `activeScreen` using `useFocusEffect` to suppress in-app alert popups when the operator is already viewing the target screen. A background polling worker (`/api/alerts`) ensures that when a field worker reports a faulty asset on site, the GP Admin's device receives a notification banner and alert sound.
- **Offline Draft Persistence**: Form inputs on critical multi-step screens (such as asset creation and inventory adjustments) are automatically serialized to `AsyncStorage` via JSON serialization, allowing operators to recover unsaved input if the app is interrupted.
- **Strict Multi-Tenant Scoping**: All database operations are strictly scoped by `gpId` extracted from the authenticated user's JWT. A user from one Gram Panchayat can never query, modify, or leak data from another Gram Panchayat.

---

## 4. Roles & Access Control

| Role | Target Users | Capabilities & Permissions |
|---|---|---|
| **SUPER_ADMIN** | District / State JJM Officers | Platform-wide oversight: approve/reject incoming Gram Panchayat registrations, inspect operational health and financial audits across all GPs. |
| **ADMIN** | Sarpanch / GP Secretary / Clerk | Full GP administration: asset management, stock-in replenishment, financial ledger entries, cash book adjustments, bill generation & payment recording, worker creation & password resets. |
| **WORKER** | Pump Operators / Linemen | Field operations: inspect assets, log maintenance notes and breakdown photos, record stock usage (Stock OUT). Zero financial or rupee leakage. |

---

## 5. Mobile & Backend Tech Stack

| Component | Technology | Purpose |
|---|---|---|
| **Mobile App** | React Native (Expo SDK 58) | Cross-platform mobile client for iOS and Android |
| **Navigation** | React Navigation v7 | Type-safe Native Stack and Bottom Tabs navigation |
| **State & Storage** | Zustand & AsyncStorage | Global authentication state and JSON-serialized offline persistence |
| **Maps & Location** | `react-native-maps`, `expo-location` | Asset GIS mapping and on-site GPS coordinate acquisition |
| **Media & Photos** | `expo-image-picker` | Asset verification photos compressed and stored as base64 |
| **PDF Generation** | `expo-print`, `expo-sharing` | Printable water tax bill receipts shared via WhatsApp/Bluetooth |
| **Notifications** | `expo-notifications` | Local push alerts, deep-linking, and Android notification channels |
| **Backend API** | Node.js & Express 5 | Scalable REST API with helmet, rate-limiting, and proxy trust |
| **Database & ORM** | PostgreSQL (Neon) & Prisma ORM | Relational schema with transactional data integrity |
| **Authentication** | JWT (`jsonwebtoken`) & `bcryptjs` | Secure Bearer token authentication with token revocation |

---

## 6. Project Structure

```
JalSetu/
├── mobile/                        # Expo / React Native Mobile Application
│   ├── assets/                    # Icons, splash screens, notification icons
│   ├── src/
│   │   ├── api/                   # Axios client with 401 interception & baseURL config
│   │   ├── components/            # Reusable UI cards, modal dialogs, status badges
│   │   ├── navigation/            # Role-aware Stack and BottomTab navigators
│   │   ├── screens/               # Mobile screens (Dashboard, Assets, Inventory, Finance, Bills)
│   │   ├── services/              # Notification lifecycle & background alert polling
│   │   ├── store/                 # Zustand authentication & profile store
│   │   ├── utils/                 # Currency integer math, storage drafts, PDF templates
│   │   ├── strings.js             # Localized string dictionary
│   │   └── theme.js               # Design tokens (colors, typography, spacing, radius)
│   ├── tests/                     # Unit and smoke test suites
│   └── app.json                   # Expo configuration with notification plugins & permissions
│
└── server/                        # Express / Prisma Backend API
    ├── prisma/
    │   ├── schema.prisma          # PostgreSQL relational schema
    │   └── seed.js                # Database seeder with Shirur GP demo dataset
    ├── src/
    │   ├── config/                # Prisma client & database config
    │   ├── controllers/           # Business logic & transactional endpoints
    │   ├── middleware/            # Auth JWT guard, role checks, rate limiters
    │   ├── routes/                # Express REST route definitions
    │   ├── utils/                 # Password hashing, validation schemas, demo seeds
    │   └── index.js               # Express application entrypoint
    ├── tests/                     # Backend unit and validation smoke tests
    └── eslint.config.js           # Flat ESLint configuration
```

---

## 7. Getting Started

### Prerequisites
- Node.js 20+ installed
- PostgreSQL database (Neon or local instance)
- Expo Go app on an Android/iOS device, or Android Studio / Xcode emulator

### 1. Backend Setup
```bash
cd server
npm install

# Configure environment
cp .env.example .env
# Edit .env with your DATABASE_URL and JWT_SECRET

# Run database migration and seed demo data
npx prisma db push
node prisma/seed.js

# Start backend server
npm run dev
```

### 2. Mobile App Setup
```bash
cd mobile
npm install

# Configure API URL
cp .env.example .env
# Set EXPO_PUBLIC_API_URL to your backend (e.g. http://YOUR_LOCAL_IP:4000/api)

# Start Expo development server
npx expo start
```

---

## 8. Testing & Code Quality

Both projects include automated unit/smoke test suites and linting configurations:

### Run Backend Tests & Lint
```bash
cd server
npm test        # Executes Node native test runner (tests/smoke.test.js)
npm run lint    # Runs ESLint across all controllers, routes, and utilities
```

### Run Mobile Tests & Verification
```bash
cd mobile
npm test        # Executes mobile utility tests (currency, paise, formatting)
npm run lint    # Verifies syntax and configuration integrity
npx expo export --no-bytecode   # Validates Metro production bundle builds
```

---

## 9. API Reference

All protected endpoints require an `Authorization: Bearer <JWT>` header.

### Authentication & Self-Management
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/auth/signup` | Public | Register a new Gram Panchayat and initial admin |
| `POST` | `/api/auth/login` | Public | Authenticate via 10-digit mobile number and password |
| `POST` | `/api/auth/demo-login` | Public | 1-tap demo authentication (available when `DEMO_MODE=true`) |
| `GET` | `/api/auth/demo-status` | Public | Returns whether demo login buttons are enabled |
| `GET` | `/api/auth/me` | Authenticated | Fetch active user profile and Gram Panchayat metadata |
| `POST` | `/api/auth/change-password` | Authenticated | Change user's own login password |

### Assets & GIS Operations
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/assets` | All GP Users | List assets with status filter and pagination |
| `POST` | `/api/assets` | Admin | Register a new water scheme asset with GPS & photo |
| `GET` | `/api/assets/:id` | All GP Users | Fetch single asset details and event maintenance history |
| `PUT` | `/api/assets/:id` | Admin | Update asset specifications, location, or status |
| `DELETE`| `/api/assets/:id` | Admin | Delete an asset record |
| `POST` | `/api/assets/:id/events` | All GP Users | Log field maintenance event, inspection note, or breakdown photo |

### Consumables & Stock Inventory
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/inventory` | All GP Users | List consumables with current stock and reorder levels |
| `POST` | `/api/inventory` | Admin | Create a new consumable inventory item |
| `GET` | `/api/inventory/:id` | All GP Users | Get item details and transaction history |
| `POST` | `/api/inventory/transactions` | Mixed | Record Stock IN (Admin only) or Stock OUT (All users) |
| `GET` | `/api/inventory/forecast` | Admin | Consumption velocity and 3-month replenishment demand |

### Finance, Ledger & Cash Book
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/finance/summary` | Admin | Monthly income, expense, and net flow summary |
| `GET` | `/api/finance/cashbook` | Admin | Chronological Cash Book with running balances |
| `GET` | `/api/finance/entries` | Admin | Paginated list of ledger entries |
| `POST` | `/api/finance/receipts` | Admin | Record incoming revenue (Grant, Water tax, etc.) |
| `POST` | `/api/finance/expenses` | Admin | Record expenditure linked to asset repair or operation |
| `DELETE`| `/api/finance/entries/:id` | Admin | Non-destructively void a ledger entry with audit reason |
| `PATCH`| `/api/gp/opening-balance` | Admin | Update opening balance with persistent `OpeningBalanceAudit` |

### Consumers & Monthly Billing
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/consumers` | Admin | Paginated list of registered water scheme consumers |
| `POST` | `/api/consumers` | Admin | Add a household consumer with monthly tariff |
| `GET` | `/api/consumers/:id` | Admin | View consumer profile, connection details, and bill history |
| `GET` | `/api/bills` | Admin | Filter bills by month, status (`PENDING`, `PAID`, `CANCELLED`, `WAIVED`) |
| `GET` | `/api/bills/summary` | Admin | Collection percentage, total billed, collected, and pending dues |
| `POST` | `/api/bills/generate` | Admin | Batch-generate monthly water bills for all active consumers |
| `POST` | `/api/bills/:id/pay` | Admin | Mark bill paid with atomic receipt creation in ledger |
| `POST` | `/api/bills/:id/unpay` | Admin | Revert payment to pending and void the associated receipt |
| `POST` | `/api/bills/:id/reopen` | Admin | Reopen cancelled/waived bills for active consumers |
| `POST` | `/api/bills/:id/cancel` | Admin | Cancel a pending bill with documented reason |
| `POST` | `/api/bills/:id/waive` | Admin | Waive a pending bill under administrative discretion |

### Field Workers & Alerts
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/workers` | Admin | List registered field staff under the Gram Panchayat |
| `POST` | `/api/workers` | Admin | Register a field worker and issue temporary credentials |
| `PATCH`| `/api/workers/:id/status` | Admin | Activate or deactivate worker access |
| `POST` | `/api/workers/:id/reset-password` | Admin | Reset worker password and invalidate existing sessions |
| `GET` | `/api/alerts` | Admin | Live operational feed of unresolved faults and low-stock items |

### Platform Administration (Super Admin)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/gps/overview` | Super Admin | State-wide overview of all registered Gram Panchayats |
| `GET` | `/api/gps/pending` | Super Admin | List Gram Panchayats awaiting registration approval |
| `POST` | `/api/gps/:id/approve` | Super Admin | Authorize a Gram Panchayat for active platform use |
| `POST` | `/api/gps/:id/reject` | Super Admin | Reject and decline a Gram Panchayat registration |

---

## 10. Standalone Android APK Build (EAS)

To produce a production standalone Android APK using EAS Build:

```bash
# 1. Install EAS CLI and authenticate
npm install -g eas-cli
eas login

# 2. Configure project secrets
eas secret:create --scope project --name EXPO_PUBLIC_API_URL --value "https://your-api.onrender.com/api"
eas secret:create --scope project --name EXPO_PUBLIC_GOOGLE_MAPS_API_KEY --value "YOUR_GOOGLE_MAPS_API_KEY"

# 3. Build Preview APK
cd mobile
eas build -p android --profile preview
```

---

## 11. Security & Credentials Rotation Checklist

1. **Environment Secrets**: Never commit `.env` files to git. Use sanitized `.env.example` templates for configuration.
2. **Database Credentials**: Periodically rotate database connection strings and passwords on hosting platforms (e.g. Neon, Supabase, Render).
3. **Session Secret**: Ensure `JWT_SECRET` is at least 32 characters long with high entropy.
4. **Submission Packaging**: Verify that all archives (`.zip`, `.tar.gz`) exclude `.env`, `.DS_Store`, `node_modules/`, and build artifacts (`dist/`, `.expo/`).
