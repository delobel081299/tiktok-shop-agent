# Incident Response Procedure

**Organisation:** MakeYourApp, publisher of ShopAgent
**Version:** 1.0 — effective 1 December 2026 — next review: December 2027
**Owner:** Security and Privacy Officer — contact@makeyourapp.eu

## 1. What counts as an incident

Any event that threatens the confidentiality, integrity or availability of ShopAgent or of the data it
processes, for example: leaked credentials or tokens, unauthorised access to an account or to the database,
one brand seeing another brand's data, data loss, malware on a work device, or abuse of TikTok data.

## 2. Roles and responsibilities

- **Incident lead:** the Security and Privacy Officer (the founder). They assess, contain, communicate and
  document every incident.
- **Reporting channel:** anyone (staff, brand, creator, partner, researcher) reports a suspected incident
  to contact@makeyourapp.eu. Reports are acknowledged within one business day.

## 3. Steps

1. **Detect and record** — open an incident record: time, source, systems and data involved.
2. **Contain** — immediately revoke or rotate exposed secrets (TikTok app secret, encryption keys, API
   keys), disable compromised accounts, and, where TikTok data may be compromised, disconnect from the TikTok
   Shop APIs as required by the TikTok Shop Developer Terms of Service.
3. **Assess** — determine which brands, shops and personal data are affected and the likely impact.
4. **Notify**
   - **TikTok Shop:** report any compromise or suspected compromise affecting TikTok Shop data or access
     immediately upon becoming aware of it, through Partner Center or the assigned TikTok contact.
   - **Affected brands (sellers):** without undue delay, and in any case within 24 hours of confirmation,
     with what happened, the data concerned, the measures taken and a contact point, so they can meet their
     own obligations.
   - **Supervisory authority (CNIL)** and **individuals:** where ShopAgent acts as controller, within 72
     hours when required by the GDPR; where it acts as processor, by assisting the brand, which is the
     controller.
5. **Eradicate and recover** — fix the cause, restore service and data, verify that the fix works.
6. **Review** — within two weeks, write a short post-incident review with lessons learned and update the
   policies and the code where needed.

## 4. Records

All incidents, including those that turn out to be false alarms, are recorded and kept for at least three
years.
