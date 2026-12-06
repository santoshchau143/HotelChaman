# Remaining tasks

| Task | Status | Dependency |
| --- | --- | --- |
| First local administrator | PASS | Bootstrap, local login, dashboard access and logout were verified. |
| Production inventory and policies | PARTIAL | Twenty provisional rooms are available for local development. Final inventory, public contacts and business terms remain pending. |
| Live payment provider | NOT RUN | Approved provider credentials and authorized external tests. |
| Live Twilio Verify SMS | DEFERRED — PAID PROVIDER REQUIRED | Future paid-provider approval, private configuration, approved recipient and delivered-code verification. |
| Atlas and Netlify | NOT RUN | Approved hosting and separate Atlas database. |
| Git repository trust | PASS | The authorized exact workspace entry is in place, and ordinary Git commands work. |
| Actual admin password rotation | PASS | Phase 5C verified the changed bcrypt hash, session revocation, identity preservation and repeat setup. |
| GitHub initial commit and push | PASS | The approved initial release is on main. Phase 6 changes await separate approval. |
| Razorpay actual Test Mode | PARTIAL | Hosted NetBanking success passed in isolation. Hosted cancellation, UPI and provider webhook delivery remain open. The main webhook secret is deferred until deployment. |
| Independent security, accessibility and load testing | NOT RUN | A formal independent review remains pending. |
| Hotel business confirmation | PARTIAL | Confirm actual inventory, public email and WhatsApp, check-in and check-out times, booking and cancellation terms, tax and missing photos. |
| Expanded local coverage | PARTIAL | Hindi and accented PDF names passed locally. Broader admin pagination, notification timers, physical printing and non-Chromium devices remain open. |
| Provider and release preparation | PARTIAL | Setup steps are in the [external checklist](EXTERNAL_INTEGRATION_CHECKLIST.md). Live tests and any release require approval. |


## Phase 7 checkpoints

See the [Phase 7 final report](PHASE_7_FINAL_REPORT.md) for measured results and approvals. Cloud administrator bootstrap, real room inventory, hosted payment webhooks, deployment and live SMS remain subject to their respective approval or provider requirements.
