# API contract

DTOs and controllers are the only API schema source. `corepack yarn openapi:generate` writes `openapi/openapi.json`; the sibling web repo generates its client types from that file. Public routes use URI versioning under `/api/v1`; health routes are unversioned. Swagger UI is `/docs` and the JSON document expected by `web` is `/api-json`. Error responses never contain stacks or provider internals.
