# Dateu server flow

Dateu accepts anonymous, resumable dating applications and exposes a permission-protected admin workflow. The submission secret exists only in the `dateu_sub` HttpOnly cookie; MongoDB stores its SHA-256 digest. Applicants never receive Mongo ObjectIds, GCS object keys, bucket URLs, payment credentials, or provider secrets.

## Public API sequence

1. `GET /api/v1/dating/meta` returns the server-owned fee, minimum age, and localized province catalog.
2. `POST /api/v1/dating/submissions` creates a draft after CSRF, rate-limit, and Turnstile checks and sets the guest cookie.
3. `PUT /api/v1/dating/me/photos/:slot` streams one of three allowed image slots through the server to private GCS. Reads use `GET /api/v1/dating/me/photos/:mediaId`; the API authorizes the cookie and proxies bytes with private cache headers.
4. `PUT /api/v1/dating/me/profile` validates identity, preferences, age, province, contact fields, and the 500-character introduction.
5. `POST /api/v1/dating/me/confirm` records the versioned legal consent and locks the payment step.
6. `POST /api/v1/dating/me/checkout` creates or reuses a live Pay2S VND order. `GET /api/v1/dating/me/payment/qr` proxies the generated VietQR image.
7. The browser polls `GET /api/v1/dating/me`. Only a persisted and reconciled Pay2S webhook changes the submission to `paid`.

The Pay2S webhook remains `POST /api/v1/webhooks/pay2s` with the Config Manager bearer token. It requires a stable transaction ID, inbound direction, a Dateu payment reference, and an exact amount/currency match. Duplicate delivery is idempotent; mismatches go to manual review.

## Admin

`/api/v1/admin/dating/*` requires the existing admin session plus `dating.read` or `dating.manage`. The module provides overview counts/revenue, bounded profile search, private photo/detail reads, audited approve/reject/note changes, candidate discovery, unique match creation, localized email resend, and matching-fee updates.

Create the first admin by setting `ADMIN_EMAIL` and a minimum 12-character `ADMIN_PASSWORD`, then running `yarn admin:create`. The script grants Dateu and existing operational permissions. The browser admin routes are `/admin`, `/admin/submissions`, `/admin/matches`, and `/admin/settings`.

## Configuration

Bootstrap-only settings remain in the deployment secret store: MongoDB, Redis, exact web/API origins, cookie policy, `CONFIG_MASTER_KEY`, `ACCESS_TOKEN_SECRET`, proxy policy, and Turnstile mode.

Runtime keys are allowlisted for Config Manager. Provider secrets such as `PAY2S_WEBHOOK_TOKEN`, `GCS_CREDENTIALS_JSON`, `SMTP_URL`, and `TURNSTILE_SECRET_KEY` are AES-256-GCM encrypted. `DATEU_MATCHING_FEE_VND` is a non-secret runtime setting and can be changed by an authorized admin with an audit reason. Seed with `yarn config:seed` after provisioning MongoDB and Redis.

Production still requires a confirmed Pay2S payload contract, private GCS IAM/lifecycle policy, SMTP delivery, exact HTTPS origins, Secure cookies, Turnstile, legal operator details, and a retention policy.
