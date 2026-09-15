# Pay2S

Required Config Manager keys: `PAY2S_WEBHOOK_TOKEN`, `PAY2S_BANK_BIN`, `PAY2S_ACCOUNT_NUMBER`. Configure the provider webhook to `POST {API_URL}/api/v1/webhooks/pay2s` with the exact Bearer token. The handler accepts a single transaction or a `transactions` array, requires a stable transaction identifier, selects inbound transfers, extracts the application reference and reconciles exact VND amount. Invalid bearer/payloads receive 401/400; transient reconciliation failures receive a non-2xx response so delivery can be retried.

The checkout response exposes an authenticated API-owned QR URL. The server constructs the fixed VietQR image URL from configured bank data, amount, and immutable transfer code, then proxies a bounded image response. Bank details and amount are never accepted from the browser.

The reviewed references do not include authoritative public Pay2S API documentation. Therefore this base does not invent partner/access-key calls. Confirm the current payload field contract with Pay2S before enabling production and add signed fixture tests.
