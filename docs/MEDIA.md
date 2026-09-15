# Media

The flow is browser → authenticated server stream → private GCS. Multipart limits bound upload bytes; the service verifies allowed MIME plus actual magic bytes for PNG, JPEG, WebP, PDF and MP4, and rejects active content/SVG. The original filename is metadata only and never participates in an object key. Reads authorize an opaque media ID and proxy bytes with `Accept-Ranges`, validated single ranges, `206`/`Content-Range`, private cache headers and stream backpressure.

Delete first marks the owned record `deletion_pending`, then performs a generation-aware object delete. A failure enqueues an idempotent BullMQ cleanup job with exponential retries and reports whether scheduling succeeded. Repeated DELETE requests may safely retry a pending deletion. Object keys never contain user filenames and are never returned to the browser.
