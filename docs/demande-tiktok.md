# Dossier de demande d'accès TikTok Shop — à remplir par le propriétaire

Mode d'emploi : suivez la liste du §2 dans l'ordre. Les textes à coller sont en **anglais** (les formulaires
Partner Center sont en anglais). Le pourquoi de chaque étape et les sources sont dans
[acces-tiktok.md](./acces-tiktok.md). Statut au 1er décembre 2026.

> **À savoir avant de commencer.** La documentation TikTok dit encore que les API Affiliate (recherche de
> créateurs, invitations, messagerie, échantillons, commandes affiliées) ne sont « pas disponibles au
> Royaume-Uni ni dans l'UE ». D'autres pages laissent penser le contraire. L'inscription et le message du §5
> servent d'abord à obtenir cette réponse. Ne payez rien et ne promettez rien aux marques pilotes avant.

## 1. Qui fait quoi

| Qui | Quoi |
|---|---|
| **Vous seul** | Créer le compte Partner Center, fournir les documents de la société, signer les conditions, échanger avec TikTok, remplir les questionnaires, saisir App Key / App Secret / Service ID dans Railway, enregistrer la vidéo de démo |
| **Préparé ici** | Tous les textes de formulaire (§4), le message à TikTok (§5), le script de la vidéo (§4.10), les URL, l'inventaire des données ; ensuite le branchement du vrai client dans le code |
| **Dépend du nom de domaine** | Adresse e-mail professionnelle (conseillée), URL définitives de redirection et de webhook, URL de la politique de confidentialité sur la fiche publique. Rien de bloquant pour l'inscription : les URL `up.railway.app` remplissent les règles connues et restent modifiables |

## 2. Liste à cocher, dans l'ordre

### A. Avant l'inscription (≈ 1 h)

- [ ] **Choisir l'adresse e-mail** du compte Partner Center. Elle ne doit **jamais** avoir servi à un compte
      vendeur TikTok Shop (sinon TikTok vous classe « seller developer » et l'inscription ISV est refusée).
      Une adresse dédiée (ex. `partenaires@<domaine>` une fois le domaine acheté) est l'idéal ; une adresse
      dédiée sans domaine convient pour démarrer.
- [ ] Vérifier qu'aucun compte TikTok Shop vendeur n'existe déjà au nom de la société sur cette adresse.
- [ ] Rassembler les documents du §3 (PDF lisibles).
- [ ] Préparer le **PDF de présentation de la société** à partir du texte du §4.1.
- [ ] Préparer le logo ShopAgent (carré, PNG).

### B. Inscription (≈ 30 min, puis ~5 jours ouvrés de revue)

- [ ] Aller sur **https://partner.tiktokshop.com** (pas la version US) → créer le compte.
- [ ] Dans le *business guide* : **« For app developers (ISV) » → « Start Business »**.
- [ ] Région d'enregistrement : **France** (doit correspondre au Kbis). Marché cible : **France** uniquement
      (règle pour les partenaires locaux). Catégorie : **App developer > Customer Engagement > Affiliate**
      (valeur indiquée par le guide officiel des API Affiliate). Si « Affiliate » n'apparaît pas pour la
      France : capture d'écran de la liste proposée, c'est déjà une réponse sur l'UE.
- [ ] Téléverser les documents, accepter les conditions (lire au passage les « EU: TikTok Shop Developer
      Terms of Service », résumées dans acces-tiktok.md §8).
- [ ] Une fois le compte actif : ouvrir la documentation d'une API Affiliate (ex. « Search Creators in Creator
      Marketplace ») → rubrique **« View app categories »** → choisir région France / marché France. **Capture
      d'écran du résultat** : « aucun résultat » signifie « pas disponible sur ce marché ».

### C. Contact TikTok (dès l'inscription validée)

- [ ] Envoyer le **message du §5** via le support de Partner Center (ticket) et, si un interlocuteur est
      attribué (Partner Manager / Account Manager), directement à lui. Joindre les captures d'écran.
- [ ] Demander le **questionnaire de due diligence** (revue compliance & legal) si TikTok l'exige pour la France.
- [ ] Noter la date d'envoi ; relancer après 5 jours ouvrés.

**Décision à prendre selon la réponse** : si les API Affiliate sont fermées en France sans date, voir le plan B
dans acces-tiktok.md §11 avant d'aller plus loin.

### D. Création de l'application (si la réponse est positive ou s'il y a un programme bêta)

- [ ] **App & Service → Create app & service**, avec les valeurs du §4.3 et §4.4. La **catégorie de service
      n'est pas modifiable** : ne la choisissez qu'après la réponse de TikTok à la question 3 du §5.
- [ ] **Manage API** : cocher uniquement les scopes du §4.5 et coller la justification de chacun.
- [ ] Demander l'activation des API Affiliate (via le Partner Manager).
- [ ] Renseigner l'**URL de webhook** (Basic Information → Developing) et s'abonner aux événements 1, 6, 7,
      33 et 56.
- [ ] Copier **App Key**, **App Secret** et **Service ID** dans Railway → projet *shopagent* → **staging** →
      Shared Variables : `TIKTOK_APP_KEY`, `TIKTOK_APP_SECRET`, `TIKTOK_SERVICE_ID`, puis **Deploy**. Ne les
      envoyez jamais par chat ou e-mail ; ne touchez pas encore à `TIKTOK_CLIENT` (reste `mock`).
- [ ] Me prévenir : je branche et teste le vrai client (phase 2 du PLAN).

### E. Tests et revues (3 à 6 semaines selon TikTok)

- [ ] Obtenir une **boutique de test** (Development Shop) en France, ou à défaut l'accord d'une marque pilote
      pour autoriser l'app Custom.
- [ ] Compléter `src/lib/legal.ts` (raison sociale, siège, RCS, TVA, e-mails) : TikTok lit la politique de
      confidentialité pendant la revue.
- [ ] Remplir la fiche de revue (ARD) et le questionnaire sécurité/confidentialité avec les §4.6 à §4.9.
- [ ] Créer un **compte de test pour les relecteurs** de TikTok (voir §4.9) et le leur transmettre dans le
      formulaire, pas ailleurs.
- [ ] Enregistrer la vidéo de démo (§4.10) si elle est demandée, ou la joindre spontanément.

## 3. Documents à fournir

| Document | Demandé ? | Remarque |
|---|---|---|
| Extrait **Kbis** de moins de 3 mois | Oui, sous la forme « business certificate » [confirmé] ; « Kbis » est notre traduction [supposé] | Le nom et le numéro doivent être identiques à ce que vous saisissez |
| Pièce d'identité du dirigeant (« business owner ID ») | Oui sur la page des exigences partenaires [confirmé] ; applicabilité exacte aux ISV non confirmée | Passeport ou CNI, recto-verso |
| Présentation de la société en PDF | Oui (même page) | Texte prêt au §4.1 |
| Nom et logo du partenaire | Oui | « ShopAgent » ou le nom de la société |
| Bénéficiaires effectifs (UBO) | Seulement si TikTok le demande dans Partner Center [confirmé] | Préparer l'extrait du registre des bénéficiaires effectifs (INPI) |
| Numéro de TVA intracommunautaire | Non mentionné | À avoir sous la main |
| Justificatif d'adresse du siège | Non mentionné | À avoir sous la main |
| Questionnaire de due diligence | Au cas par cas en UE | Fourni par TikTok |

## 4. Textes prêts à coller

Remplacez les crochets `[…]` par vos informations. N'ajoutez rien que l'application ne fait pas réellement :
TikTok teste l'app et peut l'auditer.

### 4.1 Company introduction (PDF, ~1 page)

```text
[Company legal name] — ShopAgent

[Company legal name] is a French software company ([legal form], registered in [city], RCS [number],
VAT [number]) that publishes ShopAgent, a SaaS application for French brands selling on TikTok Shop.

What ShopAgent does
ShopAgent helps a brand's team run its TikTok Shop affiliate program from one place: find creators in the
TikTok Shop Creator Marketplace who fit each product, prioritise them with an explainable fit score, send
targeted collaboration invitations that the brand reviews and approves, follow up, track samples, content
and affiliate sales, and get a weekly summary with recommendations.

Customers
Small and mid-sized French brands that sell on TikTok Shop France. Each brand connects its own shop through
TikTok Shop authorization; ShopAgent acts on its behalf as a data processor.

Data and compliance
- Data comes only from the official TikTok Shop Open API, after the seller's authorization. No scraping,
  no browser automation.
- Hosted in the European Union (Railway, Amsterdam). Access tokens encrypted at rest (AES-256-GCM).
- Strict per-brand data isolation; GDPR export and deletion for each brand; creators not engaged by a brand
  are purged after 90 days.

Contact
[Name, role] — [email] — [phone]
[Postal address]
```

### 4.2 Partner name and short description

- **Partner / app name** : `ShopAgent`
- **Short description** :

```text
ShopAgent helps French brands find the right TikTok Shop creators, send targeted collaboration invitations,
follow up and track samples, content and affiliate sales.
```

### 4.3 App description (long)

```text
ShopAgent is an affiliate-management tool for brands selling on TikTok Shop France.

1. Connect: the seller authorizes ShopAgent; we read the shop's product catalog.
2. Discover: the brand searches the Creator Marketplace by category, followers, GMV and audience, and
   ShopAgent ranks creators for each product with a short, explained fit score.
3. Invite: the brand reviews and approves a personalised invitation; ShopAgent creates a target
   collaboration with the chosen products, commission and free-sample settings.
4. Follow up: ShopAgent reminds the brand of pending actions and can send a follow-up message to creators who
   have not replied, within TikTok's outreach quotas. Nothing is sent without the brand's approval.
5. Track: invitation status, sample applications (review and shipment), content and affiliate orders are
   shown in one pipeline; a weekly report suggests commission changes or follow-ups.

The interface is in French. ShopAgent only uses the official TikTok Shop Open API and respects TikTok's
quotas and rate limits.
```

### 4.4 Champs de l'application

| Champ | Valeur |
|---|---|
| App type | **Custom** pour les marques pilotes (pas de fiche publique, revue à 25 autorisations) ; passage en **Public** à l'ouverture commerciale [recommandation, à confirmer avec TikTok] |
| Service category | La catégorie Affiliate (« Customer Engagement > Affiliate ») **si** TikTok confirme qu'elle donne aussi accès au catalogue et aux commandes (question 3 du §5) |
| Market / seller type | France / local sellers |
| Redirect URL | `https://web-production-214b0f64.up.railway.app/api/tiktok/callback` |
| Webhook URL | `https://web-production-214b0f64.up.railway.app/api/webhooks/tiktok` |
| Website | `https://web-production-214b0f64.up.railway.app` |
| Privacy policy | `https://web-production-214b0f64.up.railway.app/confidentialite` |
| Terms of service | `https://web-production-214b0f64.up.railway.app/conditions` |
| Data processing agreement | `https://web-production-214b0f64.up.railway.app/sous-traitance` |

Avec un domaine : remplacer `web-production-214b0f64.up.railway.app` par `app.<domaine>` partout, dans
Partner Center **et** dans les variables Railway `APP_URL` / `BETTER_AUTH_URL`, le même jour. L'environnement
staging reste en mode simulé : une seule URL de redirection, celle de la production.

### 4.5 Justification de chaque scope (Manage API)

| Scope | Texte à coller |
|---|---|
| Shop Authorized Information | `Used to list the shops the seller authorized (shop id, name, region, cipher) so the brand can pick the shop to connect, and to manage our webhook subscriptions. Read at connection time and when the authorization changes.` |
| Product (read only, e.g. Product Basic) | `Used to read the seller's active products (title, category, price, stock, main image) so the brand can choose which products to promote and so creators can be matched to each product. Synced hourly; no product is created or modified.` |
| Read Creator Marketplace | `Used when the brand searches the Creator Marketplace for creators matching a product (category, follower range, GMV range, audience). We display public creator profile and performance data to the brand and compute a fit score. Creators the brand does not engage are deleted after 90 days.` |
| Read Seller Affiliate Collaboration | `Used to show the status of the brand's target collaborations, creator promotion details, sample applications and affiliate orders (GMV and commission per creator), and to read the weekly creator outreach quota so we never exceed it.` |
| Manage Seller Affiliate Collaboration | `Used only after the brand explicitly approves an action in ShopAgent: create or update a target collaboration (products, commission, free-sample settings, invitation message), remove a creator, approve or reject a sample application.` |
| Manage Affiliate Messages | `Used to send a follow-up message the brand has reviewed to a creator who was invited but has not replied, and to detect creator replies (new message webhook) so that no further follow-up is sent. Messages stay within TikTok's per-shop and per-creator quotas.` |

### 4.6 Data inventory (questionnaire sécurité / confidentialité)

| Data | Source | Purpose | Storage | Retention | Shared with |
|---|---|---|---|---|---|
| Shop id, name, region, cipher; OAuth access and refresh tokens | TikTok authorization | Call the API on the seller's behalf | PostgreSQL, EU (Amsterdam); tokens encrypted AES-256-GCM | Until the brand disconnects or deletes its account; tokens erased on deauthorization | No one |
| Products (title, category, price, stock, image URL) | Product API | Match creators to products, show the catalog | PostgreSQL, EU | Life of the account | Anthropic (title, category, price, description, target audience: to score fit and draft messages) |
| Creator public profile and performance (open id, username, nickname, avatar URL, bio, followers, GMV, units sold, engagement, aggregated audience: gender, age, country shares) | Creator Marketplace API | Search, fit score, invitation drafting | PostgreSQL, EU | 90 days if not engaged by the brand; otherwise life of the collaboration | Anthropic (username, bio, aggregated stats, to compute the score and draft the message) |
| Collaborations, invitation messages, sample applications, conversation status | Affiliate API + brand input | Pipeline and follow-ups | PostgreSQL, EU | Life of the account | Anthropic (message drafting) |
| Affiliate orders (order id, creator, product, quantity, GMV, commission) | Affiliate orders API | Sales and commission tracking, weekly report | PostgreSQL, EU | Life of the account | No one |
| Brand users (name, e-mail, hashed password) | Sign-up | Account and team management | PostgreSQL, EU | Life of the account | Resend (e-mail delivery, EU) |

No buyer personal data, no creator contact details, no payment data from TikTok are collected.

> Vérifiez avec moi avant d'envoyer : si l'API renvoie d'autres champs que nous décidons de stocker, cette
> table doit être mise à jour. La transmission de profils créateurs à Anthropic (États-Unis) est listée dans
> notre DPA ; elle fait l'objet de la question 8 du §5.

### 4.7 Data flow (texte pour le schéma)

```text
1. The seller clicks "Connect TikTok Shop" in ShopAgent and is redirected to TikTok's authorization page
   (services.tiktokshop.com). TikTok redirects back to our HTTPS callback with an authorization code.
2. Our server exchanges the code for tokens (auth.tiktok-shops.com), encrypts them and stores them in our
   EU PostgreSQL database.
3. Our server-side workers call open-api.tiktokglobalshop.com with signed requests, through a shared rate
   limiter, to read products, search creators, manage collaborations and read affiliate orders.
4. TikTok webhooks (HTTPS, HMAC-SHA256 verified) notify us of order changes, creator messages, sample status
   changes and deauthorization.
5. To compute fit scores and draft messages, a minimal creator/product summary is sent to Anthropic's API;
   results are stored in our database.
6. The brand's users access the data only through the authenticated web app; each brand only sees its own
   data. No TikTok data is sold, shared with other brands or used for our own purposes.
```

### 4.8 Security measures (ne cochez que ce qui est vrai le jour de l'envoi)

Vrai aujourd'hui dans le code :
- HTTPS everywhere (TLS terminated by the hosting provider).
- TikTok access/refresh tokens encrypted at rest with AES-256-GCM; secrets only in the host's environment
  variables, never in the code repository.
- Per-organization isolation enforced on every query and covered by an automated test.
- User passwords hashed; optional two-factor authentication and passkeys for brand users; rate limiting on
  authentication.
- EU hosting (Railway, Amsterdam); GDPR export and deletion per brand; 90-day purge of non-engaged creators.

À confirmer par vous avant de l'écrire : authentification à deux facteurs sur **vos** comptes d'administration
(GitHub, Railway, Partner Center), liste des personnes ayant accès à la production, sauvegardes (pas encore
actives : plan Hobby), test d'intrusion (aucun à ce jour), procédure d'incident (prévenir TikTok
« immédiatement » selon leurs conditions).

### 4.9 Compte de test pour les relecteurs TikTok

- Créer en production, au moment de la revue, un compte dédié (ex. `review@<domaine>`), avec une marque de
  test reliée à la boutique de test TikTok.
- Donner identifiants et parcours dans le champ prévu du formulaire de revue, **jamais** dans le dépôt.
- Parcours à indiquer : Connexion → Boutique → Créateurs (recherche + score) → Campagnes (nouvelle campagne,
  validation du message, envoi) → Pipeline → Tableau de bord.

### 4.10 Script de la vidéo de démo (3 minutes, écran + voix ou sous-titres anglais)

Tourné sur **staging** (mode simulé, données fictives) tant que l'API n'est pas ouverte ; à refaire sur la
boutique de test dès que possible. Annoncer clairement les données simulées.

| Temps | Écran | Texte (anglais) |
|---|---|---|
| 0:00-0:15 | Page d'accueil puis connexion | "ShopAgent helps French brands run their TikTok Shop affiliate program. This demo uses simulated data until API access is granted." |
| 0:15-0:35 | Boutique → « Connecter TikTok Shop » → écran d'autorisation → retour | "The seller connects the shop through TikTok's official authorization. We only receive the scopes listed in our app." |
| 0:35-1:05 | Créateurs → recherche par catégorie et abonnés → survol d'un score | "The brand searches the Creator Marketplace. Each creator gets a fit score with a short explanation based on category, sales, engagement and audience." |
| 1:05-1:45 | Campagnes → nouvelle campagne → produits, commission, échantillon → message proposé → validation | "The brand chooses products, commission and free-sample settings. A personalised invitation is drafted; nothing is sent until the brand approves it. ShopAgent then creates a target collaboration." |
| 1:45-2:20 | Pipeline : invité → accepté → échantillon → vidéo → ventes ; « Actions pour vous » | "Every collaboration is tracked: replies, sample applications, content and affiliate orders. Follow-ups respect TikTok's outreach quotas." |
| 2:20-2:45 | Tableau de bord, recommandations | "A weekly report summarises sales and commissions and suggests next steps." |
| 2:45-3:00 | Paramètres → export / suppression des données ; déconnexion de la boutique | "Brands can export or delete their data at any time, and disconnecting the shop revokes our access." |

## 5. Message à envoyer à TikTok (support Partner Center ou Partner Manager)

```text
Subject: ISV in France — review of Affiliate Seller scopes for our app ShopAgent

Hello,

We are [Company legal name], a French company registered in Partner Center as an app developer (ISV)
[Partner Center account e-mail / partner ID]. We are building ShopAgent, an affiliate-management app for
French brands selling on TikTok Shop France (creator discovery, target collaborations, follow-ups, sample
and affiliate-order tracking). Before creating our app we would like to confirm the following:

1. Scope review: our Custom app "ShopAgent" (category Creator collaborations, market France, local
   sellers, ID [app/service ID]) has requested Read Creator Marketplace, Read Seller Affiliate
   Collaboration, Manage Seller Affiliate Collaboration, Manage Affiliate Messages and Shop Authorized
   Information; they show "pending review". What do you need from us to approve them, and how long does it
   usually take? The Affiliate Seller API overview still says "Affiliate APIs are currently not available
   in the UK and EU markets": can you confirm these APIs work for sellers in France once approved?
2. Access: the documentation says Affiliate API access requires approval from an Account Manager or
   Partner Manager. Can you assign us a Partner Manager?
3. Catalog: product scopes are not offered in the Creator collaborations category. We also registered the
   Connector category; should we create a second Custom app there for Shop Authorized Information and
   read-only Product scopes, and can one seller authorize both apps?
4. App type: for a pilot with 2–3 French brands, do you recommend a Custom app first and converting it to a
   Public app later?
5. Reviews: for a French ISV, which reviews apply (compliance & legal due diligence, data security and
   privacy review, app review)? What does "Security review is waived if applying in line with local
   regulations" mean for us? Is a demo video required?
6. Documents: please confirm the documents required for a French company (Kbis company registration
   extract, ID of the legal representative, UBO information, VAT number?).
7. Testing: can we get a Development Shop / test seller account for France? Test accounts cannot invite
   real creators — how should we test target collaborations end to end?
8. Data: may an ISV send public creator profile data (username, bio, aggregated performance and audience
   statistics) to an AI sub-processor located in the US to compute a fit score for the brand, provided it is
   listed in our data processing agreement and not used for any other purpose?
9. Quotas: do the weekly creator outreach quota (per creator level) and the 200 invitations per day limit
   apply in France? What are the IM quotas per shop and per creator?
10. Versions: when do the legacy Affiliate API versions (202405/202406/202409/202412) stop working? Is
    "Generate Affiliate Product Promotion Link" (202405) still supported?
11. URLs: we do not have our final domain yet. Is a redirect and webhook URL on a hosting subdomain
    (*.up.railway.app, HTTPS) accepted, and can we change it later without breaking existing
    authorizations?

Thank you,
[Name, role]
[Company legal name] — [e-mail] — [phone]
```

## 6. Ce qui dépend du nom de domaine

| Élément | Sans domaine | Avec domaine |
|---|---|---|
| Inscription Partner Center | Possible (adresse e-mail dédiée) | Adresse e-mail professionnelle, plus crédible pour la due diligence |
| URL de redirection et de webhook | `web-production-214b0f64.up.railway.app` : conforme aux règles connues | `app.<domaine>` ; changer l'URL après connexion des marques est à éviter |
| Politique de confidentialité, fiche publique | Possible, mais nom technique dans l'URL | Recommandé avant la revue de l'app et le passage en Public |
| Resend (e-mails d'invitation de l'équipe, rapports) | Indisponible | Prérequis |

Recommandation : l'inscription et le message à TikTok peuvent partir **maintenant**, sans domaine. Prévoir le
domaine **avant la création de l'application** (étape D) si la réponse de TikTok est positive, pour ne
déclarer les URL qu'une fois.

## 7. Ce que je peux faire côté code sans accès

Propositions détaillées dans le résumé de session ; rien n'est fait sans votre accord.
