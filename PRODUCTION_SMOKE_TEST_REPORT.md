# Production smoke test report

Tested the live HTTPS Netlify application. Checks were read-only unless explicitly noted.

| Check | Status | Result |
| --- | --- | --- |
| Public pages | PASS | Home, about, rooms, services, gallery, contact and both sign-in pages returned HTTP 200. |
| Dynamic Atlas reads | PASS | Room, service and settings APIs returned HTTP 200. Room and service counts were both zero. |
| Responsive check | PASS | Home, rooms, services, gallery and contact fit the viewport with a main landmark at 390, 768 and 1440 pixels. |
| Anonymous authorization | PASS | Guest and admin identity APIs and the admin dashboard API returned HTTP 401. |
| Online payments | PASS | The settings API returned disabled. |
| HTTPS and headers | PASS | Valid HTTPS response with HSTS, CSP, nosniff and frame protection. |
| Public credential pattern check | PASS for sampled responses | No credential patterns matched the tested endpoints or sampled browser JavaScript. |
| Administrator sign-in and logout | PASS | Email and mobile sign-in each returned HTTP 200 for the same administrator. The dashboard page and API returned 200. Both sessions used Secure, HttpOnly, SameSite=Lax cookies with a four-hour maximum age. Cross-origin logout returned 403. Normal logout returned 200, and both revoked-session replays returned 401. |
| Administrator SMS readiness | PASS | The authenticated status API reported no SMS provider. Actual SMS delivery remains **DEFERRED — PAID PROVIDER REQUIRED**. |
| Guest registration and valid login | NOT RUN | The owner requested read-only guest checks. Malformed input and anonymous authorization were verified without creating a guest. |
| Room availability and bad input | PASS | Valid dates returned an empty availability result with HTTP 200. Invalid input returned sanitized HTTP 400. |
| Mobile navigation | PASS | Opened the mobile menu and followed Rooms at 390 pixels. |
| Protected PDF endpoint | PASS | Anonymous PDF request denied with HTTP 401. |
| Actual PDF rendering | NOT RUN on Netlify | Empty portfolio database has no authorized receipt record. Prior isolated local rendering passed. |
| Sample response times | PASS, measured | Five external requests per route. Median homepage response was 641 ms and median room API response was 556 ms. These samples do not establish cold-start or uptime guarantees. |

The live origin check accepted the assigned HTTPS origin and rejected a different origin with HTTP 403. The accepted request deliberately contained malformed JSON and stopped with HTTP 400 before registration.
