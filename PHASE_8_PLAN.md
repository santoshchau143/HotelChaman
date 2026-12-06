# Phase 8 deployment plan

1. Confirm the Netlify Free team selected the approved GitHub repository and `main`. Review OpenNext and Node.js compatibility and retain the existing build configuration.
2. Prepare independent production secrets privately. Confirm the site slug, selected deploy context and environment variable setup in Netlify.
3. Verify the existing Atlas identity and schema read-only, record cloud inventory counts, and resolve the approved Netlify-to-Atlas network path.
4. Run the local regression suites and audit the candidate release, generated output and environment boundaries. Obtain approval for any Git update and for the first deployment.
5. After approval, deploy the reviewed commit and verify HTTPS, actual Netlify-to-Atlas connectivity, protected administration and public behavior. Record rollback steps and carry forward Phase 9 checks.
