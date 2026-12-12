# Technical stack

The base uses Node 24 in the container and the Yarn version pinned in `package.json`. It uses NestJS 11, TypeScript 5.9, Mongoose 9 with the MongoDB 7.x driver, Fastify 5, ioredis 5, BullMQ 6, Vitest 4, Paddle SDK 3, and GCS SDK 8. See the manifest and lockfile for exact versions.

Dependencies are exact-pinned. Renovation must pass `yarn verify` and webhook/auth regression tests.
