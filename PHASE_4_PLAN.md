# Phase 4 plan

Retain the existing Next.js application, local administrator, booking records and MongoDB inventory. Perform authenticated checks with the configured account only over localhost. Use isolated fixtures for write workflows and screenshots.

| Priority | Scope |
| --- | --- |
| CRITICAL | Recheck competing allocation, expiry, settlement and replay invariants; protect main data and provider credentials. |
| HIGH | Test checkout network interruption and reload, category assignment, admin authorization, OTP and payment mocks, and PDF ownership. Investigate receipt clipping and booking filters. |
| MEDIUM | Review mobile navigation and keyboard focus, room and image presentation, print layout and dashboard responsiveness. Capture sanitized evidence. |
| LOW | Measure representative local endpoint timings, review dependencies, consolidate documentation and verify external-provider setup references. |

Record executed checks separately from live provider and production readiness. Provider credentials, production inventory and hotel policies require verified business inputs.
