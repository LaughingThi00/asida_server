---
name: add-auth-flow
description: Extend authentication while preserving cookie, CSRF, token-rotation, session, OAuth, and account-recovery guarantees. Use for login, identity, MFA, passkey, or recovery work.
---

# Add Auth Flow

1. Read `../../../docs/AUTH.md` and `AUTH_SECURITY.md`; write the threat and abuse cases before coding.
2. Keep access and opaque refresh tokens in HttpOnly host-only cookies. Enforce exact-origin double-submit CSRF on cookie-authenticated mutations.
3. Hash passwords with Argon2id and one-time tokens with SHA-256; store no recoverable token values.
4. Rotate refresh tokens atomically, retain bounded used-token hashes, and revoke the whole family on reuse.
5. Validate server-side session state for HTTP and WebSocket access. Revoke sessions after password/account changes.
6. For OAuth/OIDC, enforce state, PKCE, nonce, issuer, audience, expiry, JWKS signature, verified email, and allowlisted return paths.
7. Rate-limit by IP and normalized-account hash, audit sensitive outcomes without secrets, add negative-path tests, then run `$security-review` and `$verify-changes`.
