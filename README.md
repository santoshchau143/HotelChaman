# The Grand Hotel Chaman

See the [Phase 6 final report](PHASE_6_FINAL_REPORT.md), [Twilio Verify guide](TWILIO_SETUP_GUIDE.md) and [integration checklist](EXTERNAL_INTEGRATION_CHECKLIST.md).

Use the authenticated password change form under **Admin Settings** to rotate an existing administrator password. Keep private configuration in the ignored local environment file.

A hotel website, guest booking portal and staff console for The Grand Hotel Chaman in Basti. Guests can search room availability, register with a mobile number, reserve with Pay at Counter, view booking history, download confirmations and submit service enquiries. The staff console manages rooms, bookings, guests, payments, enquiries, notifications and hotel settings.

## Local setup

See the [administrator setup report](ADMIN_SETUP_REPORT.md) and [remaining tasks](REMAINING_TASKS.md) for current local and release requirements.

Use Node.js 24, npm and MongoDB on port 27017. Copy .env.example to .env.local for a fresh checkout and supply separate randomly generated JWT and OTP secrets. The current workspace already has an ignored local environment file. Use [Environment setup](ENVIRONMENT_SETUP.md) for provider and bootstrap variables.

```powershell
npm ci
npm run setup:db
npm run seed:services
npm run dev
```

Open [the local site](http://localhost:3000). To add two labeled development rooms, run `npm run seed:demo`. Add real rooms through the staff console using confirmed hotel inventory. To create the first admin, set the four ADMIN variables and run `npm run setup:admin`. Sign in at `/admin/login` using the registered email or Indian mobile number. The command preserves any existing administrator and uses the bootstrap password only for first creation.

The current workspace has 20 provisional rooms, with the legacy demo rooms kept inactive. Use date-based category search to view availability counts. Checkout automatically assigns an eligible physical room at or below the reviewed total. `npm run seed:provisional` is repeatable and preserves edits to these records. Production queries exclude provisional and demo rooms.

See the [hotel configuration checklist](HOTEL_CONFIGURATION_CHECKLIST.md) for the private admin bootstrap and provider settings. The [local readiness report](LOCAL_READINESS_REPORT.md) records current limits.

## Technology and structure

| Path | Contents |
| --- | --- |
| `src/app` | Next.js App Router pages and REST route handlers |
| `src/components` | React components and browser workflows |
| `src/models` | Mongoose schemas and indexes |
| `src/services` | Authentication, booking, notifications, Razorpay and admin operations |
| `src/lib` | Database and request utilities and validation |
| `src/config` | Hotel image references, room categories and service catalogue |
| `images` and `public/images` | Original hotel photographs and published copies |
| `scripts` and `tests` | Initialization and isolated test suites |

The application uses JavaScript, React, Tailwind, Lucide, Mongoose, JWT cookies and bcrypt. Razorpay handles online payments, Twilio Verify v2 handles mobile SMS verification and PDFKit generates booking documents.

**Actual SMS delivery is DEFERRED — PAID PROVIDER REQUIRED.** In the Phase 10 candidate, guests register and sign in with a mobile number and password. Authenticated guests can confirm Pay at Counter bookings without verifying their mobile. OTP is reserved for forgotten-password recovery, which stays unavailable while Verify is unconfigured. Administrators retain email and mobile password sign-in. The room editor accepts nightly amounts in rupees and stores integer paise. [Phase 10 report](PHASE_10_FINAL_REPORT.md)

## Verification and production

```powershell
npm run lint
npm test
npx playwright install chromium
npm run test:e2e
npm run build
npm run start
```

After a successful build, `node --env-file-if-exists=.env.local scripts/smoke-local.js` runs a production-mode check on an isolated local database and port. `node scripts/audit-local.js` inspects the designated local database read-only and reports environment status without values.

The test suites create uniquely named local test databases on port 27017 and inject fake delivery and payment providers. Existing database contents are preserved. The browser suite starts its own server on port 3101.

The combined Phase 10 and Phase 11 candidate limits Razorpay configuration to Test Mode, closes the mobile menu when guests select the hotel logo and dates receipts using the hotel calendar. See the [Phase 11 release report](PHASE_11_FINAL_REPORT.md) for local checks and the separate live-site results.

Read [the API reference](API_DOCUMENTATION.md), [business rules](BUSINESS_RULES.md), [test report](TEST_REPORT.md) and [deployment guide](NETLIFY_DEPLOYMENT.md) before preparing a production release.



## MongoDB Atlas and deployment preparation

Local development continues to use the existing MongoDB instance. The Atlas setup guide covers an independent cloud URI and read-only verification before initialization. The Netlify checklist covers Phase 8 after approval. [Atlas setup](MONGODB_ATLAS_SETUP_GUIDE.md) · [Netlify checklist](NETLIFY_DEPLOYMENT_CHECKLIST.md)


## Netlify deployment

[Phase 8 readiness](PHASE_8_FINAL_REPORT.md) · [Netlify setup](NETLIFY_SETUP_GUIDE.md). The [portfolio demonstration](https://grandhotelchaman.netlify.app) is live on Netlify Free. See the [Phase 9 verification report](PHASE_9_FINAL_REPORT.md) for tested functionality and remaining limitations. Actual SMS delivery remains **DEFERRED — PAID PROVIDER REQUIRED**.
