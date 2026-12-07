# The Grand Hotel Chaman – Hotel Booking System

A responsive full-stack booking website for a hotel in Basti, India. Guests can search rooms, make reservations and manage their stays. Hotel staff use a separate administrator console to manage inventory, payments and guest requests.

[Live demonstration](https://grandhotelchaman.netlify.app) · [GitHub repository](https://github.com/santoshchau143/HotelChaman)

## Guest features

- Register or sign in with a mobile number and password. Routine guest activities require no SMS code.
- Check availability for AC and Non-AC rooms, reserve a stay and select Pay at Counter. The application also integrates with Razorpay Test Mode.
- View a guest profile, bookings, payment history and owned service enquiries. Download booking confirmations and receipts for paid bookings.
- Edit your name, change your password, sign out or recover a forgotten password using mobile OTP when SMS is available.
- Browse the hotel, rooms and services on desktop or mobile using navigation that reflects your sign-in state.

## Administrator features

The separate [administrator login](https://grandhotelchaman.netlify.app/admin/login) supports email or mobile sign-in. The dashboard provides room and booking management, guest account management, payment recording and reconciliation, service enquiry management, notifications, and hotel and account settings.

## Technology and project structure

JavaScript, Node.js 24.x, Next.js App Router, React, Tailwind CSS, MongoDB and Mongoose. Authentication uses bcrypt and signed JWT cookies. PDFKit generates booking documents. Razorpay and Twilio Verify provide payment and SMS integrations. The test suite uses Node’s test runner and Playwright. The live site is hosted on Netlify.

```text
src/
  app/          Pages and API routes
  components/   Guest and administrator interfaces
  config/       Hotel configuration and public content
  lib/          Database, HTTP and validation utilities
  models/       Mongoose schemas
  services/     Authentication, bookings, payments and documents
public/images/  Published hotel photos and logos
scripts/        Local initialization and verification
tests/          Unit, integration and Chromium scenarios
```

## Local installation

Install Node.js 24.x and start a local MongoDB instance.

```bash
git clone https://github.com/santoshchau143/HotelChaman.git
cd HotelChaman
npm ci
cp .env.example .env.local
```

In PowerShell, use `Copy-Item .env.example .env.local`. Fill in the local configuration with an isolated database and independent random signing secrets. The conventional local database name is `grand_hotel_chaman`. For an independent Atlas development database, supply its MongoDB URI and a database user scoped to that environment.

| Variables | Purpose |
| --- | --- |
| `MONGODB_URI`, `APP_URL`, `JWT_SECRET`, `OTP_SECRET` | Database connection, application origin and independent signing secrets |
| `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PHONE`, `ADMIN_PASSWORD` | Optional first-administrator bootstrap for a fresh database |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | Optional Razorpay Test Mode configuration |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_VERIFY_SERVICE_SID` | Optional mobile SMS recovery through Twilio Verify |
| `OTP_SMS_PHONE_LIMIT`, `OTP_SMS_IP_LIMIT`, `NEXT_PUBLIC_WHATSAPP_NUMBER` | Optional SMS rate limits and public WhatsApp contact |
| `TEST_MONGODB_URI` | Optional loopback-only integration test database base |
| `ATLAS_MONGODB_URI`, `ATLAS_EXPECTED_HOST`, `ATLAS_EXPECTED_USERNAME` | Optional checks for the standalone Atlas utility |

Point initialization at a fresh development database. Initialize collections with `npm run setup:db`. To explore the app with development data, use `npm run seed:services` and `npm run seed:demo`. Set the bootstrap variables and use `npm run setup:admin` if you need the first local administrator.

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Testing

```bash
npm run lint
npm test
npx playwright install chromium
npm run test:e2e
npm run build
npm run start
```

Database tests use isolated loopback databases on port 27017. After building, `node scripts/smoke-local.js` checks the production-mode app with separate local fixtures.

## Deployment and integration status

The existing Netlify site builds from GitHub’s `main` branch. The committed `netlify.toml` runs `npm run build` and publishes `.next`. Configure the production origin, database connection and signing secrets in Netlify’s environment settings.

The authenticated guest and administrator workflows are exercised locally with isolated accounts. Read-only production checks cover public pages, navigation, images and anonymous access controls. Authenticated production workflow testing is deferred. Live Razorpay is disabled, and SMS delivery is deferred until Twilio Verify is configured with a paid provider.
