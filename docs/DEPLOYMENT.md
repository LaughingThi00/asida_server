# Deployment

Build the multi-stage image and run behind an HTTPS reverse proxy. The image includes compiled application files and dependencies. Inject secrets at runtime. Start from [`.env.example`](../.env.example) and run `yarn config:validate` with the deployment values. The image health check uses `/health/live`. Configure private traffic admission to use `/health/ready`. The docs UI and live OpenAPI endpoint are available only outside the production runtime. Generate the contract locally with `yarn openapi:generate`.

## Public exposure

- Route public DNS through a DDoS-protected edge. Use Cloudflare Tunnel or restrict the origin firewall to the approved proxy path and authenticate the origin connection. The API container port, health routes, MongoDB, Redis, and management ports should stay on private networks. [Cloudflare origin protection](https://developers.cloudflare.com/fundamentals/security/protect-your-origin-server/)
- Enforce HTTPS from the browser to the edge and verify TLS to the origin when crossing a network. When using Cloudflare TLS to a public reverse proxy, use Full (strict). Use authenticated TLS for managed MongoDB, Redis (`rediss://`), and SMTP. Keep database, Redis, and backup encryption enabled in their hosting platforms.
- Set `TRUST_PROXY=false` or list the actual proxy IPs or narrowly scoped CIDRs. At the ingress, overwrite client-supplied forwarding headers and preserve the client address through the trusted chain. Verify normal browser and provider traffic before changing the allowlist.
- Apply edge request and concurrency limits to auth, contact, health, uploads, and long-lived SSE/WebSocket paths. Keep network-level DDoS mitigation at the edge. Tune body limits and receive timeouts there to match the API's upload policy. Keep the edge or proxy streaming timeouts compatible with SSE and preserve Socket.IO upgrades on `/socket.io/`.
- Disable edge caching for API, webhook, authenticated, and media traffic. Keep query strings, cookies, authorization headers, and form bodies out of proxy access logs and monitoring. Use a verified origin and credentialed CORS for the web API.
- Preserve the Paddle request body byte-for-byte. Webhook routes `/api/v1/webhooks/pay2s` and `/api/v1/webhooks/paddle` require provider authentication. Keep them reachable from providers without applying interactive browser challenges.

## Verify before going public

Check that public HTTPS works and the raw origin address and database ports are inaccessible externally. Verify that the trusted proxy supplies the real client IP, private readiness works, production Swagger routes are absent, and browser auth and media responses have safe cookie and cache headers. Confirm all four Turnstile forms with the deployed widget, then verify the OAuth callback, provider webhooks, and realtime reconnects against the intended deployment.
