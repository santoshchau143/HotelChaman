# Local performance report

Six warm requests per route against the local development server on December 6, 2026. Response bytes were measured after reading each body. Results reflect local development and its particular database state.

| Endpoint | Median | Maximum | Response bytes | Cache header |
| --- | ---: | ---: | ---: | --- |
| Homepage | 733 ms | 867 ms | 69,822 | `no-store` |
| Room list | 34 ms | 49 ms | 7,610 | `private, no-store` |
| Date availability | 190 ms | 351 ms | 9,170 | `private, no-store` |

Reviewed the existing Next image delivery, DB connection reuse, indexed lookup paths, server pagination and private request caching behavior. Kept date-sensitive availability uncached and retained existing notification polling. The optimized build and production smoke passed locally. Production browser performance, bundle profiling, slow-query measurements with representative volume and external load testing remain NOT RUN.
