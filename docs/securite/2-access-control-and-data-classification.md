# Access Control and Data Classification Policy

**Organisation:** MakeYourApp, publisher of ShopAgent
**Version:** 1.0 — effective 1 December 2026 — next review: December 2027
**Owner:** Security and Privacy Officer — contact@makeyourapp.eu

## 1. Access control principles

- Least privilege: each person and each system receives only the access needed for its task.
- Production access (hosting console, database, production secrets, TikTok Shop Partner Center) is limited
  to the founder. No other person has access today. Any new access is granted individually, with
  multi-factor authentication, and removed on the day it is no longer needed.
- Access rights are reviewed at least once a year and whenever someone joins or leaves.
- Shared accounts are not used.

## 2. Access inside the application

- Brand users sign in with a password (hashed, never stored in clear) or a passkey; two-factor
  authentication is available. Sessions expire automatically.
- Each brand (organisation) can only see its own data. This isolation is enforced on every database query
  and verified by an automated test on every change.
- Within a brand, roles (owner, admin, member) limit who can manage the team, connect the shop, send
  invitations or delete data.
- ShopAgent staff do not access a brand's data except to investigate a support request or an incident, and
  only to the extent necessary.

## 3. Data classification

| Class | Examples | Rules |
|---|---|---|
| **Secret** | TikTok access and refresh tokens, TikTok app secret, encryption keys, API keys | Encrypted at rest; stored only in the database (tokens, AES-256-GCM) or in the host's encrypted environment variables; never logged, displayed or shared |
| **Confidential** | Brand account data, shop and product data, collaborations, affiliate orders and commissions, messages to creators | Accessible only to the brand's users and to the application; encrypted in transit; stored in the EU |
| **Personal data** | Brand users' names and e-mails; creators' public profile and aggregated audience statistics obtained through the TikTok Shop API | Collected only for the purposes in the Data Protection Policy; minimal retention; no creator contact details or buyer data |
| **Public** | Marketing pages, legal pages | No restriction |

## 4. Encryption

- In transit: HTTPS (TLS 1.2 or higher) for all traffic between users, the application, TikTok and
  sub-processors.
- At rest: TikTok tokens are encrypted with AES-256-GCM using a key held only in the host's environment
  variables; the database and its storage are managed by the hosting provider in the EU; passwords are
  hashed.
