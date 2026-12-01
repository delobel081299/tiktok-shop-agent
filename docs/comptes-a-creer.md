# Comptes et clés à créer

Toutes les valeurs vont dans les variables d'environnement (`.env` en local, secrets de la plateforme en
production). Ne jamais les committer.

| Service | Quoi créer | Variables | Notes |
|---|---|---|---|
| **Google** (connexion) | Google Cloud Console → projet → écran de consentement OAuth (externe) → identifiant « Application Web » | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | URI de redirection : `https://<domaine>/api/auth/callback/google` (+ `http://localhost:3000/...` en dev). Faire vérifier l'app pour lever l'écran « non validée ». |
| **Microsoft** (connexion) | Microsoft Entra ID → Inscriptions d'applications → « Comptes dans un annuaire organisationnel et comptes Microsoft personnels » → secret client | `MICROSOFT_CLIENT_ID`, `MICROSOFT_CLIENT_SECRET`, `MICROSOFT_TENANT_ID=common` | Redirection : `https://<domaine>/api/auth/callback/microsoft`. Le secret expire (24 mois max) : noter la date. |
| **Apple** (connexion) | Apple Developer Program (99 $/an) → Identifiers : App ID + **Services ID** → clé « Sign in with Apple » (.p8) → générer le client secret (JWT, 6 mois max) | `APPLE_CLIENT_ID` (Services ID), `APPLE_CLIENT_SECRET` (JWT), `APPLE_APP_BUNDLE_IDENTIFIER` | Domaine + URL de retour `https://<domaine>/api/auth/callback/apple` à déclarer. **HTTPS obligatoire** (ne marche pas sur localhost). Le JWT est à régénérer tous les 6 mois. |
| **Resend** (e-mails) | Compte → **domaine d'envoi vérifié** (SPF, DKIM, DMARC sur le DNS) → clé API « Sending access » | `RESEND_API_KEY`, `EMAIL_FROM` | Choisir la région UE (eu-west-1) pour les données. Ex. `EMAIL_FROM="ShopAgent <bonjour@shopagent.fr>"`. |
| **Trigger.dev** (tâches) | Compte → projet → clés `dev` et `prod` | `TRIGGER_SECRET_KEY`, `TRIGGER_PROJECT_REF` (+ `TRIGGER_API_URL` si auto-hébergé) | Déployer les tâches : `pnpm trigger:deploy`. Renseigner aussi les variables d'environnement de l'app dans le tableau de bord Trigger.dev (DATABASE_URL, ENCRYPTION_KEY, ANTHROPIC_API_KEY…). Auto-hébergement possible (Docker) si besoin de rester 100 % UE. |
| **Sentry** (erreurs) | Organisation en **région UE** (de.sentry.io) → projet Next.js → DSN + jeton d'auth (upload des source maps) | `SENTRY_DSN`, `NEXT_PUBLIC_SENTRY_DSN`, `SENTRY_ORG`, `SENTRY_PROJECT`, `SENTRY_AUTH_TOKEN` | Le DSN client est intégré au build (`--build-arg`). |
| **PostHog** (produit) | Compte en **région EU** (eu.posthog.com) → projet → clé publique | `NEXT_PUBLIC_POSTHOG_KEY`, `NEXT_PUBLIC_POSTHOG_HOST=https://eu.i.posthog.com` | Proxy `/ingest` déjà configuré (anti-bloqueurs). Ajouter un bandeau de consentement cookies avant la mise en production. |
| **Anthropic** (IA) | Console (platform.claude.com) → organisation → clé API → limites de dépenses | `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL` (défaut `claude-opus-5-5`), `ANTHROPIC_EFFORT` | Le scoring de masse passe par l'API Batch (−50 %). Fixer un plafond de dépense mensuel. Où la mettre : variables Railway en production ; variable d'environnement de l'environnement cloud Claude Code pour les tests (jamais dans un fichier commité). |
| **TikTok Shop Partner Center** | Voir [acces-tiktok.md](./acces-tiktok.md) et le dossier à remplir [demande-tiktok.md](./demande-tiktok.md) | `TIKTOK_APP_KEY`, `TIKTOK_APP_SECRET`, `TIKTOK_SERVICE_ID` | — |
| **Railway** (hébergement) | Compte + projet relié au dépôt GitHub, base PostgreSQL, région EU West (Amsterdam) | `DATABASE_URL`, `APP_URL`, `BETTER_AUTH_URL` | Voir [deploiement-railway.md](./deploiement-railway.md). |
| **Stripe** (plus tard) | Compte + produits 99 € / 149 € + Stripe Tax | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Emplacement prévu : `src/server/billing/`. |

Secrets à générer soi-même :

```bash
openssl rand -base64 32   # BETTER_AUTH_SECRET
```

```bash
openssl rand -base64 32   # ENCRYPTION_KEY (chiffrement des jetons TikTok) — à sauvegarder : sa perte rend les jetons illisibles
```
