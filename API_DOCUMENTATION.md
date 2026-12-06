# REST API

Guest and administrator logout revoke the presented session before clearing its cookie. Logout without a cookie succeeds.

Requests and ordinary responses use JSON. Successful responses carry `data`. Error responses carry `error` and may carry `code`. Writes require a JSON content type where a body is used and an Origin matching APP_URL. Razorpay webhook verification runs on the raw body and uses its signature header instead. Private responses use `Cache-Control: private, no-store`.

| Method and path | Access and input |
| --- | --- |
| POST /api/auth/guest/register | Public. fullName, phone, password, confirmPassword and smsConsent=true. Creates an unverified account and session. Attempts Verify SMS when available. |
| POST /api/auth/{guest\|admin}/login | Public. identifier and password. Admin accepts email or mobile. |
| POST /api/auth/{guest\|admin}/logout | Clears the matching session cookie. |
| GET /api/auth/{guest\|admin}/me | Matching session required. Safe profile projection. |
| POST /api/auth/{guest\|admin}/change-password | Matching session required. currentPassword, password, confirmPassword. |
| POST /api/auth/recovery/request | Public. accountType and registered mobile identifier. An optional channel must be sms. Returns a masked number and challenge timing with generic recovery wording. Admin recovery requires an enrolled verified mobile. |
| POST /api/auth/recovery/verify | Public. challengeId and six-digit code. Returns a short-lived reset grant. |
| POST /api/auth/recovery/reset | Public. challengeId, grant, password, confirmPassword. |
| GET /api/auth/{guest\|admin}/phone/request | Matching session. Returns masked phone and any eligible pending challenge. Guest requests with change=1 resume a pending phone change. |
| POST /api/auth/{guest\|admin}/phone/request | Matching session. Empty object sends or resends to the registered phone. Guests can supply phone and password to start a mobile change, then challengeId for a resend. |
| POST /api/auth/{guest\|admin}/phone/verify | Matching session. challengeId and six-digit code. For a guest mobile change also supply change=true. A completed change replaces the session. |
| GET /api/rooms | Public. Optional roomType. Active live inventory. |
| GET /api/rooms/[id] | Public. Available operational room metadata. |
| GET /api/rooms/availability | Public. checkInDate, checkOutDate, numberOfGuests, optional roomType. |
| POST /api/bookings | Verified guest. Dates, numberOfGuests, paymentMethod and idempotencyKey. Use roomType (AC or NON_AC) with maxTotalAmountInPaise for automatic assignment. Existing callers can pass a roomId instead. Server rates determine the total. |
| GET /api/bookings | Guest. Optional page. Owner history. |
| GET /api/bookings/[id] | Guest owner. Details and current state. |
| POST /api/bookings/[id]/cancel | Guest owner. reason. Requires configured guest cancellation. |
| GET /api/bookings/[id]/receipt | Owner or admin. format=pdf downloads the document. Default is a print view payload. |
| POST /api/payments/create-order | Guest owner. bookingId. Requires a current online hold. |
| POST /api/payments/verify | Guest owner. bookingId, orderId, paymentId, signature. |
| POST /api/payments/webhook | Razorpay. Raw JSON and X-Razorpay-Signature header. |
| GET /api/services and /api/services/[slug] | Public service list or detail. |
| POST /api/enquiries | Public. fullName, phone, service, message, idempotencyKey, optional eventDate and numberOfGuests. |
| GET /api/settings | Public. Hotel contacts, policies and online payment availability. |
| GET /api/admin/dashboard | Admin. Optional availability date. |
| GET /api/admin/{rooms\|bookings\|guests\|payments\|enquiries\|notifications} | Admin. page, limit, and search except for notifications. Additional filters below. |
| POST /api/admin/rooms | Admin. Room details, nightly price in paise and capacity. |
| PATCH /api/admin/rooms/[id] | Admin. Explicit editing fields, including room images, activation and maintenance. |
| GET /api/admin/bookings/[id] | Admin. Booking details. |
| PATCH /api/admin/bookings/[id] | Admin. action with CHECKED_IN, CHECKED_OUT, CANCELLED, RECORD_COUNTER or RECORD_COUNTER_REFUND. Supply reason for cancellation. |
| PATCH /api/admin/guests/[id] | Admin. isActive boolean. |
| PATCH /api/admin/enquiries/[id] | Admin. status and/or adminNotes. |
| POST /api/admin/payments/reconcile | Admin. paymentId. Uses the provider's payment record. |
| PATCH /api/admin/notifications/[id] | Admin. Mark read. |
| GET /api/admin/settings | Admin. Current hotel settings. |
| PATCH /api/admin/settings | Admin. Explicit contact, policy, schedule, cancellation and tax fields. |

Room list supports roomType and status. Booking list supports status, paymentStatus, date, guestId and roomId. Payment list supports status, provider and refundStatus. Enquiry list supports status and serviceId. Dates use YYYY-MM-DD. IDs use 24 hexadecimal characters. Monetary fields use integer paise in INR for bookings.

