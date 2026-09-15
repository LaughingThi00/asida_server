# Environment

Bootstrap values are `NODE_ENV`, `APP_ENV`, `PORT`, `WEB_URL`, `API_URL`, `CORS_ORIGINS`, `MONGODB_URI`, `REDIS_URL`, `CONFIG_MASTER_KEY`, access/refresh signing secrets, cookie policy and trusted-proxy policy. They must remain in the deployment secret store.

The explicit Config Manager seed allowlist contains Pay2S, Paddle, GCS, Turnstile, mail and optional Sentry settings. `MONGODB_URI`, `REDIS_URL` and `CONFIG_MASTER_KEY` can never be seeded. Production requires HTTPS, secure cookies, 32+ character master/authentication secrets, and exact non-wildcard origins.

The sibling web app uses `NEXT_PUBLIC_APP_URL={WEB_URL}`, `NEXT_PUBLIC_API_URL={API_URL}/api/v1`, build-only `OPENAPI_SCHEMA_URL={API_URL}/api-json`, `OPENAPI_BASE_PATH=/api/v1`, `NEXT_PUBLIC_PADDLE_CLIENT_TOKEN`, `NEXT_PUBLIC_PADDLE_ENVIRONMENT`, and its public Turnstile site key. It does not receive webhook secrets, API keys, bank authority, GCS credentials, SMTP credentials, or signing secrets. Payment Socket.IO uses the origin portion of `API_URL` plus namespace `/payments`; no separate WebSocket authority URL is required. Keep local hostnames identical (`127.0.0.1` in both examples), because cookies, CORS, and trusted QR asset origins are exact.

Cross-repository switches must agree:

| Web                                     | Server                                                                                                    | Rule                                                                                                                                                              |
| --------------------------------------- | --------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_TURNSTILE_ENABLED=true`    | `TURNSTILE_MODE=enabled`, `TURNSTILE_SECRET_KEY`, `TURNSTILE_EXPECTED_HOSTNAMES`                          | Actions are exactly `signup`, `login`, `forgot_password`, and `contact`.                                                                                          |
| `NEXT_PUBLIC_GOOGLE_LOGIN_ENABLED=true` | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`                                                                | Register `{API_URL}/api/v1/auth/oauth/google/callback` at Google.                                                                                                 |
| Pay2S UI enabled                        | `payments` and `pay2s` feature flags plus `PAY2S_WEBHOOK_TOKEN`, `PAY2S_BANK_BIN`, `PAY2S_ACCOUNT_NUMBER` | Configure the provider webhook as `{API_URL}/api/v1/webhooks/pay2s` with `Authorization: Bearer <token>`. Pay2S prices must use VND minor units (1 unit = 1 VND). |
| Contact page enabled                    | `SUPPORT_EMAIL` and mail provider settings                                                                | Contact messages are queued by the server, never sent by the browser.                                                                                             |
