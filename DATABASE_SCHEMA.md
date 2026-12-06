# Database schema

The local database is `grand_hotel_chaman` on MongoDB port 27017. Mongoose disables startup collection and index creation. Run the explicit setup command before accepting writes. It creates collections and declared indexes, installs strict guest phone validation, and creates the settings singleton on first setup.

| Collection | Core fields and constraints |
| --- | --- |
| guests | Full name, canonical Indian mobile, bcrypt hash, verified time, account status and session version. Unique phone. MongoDB JSON Schema requires a string matching `^\\+91[6-9][0-9]{9}$`. |
| admins | Guest-style identity fields plus normalized email, role, last login and bootstrap key. Unique phone, email and bootstrap key. |
| rooms | Unique room number, category, current price in paise, descriptions, capacity, image paths, operational status and development marker. Embedded allocations store booking owner, date bounds and guest count. |
| categorybookingrequests | Unique guest plus request key, selection fingerprint and ordered candidate room IDs. Keeps automatic assignment retries on the same room sequence across requests and process restarts. |
| bookings | Unique reference, immutable guest/room/price snapshots, guest and room references, stay dates, nights, total and tax in paise, payment and booking states, hold deadline, cancellation and payment metadata. Unique guest plus idempotency key and partial unique Razorpay order ID. |
| payments | Booking and guest references, provider, amount, status, timestamps and refund amounts. Partial unique provider payment ID and partial unique counter payment per booking. |
| services | Unique slug, label, description, local images, display order and active status. |
| enquiries | Unique reference and request key, optional guest, required service, contact and event data, status and internal note. |
| otpchallenges | Unique challenge ID, Twilio verification SID, account/phone/purpose/version binding, attempt counter, code expiry and consumption, optional reset-grant HMAC and TTL on expiresAt. A partial unique active-phone index serializes shared provider sessions. Legacy records expire under the existing TTL. |
| notifications | Type, title, related record and read time. Unique event type plus related ID. |
| hotelsettings | Singleton name, contacts, times, policies, cancellation configuration and tax basis points. |
| ratelimits | Unique hashed bucket key, count and expiration index. |

Booking list indexes cover guest history, room and date ranges, and expired holds. Query indexes also cover operational room filtering, ordered services, enquiries, payments and unread notifications.

## Atomic inventory on standalone MongoDB

The whole stay is allocated with one conditional update on a single room document. MongoDB evaluates the overlap predicate and inserts the whole date range in the same write. The filter also enforces room capacity and active status. The booking is first created as an expiring draft, with a unique per-guest idempotency key. A retry can complete an interrupted draft using the allocation already owned by that booking. Expiry and confirmation compete on conditional booking updates. Once a booking becomes terminal, cleanup removes its allocation by the owning booking ID. Past date ranges are pruned from operational room documents, while booking records preserve history.

The setup script reports transaction capability. The reservation mechanism uses single-document atomic operations on standalone and replica-set deployments. TTL is used for OTP/rate-limit retention and is independent of inventory correctness.

Category assignment uses a stored candidate snapshot and deterministic per-room keys. A terminal rejected attempt can be skipped. The draft-to-held/confirmed write records acceptance alongside the state so an expired accepted hold cannot lead to a different assignment under the same request key. Production inventory excludes rooms flagged as demo or provisional.

The revokedsessions collection stores a one-way token digest as its document ID. A TTL index expires entries at the token's expiration. Session authentication checks revocation while the token remains valid.



## Atlas schema verification

The fresh initialization workflow uses existing collection creation and index creation without dropping indexes. The Atlas verifier compares uniqueness, partial filters, TTL and index names declared by models. It also checks the strict MongoDB guest-phone validator. [Cloud initialization report](CLOUD_DATABASE_INITIALIZATION_REPORT.md)
