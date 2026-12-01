# Déploiement sur Railway

Cible : un projet Railway en **région UE (Amsterdam)**, deux environnements (`staging`, `production`), et
dans chacun trois services :

| Service | Source | Rôle |
|---|---|---|
| **Postgres** | Base de données Railway | Données de l'app |
| **web** | Ce dépôt, `Dockerfile` | Next.js (interface, API, OAuth, webhooks). Lance les migrations avant chaque déploiement |
| **worker** | Ce dépôt, `Dockerfile.worker` | Tâches planifiées (synchro, relances, rapport du lundi, purge RGPD). Inutile si vous passez sur Trigger.dev |

> Railway a déprécié les fichiers `railway.json` / `railway.toml` pour les nouveaux services : tout se règle
> dans le tableau de bord, comme décrit ci-dessous. Railway ne sait pas choisir une « cible » dans un
> Dockerfile : c'est pourquoi le web utilise `Dockerfile` (dernière étape = web) et le worker son propre fichier.

## 1. Créer le projet

1. Sur railway.com : **New Project → Deploy from GitHub repo** → choisir `tiktok-shop-agent`.
   Railway crée un premier service à partir du `Dockerfile` : renommez-le **web**.
   **L'app GitHub de Railway doit avoir accès au dépôt** (github.com/apps/railway-app). Sans elle, Railway
   déploie la branche par défaut du dépôt, sans déploiement automatique à chaque push, et refuse de
   choisir une autre branche (« no one in the project has access to it »).
2. Dans le projet : **New → Database → PostgreSQL**.
3. Région : dans **Settings → Regions** de chaque service (web, worker, Postgres), choisir
   **EU West (Amsterdam)** (`europe-west4-drams3a`).

## 2. Variables partagées

Dans **Project Settings → Shared Variables** (environnement `production`), ajoutez ces variables puis
partagez-les avec les services `web` et `worker`. Les secrets se génèrent avec :

```bash
openssl rand -base64 32
```

| Variable | Valeur |
|---|---|
| `DATABASE_URL` | `${{Postgres.DATABASE_URL}}` (référence Railway, réseau privé) |
| `APP_URL` | `https://<votre-domaine>` (le domaine du service web, voir § 4) |
| `BETTER_AUTH_URL` | identique à `APP_URL` |
| `BETTER_AUTH_SECRET` | secret généré (différent par environnement) |
| `ENCRYPTION_KEY` | secret généré. **À sauvegarder** : sans lui, les jetons TikTok stockés sont illisibles |
| `ANTHROPIC_API_KEY` | **votre clé Anthropic** (c'est ici qu'elle va en production) |
| `ANTHROPIC_MODEL` | `claude-opus-5-5` |
| `ANTHROPIC_EFFORT` | `medium` |
| `TIKTOK_CLIENT` | `mock` pendant la bêta, `partner` après l'accès TikTok |
| `RESEND_API_KEY`, `EMAIL_FROM` | clé Resend et expéditeur d'un domaine vérifié. **Sans clé, aucun e-mail ne part en production** (inscription impossible) |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | facultatif (bouton Google) |
| `PASSKEY_RP_ID` | votre domaine sans `https://` |
| `SENTRY_DSN`, `NEXT_PUBLIC_SENTRY_DSN` | facultatif |
| `NEXT_PUBLIC_POSTHOG_KEY` | facultatif |
| `TRIGGER_SECRET_KEY` | facultatif : si présent, les tâches partent sur Trigger.dev au lieu de s'exécuter dans la requête |

Les variables `NEXT_PUBLIC_*` sont figées **au build** : après les avoir changées, redéployez le service web.

## 3. Service web

Dans **web → Settings** :

| Réglage | Valeur |
|---|---|
| Builder | Dockerfile (détecté automatiquement, fichier `Dockerfile` à la racine) |
| **Pre-deploy command** | `node migrate.mjs` — applique les migrations avant chaque mise en ligne ; si elles échouent, le déploiement s'arrête et l'ancienne version reste en ligne |
| **Healthcheck path** | `/api/health` (vérifie aussi la connexion à la base) |
| Restart policy | On failure |
| Branche déployée | `main` en production (la branche de travail actuelle en staging) |
| Variable `PORT` | `3000`. Sinon Railway injecte `PORT=8080` : l'app écoute sur 8080, le domaine vise 3000 et renvoie 502 |

## 4. Domaine

1. **web → Settings → Networking → Generate Domain**, port cible **3000** (l'app écoute sur `PORT`,
   3000 par défaut).
2. Domaine personnalisé (ex. `app.shopagent.fr`) : **Custom Domain**, puis l'enregistrement CNAME indiqué
   chez votre registrar.
3. Mettez à jour `APP_URL`, `BETTER_AUTH_URL` et `PASSKEY_RP_ID`, puis redéployez.
4. Reportez l'URL dans les consoles externes :
   - Google OAuth : `https://<domaine>/api/auth/callback/google`
   - TikTok Partner Center (plus tard) : `https://<domaine>/api/tiktok/callback` et `https://<domaine>/api/webhooks/tiktok`

## 5. Service worker

1. **New → GitHub Repo** → le même dépôt → renommez le service **worker**.
2. Variable du service : `RAILWAY_DOCKERFILE_PATH=Dockerfile.worker`.
3. Pas de domaine, pas de health check. Restart policy : Always.
4. Il ne lance **pas** les migrations (c'est le pre-deploy du web) : déployez le web en premier la première fois.

Si vous utilisez Trigger.dev (`TRIGGER_SECRET_KEY` + `pnpm trigger:deploy`), supprimez ce service.

## 6. Environnement staging

1. **Environments → New Environment → Duplicate `production`** : `staging`. Railway duplique les services
   et crée une base séparée. **Vérifiez que le Postgres de staging a son volume** (monté sur
   `/var/lib/postgresql/data`, région Amsterdam) : la duplication ne le crée pas toujours, et le
   déploiement échoue alors avec « This service requires a volume ».
2. Changez dans `staging` : `APP_URL`, `BETTER_AUTH_URL`, `PASSKEY_RP_ID`, `BETTER_AUTH_SECRET`,
   `ENCRYPTION_KEY` (valeurs propres à staging), et la branche déployée.
3. Données de démo en staging. Le seed est inclus dans l'image du worker (`dist/seed.mjs`) et tourne
   dans Railway, par le réseau privé, sans ouvrir la base au public : dans **staging → worker → Settings →
   Custom Start Command**, mettez `sh -c "ANTHROPIC_API_KEY= node dist/seed.mjs && exec node dist/worker.mjs"`,
   déployez, attendez `✔ Demo ready` dans les logs, puis **videz la commande** et redéployez (sinon chaque
   redémarrage réinitialise les données de démo). `ANTHROPIC_API_KEY=` vide évite ~400 notations payantes.

   Depuis un poste, c'est aussi possible avec le **TCP Proxy** du Postgres staging (à refermer ensuite) :

```bash
DATABASE_URL="<DATABASE_PUBLIC_URL de staging>" ENCRYPTION_KEY="<ENCRYPTION_KEY de staging>" pnpm db:seed
```

   `ENCRYPTION_KEY` est indispensable : sans elle, le seed chiffre les jetons de la boutique de démo avec la
   clé de développement et l'app staging ne peut plus les lire.

> Une variable ajoutée dans le tableau de bord est d'abord « en attente » : elle ne s'applique qu'après
> le clic sur **Deploy** (bandeau en haut du projet).

Ne lancez jamais le seed en production : il crée des comptes de démo (le script refuse si
`RAILWAY_ENVIRONMENT_NAME=production`).

## 7. Après le premier déploiement

- [ ] `https://<domaine>/api/health` renvoie `{"ok":true}`
- [ ] Inscription : l'e-mail de vérification arrive (Resend)
- [ ] Création de marque, connexion de la boutique de démonstration, recherche et notation des créateurs
- [ ] Les logs du worker montrent `[worker] started`
- [ ] Sentry reçoit un événement de test (si configuré)
- [ ] Sauvegardes : activer les sauvegardes du service Postgres et tester une restauration en staging

## 8. CI

`.github/workflows/ci.yml` lance à chaque push : typecheck, tests (avec Postgres), build Next.js, bundle du
worker, puis la construction des deux images Docker. Railway peut attendre la CI avant de déployer
(**Settings → Wait for CI**).
