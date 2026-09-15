# GCS bucket setup

Keep the bucket private, enable uniform bucket-level access, grant the runtime identity only required object permissions and use random immutable keys. Decide retention deliberately: soft delete, object versioning and retention policies can retain bytes after an API delete. Never disable legal retention automatically. For cost-oriented permanent deletion, operators must disable soft delete/versioning for a new reviewed bucket and document the decision.
