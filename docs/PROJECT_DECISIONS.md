# Project Decisions

## Status

Confirmed by: product owner through the Dateu build request
Confirmed on: 2026-12-13
Open blockers: production domain, legal operator identity, provider production payload confirmation, and retention policy

## Project

- Product: Dateu, a B2C dating-introduction service connecting Vietnamese people with foreigners visiting or living in Vietnam.
- Primary market: Vietnam. Primary currency: VND.
- Public promise supplied by the product owner: “Dateu - Kết nối xuyên châu lục, thành công 100%.”
- The initial release is a focused application funnel plus an internal admin workspace, not a social network or public profile directory.

## UI and voice

- Mobile-first, extremely simple, flat, monochrome dark interface.
- Pure black canvas, white/gray type, no gradients, decorative color, visible card borders, rounded-card styling, or ornamental motion.
- Accessibility remains mandatory: visible focus, semantic controls, readable contrast, camera fallbacks, and 44px touch targets.

## Language and routing

- Vietnamese, English, and Simplified Chinese; Vietnamese is the default locale.
- Locale is selected with a first-party cookie and does not add locale prefixes to URLs.
- Public routes: `/`, `/apply`, and `/login`. Admin routes live under `/admin`.

## Auth and organizations

- Applicants do not create accounts. A random secret in an HttpOnly cookie resumes one private submission.
- Admins use the existing server-owned email/password session and role/permission system.
- Organizations, invitations, tenant roles, passkeys, and 2FA are disabled for this release.

## Payments and entitlements

- Pay2S bank-transfer QR only, as a one-time matching fee in VND.
- The fee is server-owned and editable by an authorized admin through encrypted Config Manager storage.
- Webhook authentication, idempotency, exact reference/amount/currency reconciliation, and durable settlement remain authoritative. Browser polling only observes status.
- Paddle, subscriptions, trials, credits, and action pricing are disabled for the Dateu applicant flow.

## Media and PWA

- Exactly three current camera captures are required. Accepted formats are JPEG, PNG, and WebP.
- Images are private GCS objects. The browser receives only authorized API proxy URLs, never bucket/object URLs.
- Replacing a slot deletes the prior owned asset through the established cleanup path.
- PWA installation, offline submission, Web Push, and background sync are disabled.

## Marketing, SEO, analytics, and legal

- Marketing scope is one landing page with the supplied tagline and a single application CTA.
- Only the landing page is indexable. Applicant, payment, login, and admin routes are private/noindex.
- No product analytics is required. Sentry may remain an operational integration when configured.
- Applicants must be at least 18 and explicitly accept a versioned consent covering Vietnamese law and prohibitions on prostitution, human trafficking, fraud, and other unlawful activity before checkout.
- Legal operator identity, final Terms/Privacy text, cookie notice, retention/deletion duration, and the evidentiary wording owner are deferred to the product owner before production launch.

## Admin and product features

- Admin overview: paid/new counts, status totals, matches, revenue, and current fee.
- Admin submission management: bounded search/filter/list, private photo/detail view, notes, approve/reject, and seen state.
- Admin matching: recommend compatible opposite-origin candidates, create a unique pair, and resend localized match emails.
- Payment receipt emails go to the applicant and configured support/admin mailbox. Match emails disclose the selected partner contact details to both parties.
- Public browsing, applicant chat, likes, feeds, self-service account settings, and marketing email are disabled.

## Deployment and external setup

- NestJS, MongoDB, Redis, private GCS, SMTP, and Pay2S remain separate server-owned integrations.
- Bootstrap-only environment values stay outside MongoDB. Allowlisted runtime provider settings are encrypted with AES-256-GCM by Config Manager.
- Production requires exact HTTPS origins, Secure cookies, a private GCS bucket, least-privilege IAM, Turnstile, SMTP, and a confirmed Pay2S webhook payload contract.

## Disabled base features

- Applicant signup/login, organizations, Paddle UI, subscriptions, credits, PWA/offline, Web Push, blog, changelog, public pricing, public profiles, and generic base dashboards.

## Deferred decisions

- Canonical production domain and support address owner.
- Legal entity, complete Terms/Privacy documents, retention/deletion schedule, and incident contact.
- Production Pay2S payload/signature fields beyond the reviewed bearer-token fixture.
- Production GCS lifecycle/soft-delete policy and deployment/rollback owner.
