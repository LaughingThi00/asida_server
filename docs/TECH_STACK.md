# Technical stack

Resolved on 2026-09-14. Node 24 Active LTS and Yarn 4.9.2 are pinned. NestJS 11.2.3, TypeScript 5.9.3 and Mongoose 8.24.4 are selected as the newest mutually compatible production line; NestJS 12 and TypeScript 6/7 were intentionally rejected after peer-compatibility checks. Fastify 5, Redis through ioredis 5, BullMQ 6, Vitest 4, Paddle SDK 3.10.0 and GCS SDK 8 form the remaining platform.

Dependencies are exact-pinned. Renovation must pass `yarn verify` and webhook/auth regression tests.
