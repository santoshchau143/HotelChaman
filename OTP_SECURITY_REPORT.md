# OTP security review

| Control | Behavior |
| --- | --- |
| Purpose and role | Recovery is mobile-only. Requests bind the challenge to its recovery purpose, account, role, registered phone and session version. Admin recovery requires a previously verified phone. |
| Provider ownership | Use Verify v2 over HTTPS. Check a specific provider verification SID and require an approved response for the same service and phone. Disable SDK debug logging and automatic retries. |
| Cross-purpose protection | One indexed provider reservation per phone across guest and admin flows in a database. Resends preserve the application challenge, expiration and attempt counter. Deployment environments require dedicated Verify Services. |
| Abuse limits | Persistent hourly IP and number limits, 60-second per-number cooldown, five code attempts per challenge, ten-minute application validity and a short operation lease. |
| Enumeration | Validly formatted unknown or ineligible recovery numbers receive generic responses and decoy challenges. Provider failures during anonymous recovery remain generic. Upstream delivery latency may differ. |
| Reset and session protection | Reset grants are random, HMAC-digested, expire after ten minutes and are single-use through the atomic account version update. Passwords use bcrypt. The reset endpoint requires a configured Verify provider. Legacy verification and phone-change challenges cannot authorize password reset. |
| Logs and secrets | Provider errors are reduced to application messages. Browser forms, reports and fixtures use synthetic data. Mock transport is loaded by the isolated test runner only. |

SMS recovery depends on control of the phone number, including after a SIM swap or number reassignment. Keep the administrator's registered mobile and password secure and investigate any unexpected recovery. Live fraud controls, delivery and deployed behavior remain unverified.
