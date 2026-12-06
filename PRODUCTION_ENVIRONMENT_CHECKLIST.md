# Production environment checklist

The ignored local integration file is `.env.netlify.local`. It contains the four production entries below, with independent random signing material. Transfer values privately to the selected Netlify project through its environment settings. Confirm the actual domain before deploying. The verified origin is `https://grandhotelchaman.netlify.app`.

| Variable | Configuration |
| --- | --- |
| `MONGODB_URI` | Approved Atlas SRV connection to `grand_hotel_chaman`, used by server functions with TLS and scoped access |
| `JWT_SECRET` | Private production session-signing secret, independent of local values |
| `OTP_SECRET` | Private production reset-grant secret, distinct from the JWT secret |
| `APP_URL` | Final HTTPS origin used by mutation origin checks |
| `NODE_VERSION` | Set Netlify build Node.js to 24 in its build settings or as a build variable |
| `NEXT_PUBLIC_WHATSAPP_NUMBER` | Optional and public. Add only an approved hotel number if needed. |
| Razorpay variables | Unset. Test Mode needs its own later approval, matching keys and a signed webhook secret. |
| Twilio Verify variables | Unset until SMS delivery is approved and configured. |
| Bootstrap and Atlas CLI variables | Keep local to provisioning. Exclude `ADMIN_*`, `ATLAS_EXPECTED_*`, and test configuration. |

Set production secrets only for the Production deploy context. Netlify Free applies variables across scopes, so rely on the Production context and server-only use for secrecy. Do not use a public variable prefix for secrets. Avoid importing preview values from development files. Keep provider secrets and signing values out of documentation, source control and build logs. [Netlify environment scopes and contexts](https://docs.netlify.com/build/environment-variables/overview/)
