# ShopAgent — Plan technique

Agent IA d'affiliation TikTok Shop pour les marques françaises. Ce document décrit l'architecture,
le schéma de données et le découpage en étapes. Il est la référence pour les sessions suivantes.

## 1. Principes

- **Une seule porte vers TikTok** : toute communication passe par l'interface `TikTokShopClient`
  (`src/server/tiktok/types.ts`). Deux implémentations :
  - `MockTikTokShopClient` : faux serveur TikTok (200 créateurs français, produits, commandes,
    taux d'acceptation simulés ; un bouton « avancer le temps » décale l'historique pour la démo). C'est le client par défaut.
  - `PartnerApiTikTokShopClient` : OAuth Partner Center + appels Open API signés (HMAC-SHA256).
    Chaque endpoint incertain est marqué `TODO(api-access)`.
  - Sélection par `TIKTOK_CLIENT=mock|partner`. Aucun scraping, aucune automatisation de navigateur.
- **Isolation stricte par organisation** : chaque table métier porte `organization_id` (FK, `ON DELETE
  CASCADE`). Les services reçoivent un `OrgContext` (`orgId`, `userId`, `role`) et toutes les requêtes
  passent par des helpers qui ajoutent le filtre `organization_id`. Un test d'intégration vérifie qu'une
  marque ne voit jamais les données d'une autre.
- **Logique métier pure et testée** dans `src/server/domain/` (scoring heuristique, machine à états du
  pipeline, relances, règles de recommandation, token bucket). Les services orchestrent ; le domaine décide.
- **Tout tourne en local sans clé externe** : sans `ANTHROPIC_API_KEY` l'IA bascule sur un moteur
  heuristique + gabarits français ; sans `RESEND_API_KEY` les e-mails sont visibles dans `/dev/emails` ;
  sans `TRIGGER_SECRET_KEY` les tâches s'exécutent en ligne (et un worker Node autonome gère le planning).

## 2. Architecture

```
┌──────────────────────────┐        ┌────────────────────────────────┐
│  Web (Next.js App Router)│        │  Worker                        │
│  - UI Mantine (FR)       │        │  a) Trigger.dev v4 (prod)      │
│  - Server Actions        │──jobs─▶│     files par organisation,     │
│  - Better Auth /api/auth │        │     reprises, tâches planifiées │
│  - Routes OAuth TikTok   │        │  b) worker Node autonome        │
└────────────┬─────────────┘        │     (src/worker, sans Trigger) │
             │                      └───────────────┬────────────────┘
             │       services (src/server/services)  │
             ├───────────────────────────────────────┤
             ▼                                       ▼
   PostgreSQL (Drizzle)        TikTokShopClient ──▶ token bucket (Postgres) ──▶ API TikTok / Mock
                               IA (SDK Anthropic, sorties Zod, API Batch)
                               E-mails (Resend + React Email)
                               Suivi (Sentry, PostHog UE)
```

### Arborescence

```
src/
  app/                      # routes Next.js (UI en français)
    (auth)/                 # connexion, inscription, mot de passe, 2FA
    (app)/                  # zone connectée (AppShell)
      tableau-de-bord/ boutique/ createurs/ campagnes/ pipeline/
      recommandations/ equipe/ parametres/
    bienvenue/              # création de la marque (organisation)
    invitation/[id]/        # acceptation d'une invitation d'équipe
    api/auth/[...all]/      # Better Auth
    api/tiktok/callback/    # retour OAuth TikTok Shop
    api/export/             # export RGPD (JSON)
    dev/emails/             # boîte de réception de dev
  components/               # composants UI partagés
  prompts/                  # TOUS les prompts IA (versionnés)
  server/
    auth/                   # config Better Auth, contrôle d'accès, contexte org
    db/                     # schéma Drizzle, client, helpers org-scopés
    domain/                 # logique pure testée
    tiktok/                 # interface, mock, partner, limiteur de débit
    ai/                     # client Anthropic, scoring, messages, recommandations
    services/               # cas d'usage (toujours scopés organisation)
    jobs/                   # dispatch Trigger.dev / exécution en ligne
    email/                  # envoi + gabarits React Email
  trigger/                  # tâches Trigger.dev (fines enveloppes des services)
  worker/                   # worker autonome (planning sans Trigger.dev)
  theme.ts                  # thème Mantine (clair/sombre)
drizzle/                    # migrations SQL versionnées
scripts/seed.ts             # données de démo
tests/                      # tests Vitest (unitaires + intégration Postgres)
```

## 3. Schéma de base de données

Tables Better Auth (générées) : `user`, `session`, `account`, `verification`, `two_factor`, `passkey`,
`organization`, `member`, `invitation`, `rate_limit`.

Tables métier (toutes avec `organization_id` → `organization.id ON DELETE CASCADE`) :

| Table | Rôle | Colonnes clés |
|---|---|---|
| `organization_settings` | Réglages marque + emplacement Stripe | `weekly_report_enabled`, `brand_voice`, `default_commission_bps`, `plan`, `stripe_customer_id` (null), `stripe_subscription_id` (null) |
| `shop_connection` | Boutique TikTok connectée | `provider` (mock/partner), `external_shop_id`, `shop_cipher`, `region`, jetons **chiffrés AES-256-GCM**, expirations, `status`, `last_synced_at` |
| `product` | Catalogue synchronisé | `external_id`, `title`, `category`, `price_cents`, `image_url`, `stock`, `status` |
| `creator` | Cache des créateurs (données publiques API uniquement) | `external_id`, `handle`, `display_name`, `avatar_url`, `follower_count`, `categories[]`, `gmv_30d_cents`, `avg_views`, `engagement_bps`, `audience` (jsonb agrégé), `keywords[]`, `last_fetched_at` |
| `creator_score` | Score IA par (créateur, produit) | `score` 0–100, `explanation` (FR), `source` (ai/heuristic), `model` |
| `campaign` | Campagne d'invitations ciblées | `status`, `commission_bps`, `brief`, `tone`, `follow_up_after_days`, `max_follow_ups`, `ends_at`, `external_collaboration_id` |
| `campaign_product` | Produits d'une campagne | `campaign_id`, `product_id`, `commission_bps` |
| `collaboration` | Une ligne du pipeline (créateur × campagne) | `stage`, `message`, `message_status`, `commission_bps`, `external_invitation_id`, dates de chaque étape, `follow_up_count`, `next_follow_up_at`, `gmv_cents`, `orders_count`, `commission_cents`, `affiliate_link` |
| `collaboration_event` | Historique (changement d'étape, relance, note) | `type`, `from_stage`, `to_stage`, `payload` |
| `affiliate_order` | Commandes affiliées | `external_order_id`, `creator_id`, `product_id`, `collaboration_id`, `quantity`, `gmv_cents`, `commission_cents`, `ordered_at` |
| `recommendation` | Recommandations hebdo | `week_of`, `kind` (raise_commission/follow_up/stop), `title`, `rationale`, `suggested_commission_bps`, `status` |
| `ai_batch` | Suivi des lots API Batch | `anthropic_batch_id`, `kind`, `status`, `request_count`, `payload` |

Tables techniques : `rate_limit_bucket` (token bucket partagé entre processus), `mock_tt_invitation` (état du faux
serveur TikTok, uniquement en mode mock).

### Pipeline (machine à états)

```
draft ──▶ invited ──▶ accepted ──▶ sample_sent ──▶ video_posted ──▶ generating_sales
   │          │            │              │                │
   │          ├─▶ declined │              │                │
   │          └─▶ expired (pas de réponse après N relances)
   └──────────────────────────────── stopped (arrêt manuel ou recommandé) ◀── toute étape active
```
Relances automatiques : invité sans réponse (J+3, J+6 puis expiration), accepté sans échantillon
(rappel à la marque J+2), échantillon envoyé sans vidéo (relance créateur J+7, J+14).

## 4. IA

- SDK Anthropic direct, modèle via `ANTHROPIC_MODEL` (défaut `claude-opus-5-5`), sorties structurées
  validées par Zod (`messages.parse` + `zodOutputFormat`), repli serveur en cas de refus.
- Scoring : pré-score heuristique déterministe (catégorie, GMV, engagement, audience FR, mots-clés),
  puis l'IA affine le score et rédige une explication courte en français. Au-delà de 20 créateurs,
  passage par l'**API Batch** (−50 %) suivi par une tâche de polling.
- Messages d'invitation personnalisés (FR), validés par la marque avant envoi.
- Recommandations : règles déterministes (candidats) + IA pour la synthèse et la justification.
- Prompts centralisés dans `src/prompts/`.

## 5. Tâches et débit

- Trigger.dev v4 : une file par type de tâche, `concurrencyKey = organizationId` (une file par marque),
  reprises exponentielles, tâches planifiées (sync horaire, relances, rapport du lundi 7 h Europe/Paris,
  purge RGPD).
- Limiteur maison **token bucket** stocké dans Postgres (atomique, partagé entre web et workers), clé
  `app:shop:groupe-endpoint`. Le client Partner fait aussi des reprises sur 429/5xx avec backoff + jitter.

## 6. RGPD

- Créateurs : uniquement les données publiques renvoyées par l'API, audience agrégée, aucune donnée
  de contact. Purge des créateurs non engagés après 90 jours.
- Export complet des données d'une marque (JSON) et suppression définitive (cascade + révocation).
- Jetons TikTok chiffrés au repos. Aucun secret dans le dépôt.

## 7. Feuille de route

Le chemin critique est l'**accès aux API TikTok** (compte Partner Center, app UE, droits Affiliate) :
la demande se lance tout de suite, en parallèle du code (`docs/acces-tiktok.md`). Tout le reste avance
avec le client simulé.

### Phase 0 — Socle (terminé)

- [x] Socle : Next.js 16, TypeScript, Mantine 9, Drizzle, Vitest, `.env.example`
- [x] Schéma DB + Better Auth (e-mail, Google/Microsoft/Apple, 2FA, passkeys, organisations, rate limit)
- [x] Domaine pur testé (scoring, pipeline, relances, recommandations, token bucket)
- [x] `TikTokShopClient` : mock complet + squelette Partner API (`TODO(api-access)`)
- [x] Couche IA + prompts (repli heuristique sans clé)
- [x] Services scopés par organisation + test d'isolation, Trigger.dev, worker autonome
- [x] UI complète en français, refonte du design (`DESIGN.md`, skills dans `.claude/skills/`)
- [x] Seed de démo, Dockerfile web + worker, docker-compose, README

### Phase 1 — Bêta fermée en ligne (en cours)

Côté MakeYourApp, en parallèle :
- [ ] Demande d'accès TikTok Shop Partner Center (compte ISV, app UE/FR, package Affiliate)
- [ ] Comptes : Railway, Anthropic, Resend (domaine vérifié), Google OAuth, Sentry (UE), PostHog (EU), Trigger.dev

Code :
- [x] Images prêtes pour Railway (`Dockerfile` web + `migrate.mjs` autonome, `Dockerfile.worker`), guide `docs/deploiement-railway.md`
- [x] Déploiement Railway : services `web` + `worker` + PostgreSQL (région UE), migrations en pre-deploy
- [ ] Environnements staging et production, domaines, variables (fait sur `*.up.railway.app`, déploiement auto depuis `main` après la CI, clé Anthropic, staging avec données de démo ; reste : domaine personnalisé, Resend)
- [x] CI GitHub Actions : typecheck, tests (Postgres), build, bundle worker, images Docker
- [x] Parcours E2E Playwright dans la CI (`pnpm e2e` : inscription → marque → boutique → créateurs → campagne envoyée ; écrans de la marque de démo)
- [x] IA réelle : clé en place (production et staging), `pnpm ai:smoke` ; jeu d’évaluation de 20 cas (`evals/ai/`, `pnpm ai:eval`) : 36/40 scores dans la fourchette attendue, règles de rédaction 39-40/40 ; coût ≈ 5 € par marque et par mois en usage typique (`evals/ai/cout-par-marque.md`)
- [x] IA : audience majoritairement hors de France mieux pénalisée (heuristique + prompt `scoring-v2`) : évaluation 40/40 scores dans la fourchette
- [x] Événements PostHog clés du parcours : `signed_up`, `brand_created`, `shop_connected`, `creators_discovered`, `campaign_created`, `campaign_sent`, `collaboration_accepted`, `first_sale`, `recommendation_applied` (actifs dès que la clé PostHog existe)
- [x] Interface 100 % française : textes vides des tableaux (test de garde), inscription « Bêta fermée sur invitation »
- [ ] Trigger.dev en production (tâches planifiées), alertes Sentry : à faire avec les comptes, voir ci-dessous
- [ ] Pages légales : CGU, confidentialité, DPA (sous-traitance RGPD), mentions légales, bandeau cookies (pages et bandeau en place ; PostHog ne démarre qu’après accord. Reste : informations société dans `src/lib/legal.ts`, points marqués « à vérifier », relecture par un juriste)
- [ ] Sauvegardes Postgres et procédure de restauration testée

Fin de phase 1, en un seul bloc (décision du 1er décembre 2026 : on développe d’abord, on crée les comptes à la fin,
notamment parce qu’il n’y a pas encore de nom de domaine). Rien de ceci ne bloque le développement : sans clé, chaque
service est simplement désactivé. Les services Railway lisent déjà ces variables partagées : il suffit de les saisir
(Project Settings → Shared Variables, puis **Deploy**).

| À créer | Pour quoi | Variables Railway / action |
|---|---|---|
| Nom de domaine (ex. `shopagent.fr`) | Prérequis de Resend et de l’URL publique | Railway → web → Custom Domain `app.<domaine>` + CNAME ; puis `APP_URL`, `BETTER_AUTH_URL`, `PASSKEY_RP_ID` |
| Resend (domaine vérifié, région Irlande) | E-mails : vérification à l’inscription, invitations, rapport du lundi. **Indispensable** pour ouvrir la bêta | `RESEND_API_KEY`, `EMAIL_FROM` |
| Sentry (organisation en région UE) | Alertes sur les erreurs en production | `SENTRY_DSN` ; règles d’alerte dans Sentry |
| PostHog (EU Cloud) | Mesure d’usage de la bêta ; le bandeau cookies s’affiche dès que la clé existe | `NEXT_PUBLIC_POSTHOG_KEY` |
| Trigger.dev (facultatif au début) | Tâches longues en arrière-plan avec reprises ; utile avec la vraie API TikTok | `TRIGGER_SECRET_KEY`, `pnpm trigger:deploy`, puis retirer le service worker |
| Google Cloud OAuth (facultatif) | Bouton « Continuer avec Google » | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` ; URL de retour `https://<domaine>/api/auth/callback/google` |
| Railway Pro | Sauvegardes Postgres planifiées (refusées en Hobby) | Puis activer les sauvegardes et tester une restauration en staging |
| Informations société | Pages légales | Remplir `src/lib/legal.ts`, lever les « à vérifier », relecture par un juriste |

### Phase 2 — Vrai client TikTok (dès l'accès obtenu)

- [ ] Sandbox : tests de contrat sur réponses réelles, correction des mappers
- [ ] Correspondance catégories TikTok ↔ catégories ShopAgent
- [ ] Webhooks (commandes, désautorisation, messages, échantillons) + déduplication
- [ ] Limites de débit réelles dans le token bucket, codes d'erreur à reprendre
- [ ] Repli si la messagerie créateurs n'est pas ouverte en France (relances → tâches marque)
- [ ] Bascule `TIKTOK_CLIENT=partner` en staging, puis production avec 2–3 marques pilotes

### Phase 3 — Premiers clients payants

- [ ] Stripe : offres 99 € / 149 €, essai 14 jours, portail client, blocage après l'essai (`src/server/billing/`)
- [ ] Notifications e-mail : créateur qui accepte, première vente, actions en attente
- [ ] Suivi des échantillons de bout en bout (demande, expédition, réception)
- [ ] Notes et tags sur les créateurs, modèles de messages réutilisables, import/export CSV
- [ ] Row Level Security Postgres en seconde barrière d'isolation
- [ ] Passe finale de design sur les écrans stabilisés

### Phase 4 — Différenciation

- [ ] Pilote automatique avec garde-fous (relances et hausses de commission sous plafond fixé par la marque)
- [ ] Benchmarks par catégorie, prévision des ventes
- [ ] Ouverture à d'autres marchés UE (Allemagne, Italie, Espagne)
