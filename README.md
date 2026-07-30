# SMS Business Platform

A multi-tenant SaaS platform for managing clients and sending SMS campaigns — built entirely with HTML5, CSS3 and vanilla JavaScript on the frontend, Google Apps Script as the backend API, Google Sheets as the database, and an Android phone running an SMS Gateway app to actually send messages. No PHP, MySQL, Firebase, or JS framework required.

Each registered user gets their own private Google Sheet ("Clients - Full Name"), their own SMS Gateway configuration, their own subscription, and their own message history — fully isolated from other users. The platform owner (Super Admin) has permanent, unlimited access and manages every user from the Admin Panel.

---

## Project Structure

```
sms-platform/
├── login.html                 # Sign in + forgot password
├── register.html                # Registration + inline OTP verification
├── dashboard.html                 # Per-user stats, banners, recent clients
├── clients.html                     # Client directory: CRUD, bulk delete, import/export
├── sms.html                           # Compose & send, templates, history, retry
├── payments.html                        # Plan selection + manual payment submission
├── settings.html                          # Profile, SMS Gateway config, password
├── admin.html                               # Super Admin panel (users/payments/broadcast/settings)
├── reports.html                               # Role-aware charts
├── css/style.css                                # All styling (light + dark theme)
├── js/
│   ├── config.js    ⭐ EDIT THIS: API URL          # Shared config + utilities
│   ├── auth.js                                       # Login + forgot/reset password
│   ├── register.js                                     # Registration + OTP verification
│   ├── dashboard.js                                       # Dashboard logic
│   ├── clients.js                                           # Client CRUD, CSV, bulk delete
│   ├── sms.js                                                 # Sending, templates, history, retry
│   ├── payment.js                                               # Plan selection, submission, history
│   ├── settings.js                                                # Profile, gateway, password
│   ├── admin.js                                                     # Super Admin panel logic
│   └── reports.js                                                     # Charts
├── assets/logo.png                                                      # Platform logo / favicon
├── google-apps-script/Code.gs                                             # Backend REST API
└── README.md
```

---

## 1. How to deploy Google Apps Script

1. Create a new Google Sheet and name it **"Platform Database"**.
2. Open **Extensions → Apps Script**, delete the placeholder code, and paste the entire contents of `google-apps-script/Code.gs`.
3. Click **Deploy → New deployment → Web app**.
   - **Execute as:** `Me`
   - **Who has access:** `Anyone`
4. Click **Deploy**, authorize the script when prompted (click through the "unsafe" warning — this is your own script), and copy the **Web app URL**.
5. Whenever you edit `Code.gs`, create a **new deployment version** (Deploy → Manage deployments → Edit → New version) for changes to take effect.

The very first request to the deployed API automatically:
- Creates the `Users`, `Payments`, `Plans`, `Settings` and `Broadcasts` tabs in Platform Database.
- Seeds the permanent **Super Admin** account (`admin@platform.com` / `admin123`).
- Seeds three default plans: **Starter**, **Business**, **Premium** (edit their price/limits directly in the `Plans` sheet at any time).
- Seeds default platform settings (company name, payment instructions, terms, privacy).

## 2. How to connect Google Sheets (frontend → backend)

Open `js/config.js` and paste your Web app URL into `CONFIG.API_URL`:
```javascript
API_URL: "https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec",
```
Every page already includes `js/config.js`, so this one edit connects the entire platform.

## 3. How users register

1. A visitor fills in Full Name, Business Name, Phone, Email, Password, Country and Timezone on `register.html`.
2. The backend validates the input, creates the user's own Google Sheet (see step 4), stores the account with `Verified = false`, and emails a 6-digit OTP using `MailApp.sendEmail` (sent from the script owner's Google account — no external SMTP needed).
3. The page switches to an inline OTP step. Once the correct code is entered, `Verified` becomes `true` and the user can sign in.
4. New accounts start with a **3-day free trial on the Starter plan** so users can explore before paying.

## 4. How Google Sheets are created automatically

On registration, the backend calls `SpreadsheetApp.create("Clients - <Full Name>")`, adds three tabs (`Clients`, `SMS History`, `Templates`) with the correct headers, removes the default blank sheet, and shares the new spreadsheet with the user's email as an **Editor** via `DriveApp.addEditor()`. The spreadsheet ID is stored in the `Google Sheet ID` column of the Users sheet in Platform Database and is never exposed to other users — every client/SMS/template API call resolves the sheet ID server-side from the authenticated session, so users can only ever reach their own data.

## 5. How to configure the Android SMS Gateway

1. Install an SMS Gateway app on the Android phone holding the sending SIM (search "SMS Gateway Android API" — any app exposing an HTTP endpoint that accepts `{"phone":"...","message":"..."}` will work with minor adjustment).
2. From that app, note the **Gateway URL** (e.g. `http://192.168.1.50:8080`, or a public/relay URL), **Device ID**, **API Key**, and **Authorization Token**.
3. Sign in, go to **Settings**, fill in the SMS Gateway fields, and click **Test Connection** to verify reachability, then **Save Gateway Settings**.
4. Each user configures their own gateway independently — this is stored per-user in the Users sheet, not shared globally.
5. If the Gateway URL is a local IP, the phone and whatever device is sending must be on the same network (or reachable via a tunnel/relay).

## 6. How the Super Admin approves payments

1. A user picks a plan on `payments.html`, sends payment manually via mobile money to the "Pay To" name/phone shown (editable by the Super Admin under Admin Panel → Platform Settings), then submits their **Transaction ID**, **Amount**, and an optional **screenshot**.
2. The screenshot (if provided) is uploaded to Google Drive via `DriveApp.createFile`, shared as view-only, and the link is stored alongside the payment record — avoiding Google Sheets' per-cell size limits.
3. The Super Admin opens **Admin Panel → Pending Payments**, reviews the transaction ID/amount/screenshot, and clicks **Approve** or **Reject**.
4. Approving automatically sets the user's `Subscription Plan`, `Subscription Start` (today) and `Subscription Expiry` (today + the plan's duration) and reactivates their account — no manual data entry needed.

## 7. How subscriptions work

- Every plan (in the `Plans` sheet) defines a **Price**, **Duration (days)**, **Client Limit**, **SMS Limit** (per calendar month) and a nominal **Storage Limit (MB)**.
- The backend checks `Subscription Expiry` on every `addClient`, `importClients`, and SMS-sending pre-check (`canSendSms`) call. Once expired, adding/importing clients and sending SMS are blocked, and the user sees a "Renew Subscription" banner linking to `payments.html`.
- The **Super Admin** role is exempt from all expiry and limit checks — it never pays, never expires, and is never suspended for payment reasons.
- The Super Admin can also directly change a user's plan from **Admin Panel → Users → Manage → Change Plan**, bypassing the payment flow entirely (e.g. for manual/offline arrangements).

## 8. How to publish on GitHub Pages

1. Push this entire folder to a GitHub repository.
2. Go to the repository's **Settings → Pages**.
3. Under **Source**, choose the branch (usually `main`) and the root folder, then **Save**.
4. GitHub will publish the site at `https://<your-username>.github.io/<repo-name>/`. Share `login.html` (or the root URL, if you rename `login.html` to `index.html`) with your users.
5. No build step is required — this is a static site that talks directly to your Apps Script Web App URL.

---

## Security Notes (read before production use)

This project is built entirely on Google Sheets/Apps Script with no dedicated auth server, which keeps it free to run but means the security model is lighter than a dedicated backend:
- Passwords are hashed with SHA-256 + a static salt (see `PASSWORD_SALT` in `Code.gs`) — adequate for a small-scale internal tool, not bank-grade.
- Sessions are simple opaque tokens stored in the `Users` sheet and in the browser's LocalStorage; there's no token expiry/rotation beyond logout.
- Multi-tenant isolation relies on the backend always resolving each user's own Google Sheet ID server-side from their authenticated session — the frontend never sends a sheet ID directly.
- The `Storage Limit MB` on each plan is displayed for reference but is **not actively enforced** (Sheets/Drive usage isn't metered per user in this build).

For a larger, customer-facing deployment, consider migrating auth and multi-tenancy to a dedicated identity provider and database.

## Default Logins

- **Super Admin:** `admin@platform.com` / `admin123` (never expires, unlimited)
- **New users:** register at `register.html`, verify the emailed OTP, then sign in.
