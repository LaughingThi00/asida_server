# Authentication security

Mutations require an exact allowed Origin and matching CSRF double-submit token. CORS is exact and credentialed. Production cookies must be Secure, SameSite chosen for the actual domain topology, host-only when possible, and preferably use a valid `__Host-` prefix. OAuth requires state, PKCE where applicable, replay expiry and allowlisted return URLs.
