# UI and UX audit

| Finding | Action and evidence | Result |
| --- | --- | --- |
| Escape on mobile closed the menu but left focus outside the toggle | Restore toggle focus after Escape. Chromium asserted the focus target at 375 px. | PASS |
| Checkout could lose the request identity after the application response was interrupted | Save the in-progress request per signed-in account and checkout in session storage. Chromium recovered the same request from a refreshed sold-out view. | PASS |
| Admin bookings had no room-category filter | Added a category filter and booking snapshots with a fallback for older bookings. | PASS |
| PDF room category and room number shared a line and long values could crowd other rows | Split the fields and measure row heights. Inspected both actual browser downloads. | PASS |
| Genuine media coverage varies by room and service | Existing hotel images remain in use. Existing neutral fallbacks cover missing photos. | PARTIAL |

The browser reviewed the existing palette, typography, headings, spacing, forms, loading and empty states along the tested paths. The before-and-after menu screenshots and required screen captures are listed in [browser acceptance](MANUAL_ACCEPTANCE_TEST_REPORT.md). Obtain approved photographs for the missing room and service images. A formal WCAG audit and non-Chromium device checks remain open.
