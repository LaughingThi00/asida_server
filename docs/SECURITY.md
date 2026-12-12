# Security

The baseline includes strict DTO validation, unknown-property rejection, body/multipart limits, Helmet, exact CORS, CSRF, Argon2id, hashed refresh tokens, structured-log redaction, webhook idempotency and payment reconciliation. Configure trusted proxies only for a known Cloudflare/reverse-proxy chain; do not consume arbitrary forwarded IP headers.

Signup, login, password reset requests, and contact submissions are protected by server-side Turnstile when enabled. The server checks Cloudflare's verdict, exact hostname, and expected action. It records only a short-lived token digest in Redis to reject reuse across replicas. Invalid challenges receive 403. Verification dependency failures receive 503. The application also applies atomic Redis request limits, with separate IP and account limits for login and password reset requests.

Traffic confidentiality relies on TLS and restricted network access. Config Manager encrypts its allowlisted secrets with AES-256-GCM using the external master key. Keep database records, queued email content, and backups protected through private access, least privilege, and storage encryption. See [Deployment](./DEPLOYMENT.md) for the edge and origin controls.

URL-fetching features must resolve DNS, reject loopback/private/link-local/metadata ranges, re-check redirects and limit response size. Uploads must validate magic bytes and ownership, reject SVG by default and never use filenames as object paths.
