# Netlify deployment report

| Checkpoint | Status | Evidence |
| --- | --- | --- |
| Free plan and GitHub configuration | PASS, owner-confirmed | `grandhotelchaman`, `santoshchau143/HotelChaman`, `main`, root build, `npm run build`, `.next`, Node.js 24. |
| Production variables | PASS, owner-confirmed | Required Production keys, All scopes, credentials marked secret, rotated Atlas URI and the assigned HTTPS origin. Values were excluded from reports. |
| Network access | PASS, owner-confirmed | The previous six-hour plan was superseded by explicit approval for a permanent Atlas IPv4 allowlist entry. The owner reported the entry active and preserved the restricted entries. |
| Deployment | PASS | The owner started the release. External verification observed HTTP 200 for the homepage and dynamic room API at 23:54 IST on 6 December 2026. |
| Reviewed source | PASS locally | Approved Git SHA `1a30a27d88dd2f4e3d079bfb92dbd1051542fc61` is the published GitHub main revision. |
| Netlify build log and deployed SHA | PARTIAL | The owner confirmed the Deploys page shows Published and the approved SHA. External checks verified the live runtime. Private build and runtime logs were not inspected directly. |
| Public URL and runtime | PASS | [Website](https://grandhotelchaman.netlify.app) · [Administrator portal](https://grandhotelchaman.netlify.app/admin/login) |

Atlas-backed room, service and settings API calls succeeded from Netlify. The portfolio environment is subject to Free plan availability and its credit cap.

The live origin check accepted the assigned HTTPS origin and rejected a different origin with HTTP 403. The accepted request deliberately contained malformed JSON and stopped with HTTP 400 before registration.

## Phase 11 read-only checkpoint

The live Netlify site served HTTPS and responded to the Atlas-backed rooms, services and settings APIs. They reported one public room, zero services and online payments disabled. Anonymous requests to the guest identity, administrator identity and administrator dashboard APIs returned HTTP 401. The browser audit passed at 390, 768 and 1440 CSS pixels. Private Netlify deploy and runtime logs were outside this run.

The combined candidate is waiting for approval before a push to `main`, which may trigger Netlify. After the push, match the public GitHub SHA with the deployed SHA in Netlify and repeat the read-only smoke checks. [Phase 11 report](PHASE_11_FINAL_REPORT.md)
