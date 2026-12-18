# CB Perfume admin frontend

The admin panel, separate from the shop. It runs on its own address and talks to the
backend (`cb-perfume-store`) for all data.

```
admin-frontend/
  public/          the admin pages: index.html, admin.js, admin.css, account.html, account.js
  server.js        serves public/ and forwards /api, /media and /img to the backend
  .env.example     settings (copy to .env)
```

The browser only talks to this server, which passes API calls on to the backend. That keeps
the login cookie working without any cross-site cookie or CORS setup.

## Run on your computer

Two terminals:

```powershell
# Terminal 1: backend (shop + API) on http://localhost:3001
cd "C:\Users\Godcy_\OneDrive\Documents\New folder (2)\cb-perfume-store"
npm start
```

```powershell
# Terminal 2: admin panel on http://localhost:4000
cd "C:\Users\Godcy_\OneDrive\Documents\New folder (2)\cb-perfume-store\admin-frontend"
npm install      # first time only
npm start
```

- Shop: http://localhost:3001
- Admin: http://localhost:4000

## Deploy on Render

Put the whole `cb-perfume-store` folder in a **private** GitHub repository, then create two services.

### 1. Backend (Web Service)
| Setting | Value |
|---|---|
| Root Directory | *(leave empty)* |
| Build Command | `npm ci` |
| Start Command | `npm start` |
| Environment | everything from the backend `.env.example`, with production values, plus:<br>`NODE_ENV=production`<br>`TRUST_PROXY=true`<br>`SITE_URL=https://YOUR-BACKEND.onrender.com`<br>`ADMIN_URL=https://YOUR-ADMIN.onrender.com` |

### 2. Admin panel (Web Service)
| Setting | Value |
|---|---|
| Root Directory | `admin-frontend` |
| Build Command | `npm ci` |
| Start Command | `npm start` |
| Environment | `NODE_ENV=production`<br>`TRUST_PROXY=true`<br>`API_URL=https://YOUR-BACKEND.onrender.com`<br>`STORE_URL=https://YOUR-BACKEND.onrender.com` |

Create the backend first, so you know its address for `API_URL`. Then create the admin
service and copy its address into the backend's `ADMIN_URL`. Render restarts the backend
when you save that.

Create your admin login once from the backend's **Shell** tab on Render:

```
ADMIN_USERNAME=yourname ADMIN_PASSWORD='your-strong-password-1' npm run create-admin
```
