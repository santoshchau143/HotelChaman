# Administrator setup report

The target is grand_hotel_chaman on port 27017. The login page is [localhost:3000/admin/login](http://localhost:3000/admin/login).

| Check | Expected | Phase 3 result |
| --- | --- | --- |
| Private file loading | .env, then .env.local, with process variables taking priority | PASS for the configured order. The named .env file was absent at initial inspection. |
| Reload saved local configuration | Accept .env.local without requiring .env | PASS. Node loaded the workspace's .env.local, with no inherited password override. |
| Private credential validation | Name, normalized email, canonical mobile and policy-compliant password | PASS. All four fields passed with values withheld. |
| Run bootstrap | Initialize the admin after successful preflight | PASS. npm run setup:admin created the first administrator. |
| Actual account and stored identity | One active admin with normalized identifiers and a bcrypt hash | PASS. The designated database contained exactly one administrator. Its stored bcrypt hash verified with cost 12 or higher. |
| Actual email login | Resolve to the bootstrapped account and reach the dashboard | PASS. Both the authenticated dashboard page and API returned HTTP 200. |
| Actual mobile login | Resolve to the same account and reach the dashboard | PASS. The account ID matched email login and both dashboard checks passed. |
| Incorrect password | Reject authentication without issuing a session | PASS. HTTP 401 with no session cookie. |
| Logout | Revoke the signed-out session | PASS for both login methods. The old session returned HTTP 401. |
| Repeat bootstrap | Preserve the existing account and credential hash | PASS. The command reported an initialized admin and the stored hash remained identical. |
| Ownership flags | Unset until actual verification | PASS. Both flags remained unset. Live delivery NOT RUN. |
| Local admin login page | Running on localhost | PASS. HTTP 200. Restart was unnecessary. |

Keep credentials in ignored private files. Clear any populated template fields before sharing the template. This report excludes credentials, hashes and cookies.

Phase 4 reverified the existing account after the four example-template fields were cleared. Private configuration validation, bcrypt verification, incorrect-password rejection, email and mobile access to the same administrator and logout revocation all passed. This check used the existing administrator at [localhost:3000/admin/login](http://localhost:3000/admin/login).
