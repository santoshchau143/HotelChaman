# Phase 11 performance report

Chromium measured six public pages at 1440 CSS pixels. A separate client made three sequential requests each to rooms, services and settings and consumed each response body. All 18 measured API requests returned HTTP 200. Measurements include network and client overhead and describe a small sample from one location.

| Metric | Local development | Live Netlify |
| --- | --- | --- |
| Six page-load samples | 584–1,602 ms | 780–4,187 ms |
| Three samples each for rooms, services and settings | 30–244 ms | 537–2,809 ms |
| Homepage browser resource entries | 30 | 16 |

The live homepage and services page took about 3.8 and 4.2 seconds in this sample. The first room API request took 2.8 seconds and subsequent samples took about 0.55 seconds. No cold-start or provider attribution was measured. Development and live timings used different build modes and datasets.

**PARTIAL** · Read-only timing and browser asset checks completed. A focused repeat found no browser errors on the three local pages that logged errors during the original concurrent verification run. Database query plans, sustained load, memory trends and real-user performance were outside this measurement. Sanitized measurements are in `artifacts/phase-11/public-metrics.json`.
