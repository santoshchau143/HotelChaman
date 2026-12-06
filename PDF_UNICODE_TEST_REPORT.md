# PDF Unicode test report

PDFKit embeds SIL Open Font License fonts from Tiro Devanagari Hindi and Noto Sans. The renderer groups grapheme clusters by script and lets PDFKit’s Fontkit integration shape complete text runs. It measures the shaped runs for wrapping and calculates row height from actual lines. Both fonts and their licenses are in `src/assets/receipt`.

| Verification | Status | Evidence |
| --- | --- | --- |
| Hindi, English and accented Latin | PASS | Synthetic names with conjuncts, pre-base vowels, accents and Ł were present in the generated and visually inspected pages. |
| Long name and A4 layout | PASS | The paid sample wrapped across three lines, preserved row spacing and stayed within margins on a single A4 page. |
| Logo, labels and currency | PASS | Both fixtures include the hotel logo, booking fields and rupee amount, with distinct unpaid and paid titles. |
| Access control | PASS | Browser and integration coverage preserves booking owner and administrator access restrictions. |
| Local production server | PASS | The Next.js trace included both fonts. Local production smoke downloaded an authenticated counter confirmation using a fixture verified through mock OTP delivery. |
| Netlify deployment and physical printing | NOT RUN | Local rendering and build artifact verification only. |

[Unpaid confirmation](artifacts/phase-5/pdf/unicode-confirmation.pdf) · [Paid receipt with a long name](artifacts/phase-5/pdf/unicode-paid-long-name.pdf)
