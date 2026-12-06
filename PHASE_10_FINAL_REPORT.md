# Phase 10 booking and authentication release candidate

The existing application was updated locally. The Netlify portfolio site continues serving the previously approved release at [grandhotelchaman.netlify.app](https://grandhotelchaman.netlify.app).

| Check | Status | Evidence |
| --- | --- | --- |
| Guest registration and password sign-in | PASS | Registration creates a session with no SMS request or verification timestamp. The form retains the hotel policies acknowledgement. |
| Counter booking and checkout | PASS | Authenticated guests with unverified mobiles can reserve a specific room or use automatic category allocation with Pay at Counter. Checkout no longer asks for mobile verification. Availability, rates and ownership remain server-checked. |
| Forgotten-password security | PASS | Recovery is the only OTP flow. Requests, code checks and password resets fail closed while Twilio is unconfigured. Valid grants remain time-limited, single-use and tied to the account version. Administrator recovery still requires an already verified mobile number. |
| Verification records | PASS | Registration and booking leave verification metadata untouched. Standalone enrollment and mobile change routes were retired. Existing verification timestamps and legacy database records were preserved. |
| Administrator room editing | PASS | The editor shows and accepts rupees, including two decimal places. Browser tests created and edited an isolated room and confirmed exact integer paise in the API responses. |
| Availability, booking and receipts | PASS | Isolated checks exercised allocation, duplicate safeguards, counter collection and protected PDF delivery after payment. |
| Six hotel services and enquiries | PASS locally | Verified Restaurant, Birthday Party, Engagement, Conference Hall, Reception and Marriage Party in the isolated suite, including enquiry submission and management. No production seed or enquiry was submitted. |
| Regression | PASS | ESLint, 41 Node tests, all 10 Chromium scenarios, production verification build and isolated production smoke passed. |
| Security audit | PARTIAL overall | Source and reachable history pattern audit, private Atlas identifier search, production client asset checks, and test-fixture exclusion checks passed. The runtime npm audit reported zero known advisories. Exact comparisons against private password values and guest records were outside the audit. |
| Local and cloud preservation | PASS | Temporary live administrator inputs were cleared from the ignored verification file. Local business and administrator fingerprints match the baseline. Cloud checks were read-only and confirmed TLS, the scoped role, 13 collections, 34 indexes and the strict guest validator. |
| Live deployment | PASS, existing release | Netlify homepage, admin login, and Atlas-backed room and settings APIs returned HTTP 200. Live settings continue to report online payments disabled. Phase 10 has not been deployed. |
| Release | AWAITING APPROVAL | The proposed combined release message is `Enable guest booking without OTP and fix application bugs`. Commit, push and Netlify redeploy require explicit approval. [Phase 11 report](PHASE_11_FINAL_REPORT.md) |

Actual SMS delivery remains **DEFERRED — PAID PROVIDER REQUIRED**.

[Business rules](BUSINESS_RULES.md) · [API reference](API_DOCUMENTATION.md) · [OTP security review](OTP_SECURITY_REPORT.md)
