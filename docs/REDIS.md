# Redis

Use `rediss://`, ACL credentials and network restrictions. Keys are namespaced by app environment and always require a TTL unless they are Pub/Sub or BullMQ-managed keys. Redis supports cross-instance config invalidation, throttling and BullMQ; MongoDB remains authoritative. Mail and GCS-cleanup queues use deterministic job IDs, bounded attempts, exponential backoff, retained failed jobs, structured failure logs, and admin health counts. Readiness reports Redis failure.
