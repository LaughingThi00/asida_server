# Deployment

Build the multi-stage image and deploy behind Coolify/reverse proxy. Inject bootstrap secrets, use external TLS MongoDB/Redis, set exact CORS origins, HTTPS public URLs and secure cookie policy. Configure the proxy to preserve Socket.IO upgrades on `/socket.io/` (the application namespace is `/payments`) and to pass the Paddle request body unchanged. Health checks use `/health/live`; traffic admission uses `/health/ready`.

Set `TRUST_PROXY=false` or an explicit comma-separated trusted CIDR/IP list according to the real proxy chain. Numeric hop counts are rejected because they cannot verify the connecting proxy address. Configure Cloudflare to proxy HTTPS and WebSocket without caching API, authenticated, webhook or media responses. Public webhook URLs are `/api/v1/webhooks/pay2s` and `/api/v1/webhooks/paddle`.
