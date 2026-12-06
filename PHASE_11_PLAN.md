# Phase 11 application audit plan

1. Preserve the Phase 10 candidate and the running development server. Record the Git baseline and take a read-only local database snapshot.
2. Exercise public navigation, responsive layouts, authentication, booking, counter payment, hotel enquiries and PDFs. Use isolated MongoDB databases for fixtures and write-based tests.
3. Reproduce defects, make focused changes and add regression coverage. Run lint, the Node and Chromium suites, the production verification build and local production smoke testing.
4. Compare the local database snapshot, check the deployed site with read-only requests, and audit candidate files, private file exclusions and generated browser assets.
5. Record measured results and remaining limitations. Obtain approval before committing, pushing to `main` or triggering a Netlify redeployment.

Public and synthetic evidence belongs in the ignored `artifacts/phase-11/` directory. Production inventories, accounts, providers and Atlas network access are outside the change scope.
