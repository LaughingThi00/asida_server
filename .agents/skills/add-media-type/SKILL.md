---
name: add-media-type
description: Extend private GCS media support with byte-signature validation, ownership, streaming, and lifecycle safety. Use when allowing another upload format or media purpose.
---

# Add Media Type

1. Read `../../../docs/MEDIA.md` and `GCS_BUCKET_SETUP.md`.
2. Add a conservative maximum size and a deterministic magic-byte validator. Do not trust extension or declared MIME type.
3. Reject active content unless there is a documented sanitizer and delivery isolation model; SVG remains forbidden by default.
4. Use random immutable object keys, a private bucket, checksum/generation metadata, and owner-scoped database lookups.
5. Stream upload/download; support only well-formed single byte ranges and correct 206/416 headers.
6. Make delete generation-aware. Persist cleanup-pending state and enqueue retry rather than losing the record on object-store failure.
7. Add valid, truncated, spoofed, oversized, unauthorized, range, and cleanup tests, then run `$security-review` and `$verify-changes`.
