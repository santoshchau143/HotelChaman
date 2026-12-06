# Cloud database security report

- Store the scoped application URI in ignored `.env.atlas.local`. Every cloud action verifies the privately configured cluster and existing username, the authenticated identity, and the exclusive database-scoped `readWrite` role before writing. Schema privilege failures are reported for review. The application's Netlify runtime will receive its production value as `MONGODB_URI` through the platform.
- The Atlas preflight requires an Atlas SRV URI with the exact database path, rejects insecure TLS options and avoids printing driver messages, hostnames or credentials.
- Local MongoDB remains the application default. Automated tests enforce an isolated loopback MongoDB URI.
- The live scoped role and workstation network path passed. The Atlas console remains the source for cluster restrictions and exact allowlist entries. Validate runtime access from the eventual host independently. Netlify Free does not provide a stable outbound IP allowlist. [Netlify Private Connectivity](https://docs.netlify.com/manage/security/private-connectivity/)
- Verify working candidates and Git history for secrets before staging. Keep admin bootstrap values, provider secrets and Playwright failure artifacts private. See the [final report](PHASE_7_FINAL_REPORT.md) for the scan outcome.
