# Browser and manual acceptance

Chromium ran the application against an isolated MongoDB fixture database. Screenshots and documents contain synthetic guest data. The separately verified configured administrator was exercised over local HTTP without browser evidence or recorded secrets.

| Area | Result | Evidence and scope |
| --- | --- | --- |
| Public pages and navigation | PASS | Chromium checked public routes, all six service names, image loading, navigation and keyboard access. |
| Responsive layout | PASS | Public layouts checked at 320, 375, 425, 768, 1024, 1440 and 1920 px. Admin views received responsive checks at 375, 768 and 1440 px. |
| Guest and counter workflow | PASS | Chromium exercised phone-only registration, checkout, a confirmed unpaid booking, history, account sign-in and sign-out, and access denial for another guest's receipt. |
| Admin modules | PARTIAL | Isolated Chromium exercised dashboard, rooms, bookings, payments, enquiries, guests, notifications and settings. Full pagination and every field mutation were outside the executed case set. |
| Booking recovery | PASS | The final Chromium run recovered the same booking after response loss, reload and a sold-out availability response. |
| Receipt layout and download | PASS | Chromium downloaded both PDFs. Both one-page renders and their extracted text were inspected. |
| Physical printer | NOT RUN | Browser document layout and rendered page inspection only. |
| Other browsers or assistive technology | NOT RUN | Chromium desktop and viewport emulation only. |

The [screenshot directory](artifacts/phase-4/screenshots/) contains the desktop and mobile homepage, rooms, services, gallery, guest login, registration, availability, checkout, booking confirmation, guest dashboard and the five requested admin screens. It also contains the mobile menu before and after keyboard focus restoration.

| Screenshot group | Captures |
| --- | --- |
| Public | [Desktop homepage](artifacts/phase-4/screenshots/homepage-desktop.png), [Mobile homepage](artifacts/phase-4/screenshots/homepage-mobile.png), [Rooms](artifacts/phase-4/screenshots/rooms.png), [Services](artifacts/phase-4/screenshots/services.png), [Gallery](artifacts/phase-4/screenshots/gallery.png) |
| Guest | [Login](artifacts/phase-4/screenshots/guest-login.png), [Registration](artifacts/phase-4/screenshots/guest-registration.png), [Availability](artifacts/phase-4/screenshots/availability.png), [Checkout](artifacts/phase-4/screenshots/checkout.png), [Confirmation](artifacts/phase-4/screenshots/booking-confirmation.png), [Dashboard](artifacts/phase-4/screenshots/guest-dashboard.png) |
| Admin | [Dashboard](artifacts/phase-4/screenshots/admin-dashboard.png), [Rooms](artifacts/phase-4/screenshots/admin-rooms.png), [Bookings](artifacts/phase-4/screenshots/admin-bookings.png), [Payments](artifacts/phase-4/screenshots/admin-payments.png), [Enquiries](artifacts/phase-4/screenshots/admin-enquiries.png) |
| Keyboard focus | [Before](artifacts/phase-4/screenshots/before-mobile-menu.png), [After](artifacts/phase-4/screenshots/after-mobile-menu.png) |

The [booking confirmation](artifacts/phase-4/pdf/booking-confirmation.pdf) and [payment receipt](artifacts/phase-4/pdf/payment-receipt.pdf) each display the logo, hotel name, reference, guest, room category and number, dates, occupancy, nightly rate, tax, total, payment method, both statuses and issue date. Both sample documents render within one page with visible margins and no overlapping rows. Currency is shown as INR in the PDF. Names rendered with scripts outside the PDF font's supported character set can have replacement characters.
