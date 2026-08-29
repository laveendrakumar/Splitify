# Splitly

Expense splitting app built with React and Node. Two roles, four split modes, simplified settlements, and Razorpay test payments.

```
splitly/
├── backend/     Express API, MongoDB models, auth, keys
└── frontend/    React app, five themes, all UI
```

## Features

- Email and password auth with JWT. First account on a fresh database becomes admin.
- Two roles. Users see only their own groups and expenses. Admins see everything and can promote or demote.
- Master list of people, selectable per group.
- Four split modes: equally, by ratio, by percent, by exact amount.
- Rounding that never loses a rupee. Leftover paise go to the largest fractional shares.
- Debt simplification. Three debts collapse into the fewest transfers.
- Razorpay test mode payments with server-side signature verification.
- Five themes switchable from the top right, saved to localStorage.

## Run locally

Backend:

```bash
cd backend
cp .env.example .env      # fill in your own values
npm install
npm run seed              # optional demo data
npm run dev
```

Frontend, in a second terminal:

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Open http://localhost:5173.

Seeded logins: `kiran@demo.com` is admin, `arun@demo.com` is a user. Password `demo1234` for both. Change these before deploying anywhere public.

## Environment variables

Backend `.env`:

| Key | What it is |
| --- | --- |
| `PORT` | API port, defaults to 5000 |
| `MONGO_URI` | MongoDB connection string |
| `JWT_SECRET` | Long random string you generate |
| `JWT_EXPIRES` | Token lifetime, e.g. `7d` |
| `CLIENT_URL` | Frontend origin, for CORS |
| `RAZORPAY_KEY_ID` | Test key id, starts `rzp_test_` |
| `RAZORPAY_KEY_SECRET` | Test secret, server only |

Frontend `.env`:

| Key | What it is |
| --- | --- |
| `VITE_API_URL` | Base API URL, e.g. `http://localhost:5000/api` |

Generate a JWT secret with `openssl rand -base64 32`. Never commit `.env`.

## API

| Method | Route | Who |
| --- | --- | --- |
| POST | `/api/auth/register` | anyone |
| POST | `/api/auth/login` | anyone |
| GET | `/api/auth/me` | signed in |
| GET | `/api/users` | signed in, full detail for admins |
| GET | `/api/users/stats` | admin |
| PATCH | `/api/users/:id/role` | admin |
| PATCH | `/api/users/:id/active` | admin |
| GET/POST | `/api/groups` | own groups, all for admin |
| GET | `/api/groups/:id` | members and admin |
| PATCH | `/api/groups/:id/members` | members and admin |
| DELETE | `/api/groups/:id` | creator and admin |
| GET/POST | `/api/expenses` | own groups, all for admin |
| GET/DELETE | `/api/expenses/:id` | members and admin |
| GET | `/api/settlements/suggestions` | signed in |
| GET/POST | `/api/settlements` | signed in |
| POST | `/api/payments/order` | signed in |
| POST | `/api/payments/verify` | signed in |
| POST | `/api/payments/cancel` | signed in |

Role checks run in the API, not the UI. Hiding a route in React is presentation only.

## Themes

Defined as CSS variable sets in `frontend/src/index.css` under `:root[data-theme="..."]`. Add one by copying a block and adding an entry to `frontend/src/themes.js`.

## Payments

Test mode only. No real money moves. The flow is: server creates an order, checkout returns a signature, server verifies the signature with the secret key, then the settlement is marked paid.
