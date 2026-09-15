# Admin

Admin endpoints require authentication plus explicit capabilities such as `user.read`, `role.manage`, `payment.read`, `config.manage`, `audit.read`, and `system.health.read`. Secret configuration is masked. Access/config/report mutations require a reason where implemented and append an audit event with actor, action, target, and safe change summary.

Recent-auth/step-up checks are not implemented in this generic base and must be added before enabling high-impact actions such as refunds, impersonation, destructive media operations, or credential rotation. Queue health reports waiting, active, delayed, and failed counts without job payloads or secrets.
