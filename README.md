# CB Perfume: store + backend

The CB Perfume website with a real backend:

- **Storefront** (`/`): the animated site, with products loaded live from the database
- **Shopping**: bag, accounts, wishlist, checkout, Razorpay payment, order history
- **Admin panel** (separate app in `admin-frontend/`, see its README): products, prices, sizes, stock, photos, orders, customers, messages
- **API** (`/api/...`): Node.js + Express + MongoDB (Mongoose)

---

## 1. Run it on your computer

You need **Node.js 18 or newer** (https://nodejs.org) and a **MongoDB** database. Use either:
- **MongoDB Atlas** (free cloud database, easiest): https://www.mongodb.com/cloud/atlas. Create a free cluster, add a database user, allow your IP, and copy the connection string.
- **MongoDB Community** installed locally: https://www.mongodb.com/try/download/community

```bash
cd cb-perfume-store
npm install
cp .env.example .env          # on Windows: copy .env.example .env
```

Open `.env` and fill in at least:
- `MONGODB_URI`
- `JWT_SECRET`, a long random string. Generate one with:
  `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`
- `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`, your **Test Mode** keys from the Razorpay Dashboard → Account & Settings → API Keys

Then:

```bash
npm run seed                  # loads CB's 15 perfumes with their photos (25 in stock each)
# create your admin login (password at least 12 characters):
ADMIN_EMAIL=you@cbperfume.in ADMIN_PASSWORD='choose-a-strong-one' npm run create-admin
#   Windows PowerShell:  $env:ADMIN_EMAIL="you@cbperfume.in"; $env:ADMIN_PASSWORD="choose-a-strong-one"; npm run create-admin
npm start
```

Open **http://localhost:3000** for the shop. The admin panel is a separate app: see **admin-frontend/README.md** (runs on http://localhost:4000).

**Test payment:** in Razorpay test mode, pay with UPI ID `success@razorpay`, or with a test card from https://razorpay.com/docs/payments/payments/test-card-details/. No real money moves.

## 2. How it works

| Area | What happens |
|---|---|
| Prices | Always taken from the database on the server. The browser only sends product, size and quantity. |
| Stock | Checked when the bag is priced and when the order is created, then deducted **only after payment is verified**. Each deduction is atomic, so the last bottle can never be sold twice. If two people pay for the last bottle at the same moment, the second order is marked **Needs attention** in admin, so you can refund or restock. |
| Payment | Our order is created first, then a Razorpay order for the same amount. After payment, the Razorpay signature is checked on the server. The **webhook** confirms payments too, in case the customer closes the browser. Both paths are safe to run twice. |
| Unpaid orders | Cancelled automatically after 30 minutes (`PENDING_ORDER_TTL_MINUTES`). |
| Cancel / refund | Changing a paid order to Cancelled or Refunded in admin puts its stock back. Send the money back itself from the Razorpay Dashboard. |
| Photos | Uploaded in admin and stored inside MongoDB (GridFS), so they are not lost when a host restarts. Files are checked by their real bytes (JPEG, PNG, WebP, AVIF only, 5 MB max). |
| Accounts | Passwords are hashed with bcrypt. Login uses an HttpOnly, SameSite cookie, which page scripts cannot read. Changing your password logs out your other devices. |
| Admin forgot password | "Forgot password?" on the admin sign-in page emails admins a one-time link that expires in 30 minutes. Only a hash of the link's token is stored. The reply is the same whether or not the email has an account, and requests are rate-limited. Set `SMTP_*` in `.env` to send real emails; without it, development prints the link in the server console. |

**Security built in:** strict Content-Security-Policy (no inline scripts), Helmet headers, CSRF protection (same-origin check plus a custom header), rate limits on login, forms and checkout, input validation on every endpoint (zod), admin-only routes, no stack traces in production, and product data escaped before it goes into the page.

## 3. Admin panel

Admin panel (admin-frontend, http://localhost:4000) → sign in with the admin account. Forgot it? Use **Forgot password?** on the sign-in page.

- **My account:** change your name, your sign-in email and your password

- **Dashboard:** revenue and orders (30 days), orders to ship, orders needing attention, low stock (5 or fewer), new messages
- **Orders:** search, filter by status, open an order, change its status, add the courier and tracking number
- **Products & stock:** edit stock inline; add or edit perfumes, sizes, prices, MRP, SKU, notes, description and photos; show the "Latest creation" badge; hide a perfume (it stays in old orders)
- **Customers**, **Messages** (from the contact form)

## 4. Go live (example: Render + MongoDB Atlas)

1. Put this folder in a **private** GitHub repository (`.env` is git-ignored; never commit it).
2. On https://render.com create a **Web Service** from the repo. Build command `npm ci`, start command `npm start`. A `Dockerfile` is included if you prefer Docker.
3. Add the environment variables from `.env.example` with **production** values:
   `NODE_ENV=production`, `TRUST_PROXY=true`, `SITE_URL=https://your-domain`, the Atlas `MONGODB_URI`, a new `JWT_SECRET`, and your **live** Razorpay keys once the account is activated.
4. Run `npm run seed` and `npm run create-admin` once from the Render Shell.
5. In Razorpay → Webhooks, add `https://your-domain/api/payments/webhook` with events **payment.captured** and **order.paid**, and put the secret in `RAZORPAY_WEBHOOK_SECRET`.
6. Point the domain at Render. HTTPS is automatic.

### Before taking real orders, confirm with CB Perfume
- [ ] `SHIPPING_FEE` for orders under ₹500 (currently a placeholder ₹49; all current perfumes are over ₹500, so shipping is free)
- [ ] Prices and stock for a **50 ml** size, if they sell one (add it in admin → Edit perfume → Add size)
- [ ] Real stock counts (seed starts every perfume at 25)
- [ ] Privacy Policy, Return & Refund Policy, Shipping and Terms pages, which Razorpay requires for live activation
- [ ] Order emails: not included yet. Add a provider such as Resend, SendGrid or Amazon SES for "order confirmed / shipped" emails.
- [ ] Daily database backups (Atlas → Backup)

## 5. Tests

```bash
npm test                                         # unit + security tests (no database needed)
TEST_MONGODB_URI="mongodb://127.0.0.1:27017/cbperfume_test" npm test
# also runs the full store flow: register, checkout, payment verification, webhook,
# last-bottle race, admin stock and cancel, order expiry. Uses (and wipes) that test database.
```

## 6. Project layout

```
src/
  server.js          start-up, DB connection, unpaid-order expiry timer
  app.js             Express app, security, routes, storefront rendering
  config.js          settings from .env
  models/            User, Product, Order, Message
  routes/            auth.js, shop.js (catalogue, cart, orders, payments, webhook), forms.js, admin.js
  lib/               pricing, razorpay, orders (stock & payment state), media (GridFS photos)
  middleware/        auth, security (CSP, CSRF, rate limits), validate, errors
public/              storefront: index.html, js/site.js (design), js/store.js (bag, login, checkout), css, fonts, img, vendor
admin-frontend/      admin panel (separate app with its own server)
seed/                CB's 15 perfumes + photos
scripts/             seed.js, create-admin.js
tests/               unit.test.js, flow.test.js
```

## API reference (short)

Public: `GET /api/products`, `GET /api/products/:slug`, `POST /api/cart/quote`, `POST /api/contact`
Account: `POST /api/auth/register|login|logout`, `GET|PATCH /api/me`, `POST /api/me/password`, `GET /api/me/orders`, `POST /api/me/wishlist/:slug`
Checkout: `POST /api/orders` → Razorpay order; `POST /api/orders/:id/verify`; webhook `POST /api/payments/webhook`
Admin: `/api/admin/stats|products|media|orders|customers|messages`

Every POST, PUT, PATCH and DELETE from the browser must send the header `X-Requested-With: cb-fetch` (the site's scripts already do).
