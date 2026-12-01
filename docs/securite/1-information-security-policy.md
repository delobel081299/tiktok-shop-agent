# Information Security Policy

**Organisation:** MakeYourApp, publisher of ShopAgent
**Version:** 1.0 — effective 1 December 2026 — next review: December 2027 or after any significant change
**Owner:** the founder, acting as Security and Privacy Officer — contact@makeyourapp.eu

## 1. Purpose and scope

This policy sets the security rules for ShopAgent, a web application that helps brands manage their TikTok
Shop affiliate programme, and for every system, device and account used to build and run it. It applies to
everyone who works on ShopAgent. Today this is one person, the founder; any future employee or contractor
must accept this policy before receiving access.

## 2. Security programme

- The Security and Privacy Officer is responsible for this policy, the related policies listed below, and
  their annual review.
- Related documents: Access Control and Data Classification Policy, Incident Response Procedure, Data
  Protection Policy.
- Security requirements from partners (including the TikTok Shop Developer Terms of Service and its minimum
  security annex) are part of this programme.

## 3. Infrastructure and network protection

- Hosting: Railway, European Union region (Amsterdam, Netherlands). The application runs as isolated
  services (web, background worker) with a managed PostgreSQL database.
- Network segmentation: the database is reachable only from the application services over the hosting
  provider's private network. It has no public endpoint. Temporary public access, if ever needed for
  maintenance, must be opened for the shortest possible time and closed immediately afterwards.
- All public traffic is served over HTTPS (TLS 1.2 or higher), terminated by the hosting provider. Inbound
  webhooks from TikTok are authenticated with an HMAC-SHA256 signature before any processing.
- Protection against abuse: authentication endpoints are rate-limited; outgoing calls to TikTok go through a
  shared rate limiter that respects TikTok's limits.
- Separate environments: staging and production have separate databases and separate secrets. Staging uses
  simulated data only.

## 4. Endpoint security

- Company computers run an up-to-date operating system with active antivirus / anti-malware protection,
  full-disk encryption where the operating system supports it, and automatic screen lock.
- Production data is never copied to personal devices or removable media.

## 5. Daily security practices

- Multi-factor authentication is mandatory on every account that can reach code, infrastructure or partner
  data: source code hosting (GitHub), hosting (Railway), TikTok Shop Partner Center and the company e-mail.
- Passwords are unique, long and stored in a password manager; they are never shared.
- Screens are locked when unattended; no sensitive information is left visible or printed.
- Secrets (API keys, TikTok app secret, encryption keys) are stored only in the hosting provider's encrypted
  environment variables. They are never committed to the code repository, sent by e-mail or chat, or logged.

## 6. Secure development

- All changes go through version control. An automated pipeline runs type checks, the test suite (including
  a test that verifies one brand can never access another brand's data) and a production build before any
  deployment.
- Production deploys only from the main branch, after the automated checks pass.
- Every database query on brand data is scoped to the brand (organisation) by design.

## 7. Vulnerability and threat management

- Dependencies are kept up to date; GitHub security alerts for vulnerable dependencies are enabled on the
  repository and reviewed at least weekly.
- Critical vulnerabilities affecting ShopAgent are fixed or mitigated within 7 days, high within 30 days.
- Hosting provider and partner security notices (Railway, TikTok, other sub-processors) are followed and
  acted upon.
- Errors and unusual activity are monitored through application logs; any suspected incident follows the
  Incident Response Procedure.

## 8. Business continuity

- The application can be redeployed from version control at any time.
- Automated database backups and a tested restore procedure are required before the service is opened to
  pilot brands.

## 9. Compliance

Breaches of this policy are treated as security incidents. The policy is reviewed at least once a year and
after any incident or significant change to the product or infrastructure.
