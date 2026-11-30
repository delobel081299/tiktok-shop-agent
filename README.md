# ShopAgent

L'agent IA d'affiliation TikTok Shop pour les marques françaises : il trouve les bons créateurs, les invite
avec un message personnalisé, relance, suit les ventes et recommande chaque semaine où investir.

- Architecture, schéma de données et étapes : [PLAN.md](./PLAN.md)
- Accès à obtenir de TikTok : [docs/acces-tiktok.md](./docs/acces-tiktok.md)
- Comptes et clés à créer : [docs/comptes-a-creer.md](./docs/comptes-a-creer.md)
- Système de design : [DESIGN.md](./DESIGN.md). Skills de design pour les agents dans `.claude/skills/`
  (Impeccable, Make Interfaces Feel Better, app-screens) ; règles du dépôt dans [CLAUDE.md](./CLAUDE.md)

## Fonctionnalités

| Module | Où |
|---|---|
| Inscription e-mail (vérification, mot de passe oublié), Google / Microsoft / Apple, 2FA TOTP + codes de secours, passkeys, limitation de débit | `src/app/(auth)`, `src/server/auth` |
| Marques (organisations), équipe, rôles propriétaire / admin / membre, invitations | `/bienvenue`, `/equipe` |
| Connexion boutique TikTok Shop (OAuth), synchronisation du catalogue | `/boutique` |
| Découverte de créateurs + score IA par produit avec explication en français | `/createurs` |
| Campagnes d'invitations ciblées, messages IA personnalisés validés par la marque | `/campagnes` |
| Pipeline invité → accepté → échantillon → vidéo → ventes, relances automatiques | `/pipeline` |
| Tableau de bord ventes (GMV, commandes, commissions, créateurs, produits) | `/tableau-de-bord` |
| Recommandations hebdomadaires IA + rapport e-mail du lundi | `/recommandations` |
| RGPD : export JSON, suppression de la marque, purge des créateurs inactifs | `/parametres?onglet=donnees` |

Tout tourne **sans aucune clé externe** : client TikTok simulé (200 créateurs français fictifs), IA de repli
heuristique, e-mails visibles sur `/dev/emails`, tâches exécutées en ligne.

## Démarrage local

Prérequis : Node 22+, pnpm 10 (`corepack enable`), Docker (pour PostgreSQL).

```bash
pnpm install
```

```bash
cp .env.example .env
```

Générez les deux secrets et collez-les dans `.env` (`BETTER_AUTH_SECRET` et `ENCRYPTION_KEY`) :

```bash
openssl rand -base64 32
```

Lancez PostgreSQL (bases `shopagent` et `shopagent_test`) :

```bash
docker compose up -d postgres
```

Appliquez les migrations, puis chargez les données de démo :

```bash
pnpm db:migrate
```

```bash
pnpm db:seed
```

```bash
pnpm dev
```

Ouvrez http://localhost:3000 et connectez-vous avec **demo@shopagent.fr / ShopAgent-demo-2026**
(propriétaire) ou **julien@agence-demo.fr / ShopAgent-demo-2026** (admin).

### Parcours complet à partir de zéro

1. `/inscription` → l'e-mail de confirmation apparaît sur http://localhost:3000/dev/emails → cliquer le lien.
2. Créer la marque, puis **Équipe** → inviter un collègue (e-mail visible sur `/dev/emails`).
3. **Boutique** → « Connecter TikTok Shop » → écran d'autorisation simulé → choisir une boutique de démo.
4. **Créateurs** → « Rechercher sur TikTok Shop » → « Scorer avec l'IA » → survoler un score.
5. Sélectionner des créateurs → « Créer une campagne » → relire / modifier / valider les messages → Envoyer.
6. **Pipeline** → « Simuler le temps » (+3, +7 jours…) : acceptations, échantillons, vidéos, ventes et
   relances apparaissent. Ce bouton n'existe qu'avec une boutique de démo.
7. **Tableau de bord** et **Recommandations** → « Analyser maintenant ».

### Tâches de fond en local

Sans `TRIGGER_SECRET_KEY`, les tâches s'exécutent dans la requête. Pour les tâches planifiées (synchro horaire,
relances, rapport du lundi, purge RGPD, suivi des lots IA) :

```bash
pnpm worker
```

Avec Trigger.dev (clé de dev dans `.env`) :

```bash
pnpm trigger:dev
```

## Tests

```bash
pnpm test
```

Les tests d'intégration utilisent `DATABASE_URL_TEST` (base vidée à chaque lancement). Ils couvrent le scoring,
la machine à états du pipeline, les relances, les recommandations, le limiteur de débit, la signature TikTok,
le faux serveur TikTok et **l'isolation entre marques** (`tests/org-isolation.test.ts` : flux complet pour deux
marques, puis tentatives d'accès croisé sur chaque service).

```bash
pnpm typecheck
```

## Variables d'environnement

Voir [.env.example](./.env.example) (commenté) et [docs/comptes-a-creer.md](./docs/comptes-a-creer.md).
Minimum en production : `DATABASE_URL`, `APP_URL`, `BETTER_AUTH_URL`, `BETTER_AUTH_SECRET`, `ENCRYPTION_KEY`,
`RESEND_API_KEY`, `EMAIL_FROM`, `ANTHROPIC_API_KEY`.

| Variable | Rôle |
|---|---|
| `TIKTOK_CLIENT` | `mock` (défaut) ou `partner` |
| `ANTHROPIC_MODEL` | Modèle IA (défaut `claude-opus-5-5`) ; `ANTHROPIC_EFFORT` = `low` / `medium` / `high` |
| `AI_BATCH_THRESHOLD` | Au-delà, le scoring passe par l'API Batch (−50 %) |
| `TIKTOK_RATE_LIMIT_RPS` / `_BURST` | Débit sortant max par boutique (token bucket partagé) |

## Base de données

- Schéma : `src/server/db/schema/` (`auth.ts` généré par Better Auth, `app.ts` métier).
- Migrations versionnées dans `drizzle/` : modifier le schéma puis `pnpm db:generate --name <nom>`.
- Schéma Better Auth : après ajout d'un plugin, `pnpm auth:generate` puis `pnpm db:generate`.

## Déploiement

Deux images depuis un seul `Dockerfile` :

```bash
docker build --target web -t shopagent-web .
```

```bash
docker build --target worker -t shopagent-worker .
```

- **web** : Next.js standalone, port 3000, `GET /api/health` pour les sondes.
- **worker** : applique les migrations (`node dist/migrate.mjs`) puis lance les tâches planifiées. Inutile si
  Trigger.dev est utilisé (sauf pour les migrations : lancez alors `node dist/migrate.mjs` en « release
  command »).
- Les variables `NEXT_PUBLIC_*` sont figées au build : passez-les en `--build-arg`.

Tout en conteneurs, en local :

```bash
docker compose --profile app up --build
```

### Railway

1. Service PostgreSQL (région UE).
2. Service **web** : Dockerfile, target `web`, variables d'environnement, domaine.
3. Service **worker** : même dépôt, target `worker` (ou Trigger.dev, voir plus bas).
4. `APP_URL` et `BETTER_AUTH_URL` = URL publique du web.

### Clever Cloud

1. Add-on PostgreSQL (région Paris).
2. Clever Cloud construit le `Dockerfile` situé à la racine du dépôt. Pour séparer web et worker, le plus simple
   est de construire les deux images en CI (cibles `web` et `worker`) puis de les déployer, ou de créer deux
   fichiers à cible unique. Point à valider au moment du choix de l'hébergeur.

### Trigger.dev (recommandé en production)

```bash
pnpm trigger:deploy
```

Les tâches (`src/trigger/tasks.ts`) utilisent une file par marque (`concurrencyKey = organizationId`), des
reprises exponentielles et trois planifications : synchro horaire, rapport du lundi 7 h (Europe/Paris), purge
RGPD nocturne.

## Organisation du code

```
src/server/domain     logique pure testée (scoring, pipeline, recommandations, token bucket)
src/server/services   cas d'usage, TOUJOURS scopés par organisation (orgWhere)
src/server/tiktok     interface TikTokShopClient, mock, client Partner API, limiteur de débit
src/server/ai         SDK Anthropic, sorties structurées Zod, API Batch
src/prompts           tous les prompts IA
src/server/jobs       dispatch Trigger.dev / exécution en ligne
src/trigger           tâches Trigger.dev
src/worker            worker autonome
src/app               pages (UI 100 % français)
```

Règles : interface en français, code et commits en anglais ; aucune requête sur une table métier sans
`orgWhere()` ; jamais de scraping ni d'automatisation de navigateur côté TikTok.
