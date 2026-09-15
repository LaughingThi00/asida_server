# Paddle

Required runtime keys are `PADDLE_API_KEY`, `PADDLE_WEBHOOK_SECRET`, `PADDLE_ENVIRONMENT`; web receives only the client token. Use a configured Paddle price ID. The webhook endpoint preserves the exact raw body and verifies `Paddle-Signature` through the official SDK before persisting and reconciling `transaction.completed`.

Create separate sandbox/live notification destinations and secrets. Subscribe to the transaction/subscription events the enabled product needs; never provision from Paddle.js success callbacks.
