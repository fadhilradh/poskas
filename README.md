<div align="center">

# poskas

**Offline-first point of sale and bookkeeping for small restaurants.**

An Android cashier app for the counter, a web dashboard for the owner, and one Postgres database behind both.

[![Expo SDK 58](https://img.shields.io/badge/Expo-SDK%2058-000020?logo=expo&logoColor=white)](https://expo.dev)
[![React 19](https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white)](https://react.dev)
[![Vite](https://img.shields.io/badge/Vite-8-646cff?logo=vite&logoColor=white)](https://vite.dev)
[![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%2B%20RLS-3ecf8e?logo=supabase&logoColor=white)](https://supabase.com)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![pnpm](https://img.shields.io/badge/pnpm-workspace-f69220?logo=pnpm&logoColor=white)](https://pnpm.io)

[Features](#features) · [Architecture](#architecture) · [Getting started](#getting-started) · [Scripts](#scripts) · [Security model](#security-model) · [Roadmap](#roadmap)

</div>

---

## Features

### Cashier app (Android, Expo)

- **Shared device, personal PIN.** One phone or tablet at the counter. Cashiers pick their name and enter a PIN; no per-cashier login.
- **Pair by QR.** The owner creates a device in the dashboard and the app joins by scanning a QR code or typing an 8-letter code.
- **Fast sales.** Open the register, enter a total, choose Cash or QRIS, send. Receipts are numbered per device per day (`A-001`, `A-002`, ...).
- **Expenses with receipts.** Staff log money out with a photo of the receipt.
- **Phone and tablet layouts**, portrait or landscape.
- **Over-the-air updates** through EAS Update, so most changes ship without reinstalling.

### Owner dashboard (web, Vite)

- **Summary:** daily income vs. expenses (7 / 14 / 30 days) as a chart or table, with totals and a colored net figure.
- **Income and expenses:** every paid receipt and cash entry, with receipt photos and a detail view.
- **Corrections without editing history:** the owner can remove an entry. Paid receipts are *cancelled* with a reason and an audit record, never edited or deleted.
- **People and devices:** add cashiers and members, set PINs, deactivate users, pair and re-pair cashier devices.
- **Works on a phone**: responsive layout, deployable to Netlify.

## Architecture

```mermaid
flowchart LR
  subgraph Counter
    POS["Cashier app<br/>Expo · SQLite · Drizzle"]
  end
  subgraph Owner
    WEB["Dashboard<br/>Vite · TanStack · shadcn/ui"]
  end
  subgraph Supabase
    DB[("Postgres<br/>RLS · RPC · audit log")]
    FN["Edge Functions<br/>device_pair · member_login"]
    ST[("Storage<br/>receipt photos")]
  end
  CORE["packages/core<br/>money math · UUID v7 · PIN hashing"]

  POS --> DB
  POS --> FN
  POS --> ST
  WEB --> DB
  WEB --> FN
  WEB --> ST
  CORE -.-> POS
  CORE -.-> WEB
```

| Path | What it is |
| --- | --- |
| [`apps/pos`](apps/pos) | Expo SDK 58 cashier app: expo-router, NativeWind, expo-sqlite + Drizzle, EAS Build and Update |
| [`apps/admin`](apps/admin) | Owner dashboard: Vite 8, React 19, TanStack Router and Query, Tailwind 4, shadcn/ui |
| [`packages/core`](packages/core) | Shared TypeScript: money calculations, Rupiah formatting, UUID v7, receipt numbers, PIN hashing, error helpers |
| [`supabase`](supabase) | SQL migrations, row-level security, RPC functions, Edge Functions, and a PGlite test suite |

### Design principles

- **Money is an integer.** Rupiah amounts are `bigint` in Postgres and integers in TypeScript. Never floats. Commission rates are basis points (`2000` = 20%).
- **IDs are made on the device.** Every row has a UUID v7 generated client-side, so writes are idempotent and safe to retry.
- **Paid receipts are immutable.** The only way to correct one is a recorded cancellation through an owner-only RPC.
- **Every money formula lives once**, in `packages/core`, and is covered by tests.
- **Plain words in the cashier app.** No accounting jargon on the counter; profit and loss stays in the dashboard.

## Getting started

### Prerequisites

- Node.js 26+
- pnpm 12 (`corepack enable`)
- A Supabase project (the free tier is enough)
- Android device or emulator for the cashier app, or a browser for the web preview

### 1. Install

```bash
git clone https://github.com/fadhilradh/poskas.git
cd poskas
pnpm install
```

### 2. Configure environment

Copy the examples and fill in your Supabase URL and **publishable (anon) key**:

```bash
cp apps/admin/.env.example apps/admin/.env
cp apps/pos/.env.example apps/pos/.env
```

| App | Variables |
| --- | --- |
| `apps/admin` | `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` |
| `apps/pos` | `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY` |

> [!WARNING]
> Never put the `service_role` key in either app. It is used only inside Edge Functions.

### 3. Set up the database

```bash
pnpm exec supabase link --project-ref <your-project-ref>
pnpm exec supabase db push --remote
pnpm exec supabase functions deploy device_pair --no-verify-jwt
pnpm exec supabase functions deploy member_login
```

### 4. Run

```bash
pnpm dev:admin   # dashboard on http://localhost:5173
pnpm dev:pos     # Expo dev server for the cashier app
```

## Scripts

Run from the repository root:

| Command | Does |
| --- | --- |
| `pnpm dev:admin` | Start the dashboard |
| `pnpm dev:pos` | Start the Expo dev server |
| `pnpm test` | Unit tests for `packages/core` (Vitest) |
| `pnpm test:db` | Apply every migration in PGlite and check RLS and RPC rules |
| `pnpm typecheck` | Type-check every package |
| `pnpm build` | Build everything through Turborepo |

Inside `apps/pos`:

| Command | Does |
| --- | --- |
| `pnpm build:apk` | Build a production APK with EAS |
| `pnpm update` | Publish an over-the-air update to production |
| `pnpm db:generate` | Generate a SQLite migration after editing `src/db/schema.ts` |
| `pnpm web` + `pnpm web:proxy` | Web preview at http://localhost:8090 (adds the COOP/COEP headers SQLite on the web needs) |

> [!TIP]
> JavaScript-only changes ship with `pnpm update`. A new APK is only needed when native code changes; the runtime version follows the project fingerprint.

## Deployment

| Target | How |
| --- | --- |
| Dashboard | Netlify, configured by [`netlify.toml`](netlify.toml). Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in the site's environment. |
| Cashier app | EAS Build produces an APK; EAS Update delivers JavaScript changes over the air. |
| Backend | `supabase db push --remote` for migrations, `supabase functions deploy` for Edge Functions. |

## Security model

| Role | Signs in with | Can do |
| --- | --- | --- |
| **Owner** | Username + password (dashboard, app) | Everything in their outlet: users, devices, reports, cancellations |
| **Cashier** | Name + PIN on a paired device | Open the register, record sales and money in, under their own name |
| **Member** | Username + password on their own phone | Record money out (expenses) with a receipt photo |
| **Device** | Device account created at pairing | Acts only for the outlet it was paired to |

- Every table is scoped by `outlet_id` and protected by row-level security.
- Usernames map to internal emails (`<username>@poskas.invalid`); no real email is required.
- PINs are hashed with PBKDF2-SHA256 (100k iterations) before they leave the device.
- Privileged changes go through `security definer` RPCs with explicit role checks and are written to an audit log.
- `pnpm test:db` checks these rules against every migration on each run.

## Roadmap

- [x] Owner dashboard: summary, income, expenses, users, devices
- [x] Device pairing by QR code and quick sales
- [x] Expenses with receipt photos
- [x] Owner can cancel or remove entries, with an audit trail
- [ ] Owner can change their password ([#1](https://github.com/fadhilradh/poskas/issues/1))
- [ ] Ask for the owner's password before deleting ([#2](https://github.com/fadhilradh/poskas/issues/2))
- [ ] Close the register with a cash count and variance
- [ ] Full offline mode with background sync
- [ ] Menu, tables, and itemised orders

## Contributing

Issues and pull requests are welcome. Before opening a PR, make sure these pass:

```bash
pnpm typecheck && pnpm test && pnpm test:db
```

UI text in both apps is Indonesian. Keep it short: titles, labels, data, and actions, with no explanatory subtitles.
