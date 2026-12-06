# Atlas connection report

| Check | Result | Evidence |
| --- | --- | --- |
| Private configuration | PASS | The ignored Atlas environment file is readable. The SRV URI matches the privately configured cluster, existing database user and explicit `grand_hotel_chaman` path. Local MongoDB still uses its loopback URI. |
| DNS, TLS and network access | PASS | The preflight used the workstation's configured Windows DNS servers for its Node process, resolved the Atlas SRV and node records, and completed certificate-verified TLS and an authenticated ping. The exact Atlas IP access list entries were outside the database check. |
| Existing authenticated identity | PASS | Atlas returned the approved user. The connection did not authenticate as an Atlas administrator. |
| Exclusive application permission | PASS | The sole authenticated role was `readWrite` on `grand_hotel_chaman`. The application read, write and schema actions were scoped to that database. |
| Initial freshness | PASS | The selected database had zero collections before initialization. Atlas advertised transaction support. |
| Authorized schema initialization | PASS | The scoped account initialized 13 collections, 34 declared indexes and the strict guest-phone validator. A repeat initialization and an independent schema check passed. No additional grants were required. |

The earlier default Node resolver returned `ECONNREFUSED`. The successful run used Windows-configured DNS servers in the preflight process only. [Atlas troubleshooting](https://www.mongodb.com/docs/atlas/troubleshoot-connection/)
