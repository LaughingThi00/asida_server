# Security

The baseline includes strict DTO validation, unknown-property rejection, body/multipart limits, Helmet, exact CORS, CSRF, Argon2id, hashed refresh tokens, structured-log redaction, webhook idempotency and payment reconciliation. Configure trusted proxies only for a known Cloudflare/reverse-proxy chain; do not consume arbitrary forwarded IP headers.

URL-fetching features must resolve DNS, reject loopback/private/link-local/metadata ranges, re-check redirects and limit response size. Uploads must validate magic bytes and ownership, reject SVG by default and never use filenames as object paths.
