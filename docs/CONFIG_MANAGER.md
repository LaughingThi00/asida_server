# Config Manager

Secret values are encrypted with AES-256-GCM using a key derived from the external master key. Each record stores ciphertext, nonce, authentication tag, key version and config version. Reads use a bounded in-process cache; updates publish a namespaced Redis invalidation message. Admin responses must call `mask()`.

Seed is allowlist-only and idempotent. `config:rotate-key` requires `OLD_CONFIG_MASTER_KEY`, the new `CONFIG_MASTER_KEY`, a prior database backup and a replica set; it decrypts and re-encrypts all secret rows inside one MongoDB transaction. Deploy the new key only after the transaction succeeds. Integrate KMS behind the same encryption boundary when required.
