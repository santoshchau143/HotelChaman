# Application security review

Phase 5 rechecked local files and candidate Git content, verified the template stays blank, hardened interrupted Razorpay order recovery and exercised password rotation in isolated fixtures. The actual administrator password rotation remains a release gate.

Phase 4 rechecked admin API denial for anonymous and guest requests, receipt ownership, secure cookie attributes, session revocation, OTP isolation, signed payment inputs and allocation safety. The production dependency audit returned zero vulnerabilities. The [acceptance matrix](FINAL_LOCAL_ACCEPTANCE_REPORT.md) records the boundaries of these checks and the pending independent assessment.

The local `.env.example` had four populated administrator entries, including a password that matched the active private configuration. The four template entries were cleared and the private configuration was left intact. A read-only check found the template and private environment files absent from the local Git index, with zero visible commits for that template path. That check covers this repository only.

- Validation and authentication are enforced in route handlers. JWTs use explicit issuer, audience, finite lifetimes and HS256 verification. Production cookies are Secure and sessions are HttpOnly with SameSite=Lax. Password changes, resets and account deactivation invalidate existing tokens through session version checks.
- MongoDB-backed rate limits cover login, registration, SMS verification, booking, enquiries and payments. Twilio generates and verifies SMS codes. The app stores challenge metadata and HMAC reset grants. Conditional writes enforce the attempt cap, expiry, single-use authorization and session invalidation. Recovery responses use generic wording for existing and unknown accounts. [OTP security review](OTP_SECURITY_REPORT.md)
- Same-origin checks protect state changes. Forms with credentials or private data submit via POST before JavaScript loads. Incoming request sizes are bounded. Expected fields and user-visible data are selected explicitly. Room image paths allow only approved public directories and supported file extensions. React renders untrusted text as text and responses set frame, object, MIME-sniffing, referrer and permissions controls.
- Room overlap checks live inside the atomic write. Ownership and terminal-state conditions protect inventory cleanup. Payment verification uses server-side capture status, order, amount and currency and preserves unresolved payments for reconciliation. Admin records counter receipts through a conditional transition, and repeated actions share one financial record.
- Private booking, PDF and management APIs enforce access checks. Payment and Verify calls have timeouts. Database and provider errors produce sanitized responses.

## Remaining verification and operational limits

Live provider delivery, Netlify runtime, Atlas networking and formal independent security review are pending. Browser checks cover keyboard access, responsive widths, image metadata and navigation. This is distinct from a complete WCAG audit. Paid cancellations create refund work for staff to settle using the relevant provider or hotel process. Downloadable PDF text currently uses Western fonts, and the printable web document preserves the original Unicode text.

The test report records dependency advisories and the status of verification. A release requires current business policies and genuine production inventory.

## Phase 2 additions

- The environment template's populated admin fields were cleared. The existing password should be replaced anywhere it was reused. The read-only local audit reports configuration counts and flags only.
- Session verification now requires an explicit expiry claim. Isolated tests also exercise expiry, guest deactivation, OTP attempt caps and resend cooldown, and anonymous/guest rejection on every protected admin route.
- Category allocation preserves a stable attempt sequence and never advances an already accepted hold to a different room on expiry. The atomic room update and provider checks remain the authority for inventory and money.
- The Git ownership diagnosis uses a one-command trust override for this repository. The persistent trust setting and any ownership change remain unapplied.

## Phase 3 session review

Logout revokes the presented session server-side, and new tokens have unique IDs. Password reset and deactivation continue to invalidate sessions through the account version. The isolated browser regression checks that an independent session stays valid after logout.



## Atlas readiness

The Atlas preflight validates the exact target, enforces certificate verification and emits sanitized stage names. Private Atlas and bootstrap environment files remain ignored. Netlify egress approval is separate. [Cloud database security](CLOUD_DATABASE_SECURITY_REPORT.md)
