# Accès à TikTok Shop : ce qu'il faut obtenir, dans l'ordre

État au **1er décembre 2026**. Ce document remplace la première version, écrite sans avoir pu lire les pages
Partner Center. Le dossier prêt à remplir (liste à cocher, textes à coller, message à TikTok) est dans
[demande-tiktok.md](./demande-tiktok.md).

## 0. En bref

1. **Point bloquant à lever avant tout le reste.** La page officielle « Affiliate Seller API overview » dit :
   « *Affiliate APIs are currently not available in the UK and EU markets.* » [confirmé, page non datée].
   Or toute la valeur de ShopAgent (recherche de créateurs, invitations ciblées, messagerie, échantillons,
   commandes affiliées) repose sur ces API. D'autres sources officielles laissent penser que cette phrase est
   périmée (voir §2). **Seul TikTok peut trancher** : c'est la question n° 1 du message à envoyer.
2. Tout le reste est faisable : inscription comme développeur (ISV) sur `partner.tiktokshop.com`, création de
   l'application, API boutique, catalogue et commandes, webhooks.
3. Les API Affiliate sont **désactivées par défaut** et s'obtiennent sur **demande validée par un Account
   Manager ou un Partner Manager** TikTok [confirmé]. Sans interlocuteur chez TikTok, pas d'accès.
4. Il n'y a plus de sandbox générale depuis la version d'API 202309 : on teste avec des boutiques de test
   (« Development Shop ») ou avec une marque pilote réelle.
5. Un sous-domaine `*.up.railway.app` semble techniquement accepté (HTTPS, nom de domaine, pas de port) ; aucune
   exigence de domaine propre n'a été trouvée. Un domaine à soi reste préférable avant la revue (voir §6).

## 1. Méthode et niveau de confiance

Les pages `partner.tiktokshop.com/docv2/...` sont rendues en JavaScript : une lecture simple ne renvoie que le
titre. Elles n'ont **pas** été ouvertes avec un navigateur automatisé (règle du projet). Les informations
viennent de :

- l'**index des moteurs de recherche** qui contient le texte de ces pages (extraits proches du texte, pas
  relus sur la page vivante) ;
- une **spécification OpenAPI non officielle générée chaque jour depuis la documentation Partner Center**,
  version **2026.11.26** ([isaackogan/TikTok-Shop-Api-SDKs](https://github.com/isaackogan/TikTok-Shop-Api-SDKs),
  fichier `.openapi/tiktok-shop.openapi.json`, téléchargé le 1er décembre 2026). Chaque opération y porte l'URL
  de sa page officielle, ses scopes et ses codes d'erreur ; vérifié par sondage ;
- le SDK open source [EcomPHP/tiktokshop-php](https://github.com/EcomPHP/tiktokshop-php) (v2.6.0, 26 novembre) ;
- les **conditions UE**, lues directement (pages Seller University qui s'affichent sans compte) ;
- des guides d'intégrateurs (Apideck, Hookdeck, Deltologic…).

Légende utilisée partout :

| Marque | Signification |
|---|---|
| **[confirmé]** | Texte d'une page officielle TikTok (lu directement, ou extrait de l'index de recherche) |
| **[spec]** | Spécification OpenAPI générée depuis la doc officielle (2026.11.26) |
| **[rapporté]** | Source tierce (SDK, guide d'intégrateur, blog) |
| **[supposé]** | Déduction de notre part, à vérifier |

Ce qui **exige un compte** et n'a pas pu être lu : le contenu de la console Partner Center (liste réelle des
scopes et des catégories proposées à un ISV enregistré en France), les « TikTok Shop Affiliate (Creator
Collaboration) Developer onboarding & termination Rules » (seul le titre est indexé) et l'« App Scoring and
Tiering Policy » (critères non indexés).

## 2. Le point bloquant : les API Affiliate en France

| Indice | Sens | Source |
|---|---|---|
| « Affiliate APIs are currently not available in the UK and EU markets. » (même phrase sur l'overview Affiliate Creator) | Fermé en UE | [confirmé] [affiliate-seller-api-overview](https://partner.tiktokshop.com/docv2/page/affiliate-seller-api-overview), non daté |
| « If no results are shown, that API is not yet available for the selected region or market » (rubrique *View app categories* de chaque API) | Méthode de vérification dans la console | [confirmé] même page |
| Changelog affiliate 2025-2026 étiqueté « For All Markets » (quota de prospection 9 oct. 2026, échantillons 12 nov. 2026…) | Plutôt ouvert | [confirmé] [changelog](https://partner.tiktokshop.com/docv2/changelog) |
| Filtre de recherche de créateurs `OPTION_BRAND` : « not supported in DE, FR, IT, ES, IE, or JP » | L'endpoint tourne en France, seul ce filtre manque | [spec] *Get Creator Marketplace Advanced Search Filters* 202608 |
| Le déploiement des nouveaux quotas commence « in the US market » | Les nouveautés arrivent d'abord aux États-Unis | [confirmé] [vzfn7sdc](https://partner.tiktokshop.com/docv2/page/vzfn7sdc), 9 oct. 2026 |
| Aucun changelog n'annonce l'ouverture UE des API Affiliate | — | recherche du 1er déc. 2026 |
| Dans la console de MakeYourApp (ISV France, app Custom « Collaborations avec des créateurs », marché France / vendeurs locaux), « Gérer le champ d'application » propose 17 scopes dont les 4 scopes Affiliate vendeur et Shop Authorized Information, tous « En attente d'examen » | **Proposés pour la France** ; reste à les obtenir (examen TikTok) | Captures du propriétaire, 1er déc. 2026 |

**Conclusion** (mise à jour du 1er décembre 2026, après inscription) : la console **propose** les scopes
Affiliate vendeur à notre app française, ce qui contredit en pratique la phrase « pas disponible en UE ». Ce
n'est pas encore un accès : ils sont « En attente d'examen » et doivent être accordés par TikTok. À demander en premier au Partner Manager, et à vérifier dans la console dès
l'inscription (rubrique *View app categories* des API Affiliate pour la région « France / EU »).

Si la réponse est non, voir le plan B au §11.

## 3. Les étapes, dans l'ordre

### Étape 1 — Préparer l'identité de l'éditeur (le propriétaire, seul)

- **Entité juridique** : MakeYourApp (ou la société qui édite ShopAgent). La « registration region » doit
  correspondre au certificat d'immatriculation de la société [confirmé, developer-onboarding].
- **Adresse e-mail dédiée**, jamais utilisée pour un compte vendeur TikTok Shop : « *do not use the email
  associated with your TikTok Shop seller account. If you register with a Shop account email, the system will
  identify you as a seller and you can only register as a seller developer.* » Une autre page précise qu'un
  compte qui détient déjà un compte vendeur actif n'est pas éligible à l'inscription ISV [confirmé,
  [developer-onboarding](https://partner.tiktokshop.com/docv2/page/developer-onboarding),
  [seller-developer-onboarding-onepager](https://partner.tiktokshop.com/docv2/page/seller-developer-onboarding-onepager)].
- **Documents** (liste exacte pour un ISV français non publiée ; ce qui est connu) :
  - certificat d'immatriculation de la société (« business certificate ») et informations d'immatriculation
    [confirmé] → pour la France, un **extrait Kbis** récent [supposé] ;
  - raison sociale et numéro d'immatriculation identiques aux documents, **pièce d'identité du dirigeant**
    (« business owner ID »), nom et logo du partenaire, **présentation de la société en PDF** [confirmé, page
    des exigences « service partner », applicabilité exacte aux ISV non confirmée,
    [64f19887dc7f3e028d381064](https://partner.tiktokshop.com/docv2/page/64f19887dc7f3e028d381064)] ;
  - informations sur les **bénéficiaires effectifs** (UBO), si TikTok les demande (notification dans Partner
    Center) [confirmé, même page] ;
  - numéro de TVA, justificatif d'adresse : **non mentionnés** dans les sources, à prévoir quand même
    [supposé].

### Étape 2 — Compte Partner Center et inscription « App developer (ISV) »

- Console : **`partner.tiktokshop.com`** (« Global/ROW accounts »). `partner.us.tiktokshop.com` est réservé aux
  comptes US. Aucune console UE distincte n'a été trouvée [confirmé, developer-onboarding].
- Parcours : *business guide* → « **For app developers (ISV)** » → « **Start Business** » → région
  d'enregistrement (France), marché cible, catégorie d'activité → téléversement du certificat et des
  informations d'immatriculation [confirmé].
- « Local partners should choose only the local market as their target market » [confirmé,
  [64f19899cb677b0286e75d67](https://partner.tiktokshop.com/docv2/page/64f19899cb677b0286e75d67)] → marché
  cible : **France** (bloc « EU » : Allemagne, Italie, France, Espagne, Irlande dans le tableau des catégories).
- Catégorie à choisir à l'inscription : **App developer > Customer Engagement > Affiliate** [confirmé,
  [affiliate-integration](https://partner.tiktokshop.com/docv2/page/affiliate-integration)]. Le même guide prévoit
  ensuite **trois apps** : une app *Affiliate* **Public** (publication dans l'App Store), une app *Affiliate*
  **Custom** (tests) et une app *Connector* **Custom** « for obtaining necessary access to non-affiliate APIs »
  (boutique, catalogue, commandes) [confirmé].
- Pas d'Account Manager requis pour s'inscrire comme ISV : c'est un prérequis du parcours *seller developer*
  [confirmé pour le parcours vendeur ; supposé pour l'ISV]. En revanche il en faut un pour les API Affiliate.
- Délai de la revue d'inscription : « usually **5 business days** » [confirmé,
  [app-review-process](https://partner.tiktokshop.com/docv2/page/app-review-process)].

### Étape 3 — Obtenir un interlocuteur TikTok et lancer la revue de conformité

- Les API Affiliate : « *Affiliate API is inactive by default and the partner/ISV has to apply for access,
  which requires approval from your Account Manager or Partner Manager.* » [confirmé,
  [affiliate-integration](https://partner.tiktokshop.com/docv2/page/affiliate-integration)].
- Revue **compliance & legal** : « always required for US and UK partners », **au cas par cas** ailleurs, donc
  possible en UE ; elle se lance en demandant le **questionnaire de due diligence** à l'équipe *Partner
  Development & Management* du marché ; compter **3 semaines ou plus** [confirmé, developer-onboarding,
  [tts-developer-guide](https://partner.tiktokshop.com/docv2/page/tts-developer-guide)].
- Une page indique « For ISV: Security review is waived if applying in line with local regulations », sans
  définir l'expression [confirmé, onepager] → à faire préciser.
- C'est le moment d'envoyer le message de [demande-tiktok.md](./demande-tiktok.md) §5.

### Étape 4 — Créer l'application

Menu **App & Service → Create app & service** [rapporté, Apideck ; partiellement confirmé,
[create-your-app](https://partner.tiktokshop.com/docv2/page/create-your-app)] :

| Champ | Ce qu'on met | Remarque |
|---|---|---|
| Type | **Custom** pour les marques pilotes, **Public** ensuite | Custom = partagé par lien d'autorisation, non listé ; Public = listé dans l'App & Service Store, revue obligatoire avant publication. Une app Custom peut être convertie en Public [confirmé]. Une app Custom passe en revue si c'est un « Connector », si elle atteint **25 autorisations** ou sur demande ; en bêta, plafond de **10 boutiques par marché** (Public) et **25** (Custom) [confirmé, [publish-custom-app](https://partner.tiktokshop.com/docv2/page/publish-custom-app), app-review-process] |
| Catégorie de service | **App developer > Customer Engagement > Affiliate** | **Non modifiable** ; doit d'abord être ajoutée dans *My Account*. Une app ne peut utiliser que les scopes de sa catégorie [confirmé, affiliate-seller-api-overview] → les API hors affiliation (catalogue, commandes) passent par une app *Connector* Custom distincte [confirmé, affiliate-integration] |
| Nom, logo | « ShopAgent » + logo | — |
| Marché, type de vendeur | France, vendeurs locaux | Marchés ajoutables plus tard [rapporté] |
| Enable API + Redirect URL | `https://<hôte>/api/tiktok/callback` | Doit correspondre exactement, sans slash final ; modifiable après création [rapporté, Apideck] |
| Webhook URL (Basic Information → Developing) | `https://<hôte>/api/webhooks/tiktok` | HTTPS, nom de domaine (pas d'IP), pas de port, TLS 1.2+, certificat valide [confirmé, [configuration-guide](https://partner.tiktokshop.com/docv2/page/configuration-guide)] |

Identifiants [rapporté, Apideck] :
- **App Key** et **App Secret** : bloc *Credentials* de la section *Developing* ; « Manage app secret » pour
  afficher ou renouveler le secret (un nouveau secret met jusqu'à 10 minutes à fonctionner) ;
- **Service ID** : identifiant affiché dans l'en-tête de l'app, à côté du nom.
→ variables Railway `TIKTOK_APP_KEY`, `TIKTOK_APP_SECRET`, `TIKTOK_SERVICE_ID`.

### Étape 5 — Demander les scopes (Manage API)

Menu **App & Service → Manage → Manage API** ; les scopes sont des « packages » à identifiant numérique
[confirmé, affiliate-integration]. Scope manquant → erreur `105005` [spec]. Détail au §4.

### Étape 6 — Tester

- Une app non publiée ne se teste qu'avec des « *test seller accounts created in Development Shop (sandbox)* »,
  et le compte TikTok de test doit être de la même région que la boutique de test [confirmé,
  [test-your-app](https://partner.tiktokshop.com/docv2/page/test-your-app)].
- L'ancienne sandbox (`open-api-sandbox…`) ne fonctionne plus depuis la version 202309 [rapporté, EcomPHP
  v2.2.0] ; une FAQ la dirait limitée au Royaume-Uni et à l'Indonésie [rapporté,
  [openlinker#2882](https://github.com/openlinker-project/openlinker/issues/2882), 4 sept. 2026].
- Boutique de test **France** : disponibilité inconnue → à demander. À défaut : une marque pilote autorise
  l'app Custom.
- Les comptes de test ne peuvent pas inviter de vrais créateurs (« test account and non test account can not
  cross invite », erreur `16024004`) [spec] : le parcours d'invitation complet ne se teste qu'en réel.

### Étape 7 — Revues avant ouverture

| Revue | Contenu | Délai indiqué | Source |
|---|---|---|---|
| Inscription | Documents société | ~5 jours ouvrés | [confirmé] app-review-process |
| ARD / design | « review worksheet covering app scope, required APIs, data handling, testing evidence » (modèle par catégorie s'il existe) | 3-5 jours ouvrés | [confirmé] |
| App review | Test de l'app par TikTok, **identifiants de test** à fournir ; en cas de refus : corriger et resoumettre | 7-10 jours ouvrés | [confirmé] |
| Data security & privacy (DSPR) | Questionnaire : inventaire des données, schéma des flux, politique de confidentialité à jour (Q14), justification de chaque scope | ~2 semaines | [confirmé] [data-security-and-privacy-review](https://partner.tiktokshop.com/docv2/page/data-security-and-privacy-review) (questionnaire détaillé vu sur la version US) |
| Compliance & legal | Questionnaire de due diligence | 3 semaines et plus ; obligatoire US/UK, au cas par cas en UE | [confirmé] |
| Listing (app Public) | Fiche par langue | 7-10 jours ouvrés par marché | [confirmé] |

« *You cannot launch an app in the TikTok Shop App and Service Store until the required data security,
privacy, compliance, and legal review steps for the target market have been approved.* » [confirmé].
**Vidéo de démo** : aucune exigence trouvée pour TikTok Shop (celles qu'on trouve concernent
developers.tiktok.com, un autre produit). Nous en préparons une quand même (script dans demande-tiktok.md).
Causes de refus citées : réponses vagues ou incohérentes, inventaire des données ou schéma des flux absents,
scopes sans finalité claire [confirmé, page DSPR US].

Délai total réaliste [supposé] : 4 à 8 semaines entre l'inscription et le premier appel Affiliate réel, si
TikTok confirme l'ouverture en France.

### Étape 8 — Connexion des marques pilotes

- La marque autorise l'app via `https://services.tiktokshop.com/open/authorize?service_id=<SERVICE_ID>`
  (`services.us.tiktokshop.com` pour les États-Unis) [rapporté, Apideck, Fospha ; conforme au code].
- Échange du code et rafraîchissement : `https://auth.tiktok-shops.com/api/v2/token/get` et `/api/v2/token/refresh`,
  `grant_type=authorized_code` / `refresh_token` [rapporté, EcomPHP, Apideck ; conforme au code].
- Une autorisation peut couvrir plusieurs boutiques ; liste via `GET /authorization/202309/shops` (scope *Shop
  Authorized Information*) [spec].
- La marque retire l'accès depuis Seller Center (« Mes apps et services ») ; **aucune API de révocation côté
  app** n'existe dans la spec [spec, rapporté]. Webhook 6 reçu dans ce cas.

## 4. Scopes à demander pour ShopAgent

| Besoin | Scope (nom dans la console) | Clé | Endpoints utilisés |
|---|---|---|---|
| Connexion boutique, webhooks | Shop Authorized Information (ID 431812) | `seller.authorization.info` [console] | `GET /authorization/202309/shops`, `GET/PUT/DELETE /event/202309/webhooks` |
| Catalogue | Product Basic (lecture) [rapporté, nom exact à vérifier] | — | `POST /product/202502/products/search` |
| Découverte de créateurs | **Read Creator Marketplace** (ID 925572) | `seller.creator_marketplace.read` [console] | `POST /affiliate_seller/202608/marketplace_creators/search`, `…/search/filter`, `GET /affiliate_seller/202608/marketplace_creators/{creator_user_id}` |
| Suivi, commandes affiliées, quotas | **Read Seller Affiliate Collaboration** (ID 733764) | `seller.affiliate_collaboration.read` [console] | recherche/détail des collaborations, échantillons, commandes, quota |
| Invitations, échantillons, commission | **Manage Seller Affiliate Collaboration** (ID 890884) | `seller.affiliate_collaboration.write` [console] | création/modification/suppression des collaborations, revue des échantillons |
| Relances | **Manage Affiliate Messages** (ID 1897028) | `seller.affiliate_messages.write` [console] | conversations et messages |

[console] = vu dans « Gérer le champ d'application » de notre app le 1er décembre 2026. Les autres scopes
proposés (`creator.*` côté créateur, `partner.*` pour les agences TAP, Affiliate Information) ne servent pas à
ShopAgent : ne pas les activer. Le catalogue (Product) n'est pas proposé dans cette catégorie : il passe par
l'app *Connector*. Après l'ajout d'un scope, les boutiques déjà connectées doivent réautoriser l'app.

Identifiants numériques vus dans un guide plus ancien : 733764 (Read Seller Affiliate Collaborations), 890884
(Manage Seller Affiliate Collaboration), 434372 (Affiliate Information) [confirmé, affiliate-integration,
peut-être périmé]. Ne demander **que** ces scopes : la revue DSPR refuse les scopes sans finalité claire.

## 5. Endpoints à jour (spec 2026.11.26) et écarts avec notre code

Hôte : `https://open-api.tiktokglobalshop.com`. Toutes les routes Affiliate exigent `shop_cipher`.

| Fonction ShopAgent | Endpoint actuel | Dans `partner/client.ts` aujourd'hui |
|---|---|---|
| Boutiques autorisées | `GET /authorization/202309/shops` | identique |
| Catalogue | `POST /product/202502/products/search` | `202309` (ancienne version) |
| Recherche de créateurs | `POST /affiliate_seller/202608/marketplace_creators/search` (`page_size` 12 ou 20) | `202406`, champs de filtre inventés |
| Fiche créateur | `GET /affiliate_seller/202608/marketplace_creators/{creator_user_id}` | `202406` |
| Créer une collaboration ciblée | `POST /affiliate_seller/202508/target_collaborations` | `202405`, `creator_user_ids` au lieu de `creator_user_open_ids` |
| Détail / modification | `GET` / `PUT /affiliate_seller/202508/target_collaborations/{id}` (PUT : type STANDARD seulement) | `202409` |
| Recherche | `POST /affiliate_seller/202508/target_collaborations/search` (20/50/100) | non utilisé |
| Suppression | `DELETE /affiliate_seller/202409/target_collaborations/{id}` | non utilisé |
| Suivi par créateur | `POST /affiliate_seller/202608/target_collaborations/creator_promotion_details/query` | chemin inconnu (TODO) |
| Lien d'acceptation | `POST /affiliate_seller/202509/target_collaboration/{id}/link` (singulier) | non utilisé |
| Conflits | `POST /affiliate_seller/202605/target_collaborations/conflicts/check` et `/resolve` | non utilisé |
| Quota hebdo | `GET /affiliate_seller/202607/creator_outreach/quota` | non utilisé |
| Éligibilité (1-100 créateurs) | `POST /affiliate_seller/202610/creator_outreach/eligibility/check` | non utilisé |
| Historique de prospection | `POST /affiliate_seller/202608/creator_outreach/records/query` | non utilisé |
| Ouvrir une conversation | `POST /affiliate_seller/202508/conversations` (`creator_open_id`) | `202412`, `creator_user_id` |
| Envoyer un message | `POST /affiliate_seller/202412/conversations/{id}/messages` (`msg_type`, `content` = chaîne JSON) | identique |
| Lire une conversation | `GET /affiliate_seller/202412/conversation/{id}/messages` (singulier) | non utilisé |
| Échantillons | `POST /affiliate_seller/202508/sample_applications/search`, `POST /affiliate_seller/202507/sample_applications/{id}/review`, `POST /affiliate_seller/202409/sample_applications/{id}/fulfillments/search` | TODO |
| Commandes affiliées | `POST /affiliate_seller/202410/orders/search` (fenêtre ≤ 3 mois, `page_size` 1-100) | `202405` |
| Lien de promotion produit | `POST /affiliate_seller/202405/products/{id}/promotion_link/generate` : page officielle trouvée [confirmé], mais **absent de la spec 2026.11.26** (peut-être retiré) | `202405` |

Un avis « *For All Markets: Affiliate API — Legacy Versions and Endpoints Sunset* » existe (contenu non
indexé) [confirmé, titre seulement] : les versions 202405/202406/202409/202412 risquent de disparaître.

Faits utiles pour le produit [spec] :
- **Une collaboration ciblée = un seul message** pour tous les créateurs, **50 créateurs** et **100 produits**
  maximum par appel ; la commission est fixée **par produit** (`target_commission_rate`, de 100 à 8000, en
  centièmes de pour cent : 1 % à 80 %), pas par créateur. Une baisse de commission prend effet le lendemain à
  0 h si le produit est déjà dans la vitrine d'un créateur. → Un message ou une commission propre à un
  créateur impose une collaboration par créateur [supposé].
- Échantillons dans la collaboration : `free_sample_rule{has_free_sample, is_sample_approval_exempt,
  use_product_sample_setting}`, `sample_fulfillment_content_type` ; `preferred_content_type` est déprécié
  (changelog du 12 nov. 2026) [confirmé + spec].
- Messages : `TEXT` ≤ 2 000 caractères, `content = "{\"content\": \"…\"}"` ; aussi `PRODUCT_CARD`,
  `TARGET_COLLABORATION_CARD`, `FREE_SAMPLE_CARD`, `IMAGE`…
- Données créateur : identifiant **`creator_open_id`**, pseudo, avatar, abonnés, GMV (exact seulement si le
  créateur a autorisé son partage ; fourchettes réservées aux États-Unis), démographie des abonnés (âge, genre,
  localisation), niveau créateur, taux de publication, commission moyenne. Données sur 30 jours.
- Commandes affiliées : par SKU, `creator_username`, `content_type` (VIDEO/LIVE/SHOP…), `content_id`,
  `target_collaboration_id`, taux et montants de commission estimés et réels.
- Suivi par créateur dans une collaboration : par produit, `video_count`, `live_count`, `product_add_status`,
  `is_commission_effective` ; pas d'URL de vidéo.

## 6. Webhooks

| Type | Événement | Usage ShopAgent | Source |
|---|---|---|---|
| 1 | ORDER_STATUS_CHANGE | Resynchroniser les commandes | [spec] |
| 6 | SELLER_DEAUTHORIZATION | Marquer la boutique « révoquée », effacer les jetons | [spec] + EcomPHP |
| 7 | UPCOMING_AUTHORIZATION_EXPIRATION | Prévenir la marque (30 jours avant, puis chaque jour) | [spec] |
| 33 | NEW_MESSAGE_LISTENER | Réponse d'un créateur → arrêter les relances | [spec] |
| 56 | Sample Application Status Change | Avancer l'étape « échantillon » | [spec] |

Aucun webhook de commande **affiliée** : on interroge `orders/search` toutes les heures [supposé, aucun trouvé].
Signature : en-tête `Authorization` = hex minuscule de `HMAC-SHA256(app_secret, app_key + corps brut)`, sans
distinction de région [spec, [tts-webhooks-overview](https://partner.tiktokshop.com/docv2/page/tts-webhooks-overview) ;
EcomPHP] : c'est ce que fait déjà `verifyWebhookSignature`. Réponse 200 attendue en moins de 3 s ; nouvelles
tentatives après 2 min, 30 min, 3 h et 12 h [rapporté, Hookdeck].

**Sous-domaine Railway** : la seule exigence trouvée pour le webhook est « HTTPS, nom de domaine, pas de port
personnalisé, TLS 1.2+ » ; aucune exigence de domaine possédé ni de vérification de domaine pour l'URL de
redirection [confirmé pour les règles, recherche négative pour le reste]. `web-production-214b0f64.up.railway.app`
remplit ces conditions. Les deux URL restent modifiables après création. Un domaine à soi est quand même
conseillé **avant la revue** : la politique de confidentialité, les e-mails et la fiche de l'app doivent porter
le même nom, et changer l'URL de redirection après la connexion des marques casse leurs liens d'autorisation
en cours [supposé].

## 7. Quotas et limites de débit

- **Débit** : alloué dynamiquement par couple app × boutique, non publié et non consultable par API ; points de
  départ suggérés : lectures 3-10 req/s, écritures 1-3, écritures lourdes 0,2-1. Dépassement : **HTTP 429** et/ou
  code **`36009002`**, respecter `Retry-After` [rapporté, copie de la page
  [rate-limits](https://partner.tiktokshop.com/docv2/page/rate-limits) du 6 sept. 2026].
- **Plafond journalier Affiliate** : `45101004` « query quota reached (10000 request per day) » sur la recherche
  de créateurs, la fiche créateur et l'envoi de message [spec].
- **Quota hebdomadaire de prospection** : partagé entre l'API, les outils tiers et Seller Center pour une même
  boutique ; depuis le 9 octobre 2026, un pool **par niveau de créateur** (niveau du vendeur × niveau du
  créateur), déploiement progressif **aux États-Unis** à partir du 15 octobre ; renouvelé le dimanche ;
  dépassement → `16024049` (par niveau) ou `16024019` [confirmé, changelog
  [vzfn7sdc](https://partner.tiktokshop.com/docv2/page/vzfn7sdc) + [spec]]. Plafond quotidien : 200 invitations
  par 24 h selon Seller University, 1 000 selon d'autres sources [rapporté, contradictoire].
- **Messagerie** : quota par boutique (`16030002`), par créateur (`16030100`), condition de GMV affilié de la
  boutique (`16030003`/`16030101`), région créateur ≠ région vendeur (`16032001`) [spec].
- **Collaborations** : abonnés au-delà du plafond du niveau de la boutique (`16024021`), conflit créateur ×
  produit déjà invité (`16024022`), mots sensibles (`50001703`) [spec].
- Codes à reprendre automatiquement : `36009002` (débit), `36009003` (erreur interne), `36009007` (délai) [spec].
  Notre code reprend aujourd'hui `36009004` (paramètre invalide), `36009008` et `105005` (scope manquant) : à
  corriger.

## 8. Conditions à respecter

**« EU: TikTok Shop Developer Terms Of Service »**, contrat avec **TikTok Technology Limited** (Irlande), « Last
Updated: 27 November 2024 » [confirmé, lu directement :
[Seller University](https://seller-es.tiktok.com/university/essay?knowledge_id=4601207860463392&lang=en-GB)] :

- §2.4 : « web-scraping is strictly forbidden » ; §3.5(m) : pas de robot ni d'outil de collecte → règle du
  projet déjà en place.
- §2.7(b) : le développeur est **sous-traitant** (« processor ») de la marque utilisatrice → cohérent avec
  notre DPA (`/sous-traitance`).
- §2.7(c) : « You should not store End User or TikTok content data for longer than you need to » → purge des
  créateurs non engagés à 90 jours, déjà prévue.
- §2.7(g) : « *You agree not to aggregate or otherwise utilize End User data for Your own purposes.* » →
  **incompatible avec des benchmarks inter-marques** (phase 4) construits à partir des données de nos clientes,
  sauf accord de TikTok ; à faire valider avant de développer.
- §3.4(e) : en cas de compromission, se déconnecter et prévenir TikTok « immediately ».
- §3.6 : TikTok peut **auditer** l'éditeur et l'application, à distance ou sur place.
- §7 : à la résiliation, supprimer définitivement le contenu TikTok Shop et les informations confidentielles.
- Annexe A (sécurité minimale) : TLS, chiffrement « as necessary », MFA/SSO, tests d'intrusion « as
  appropriate », audits internes, revue annuelle des accès.

**« Global: TikTok Shop Partner Center Terms of Service »** (24 juin 2024) [confirmé,
[Seller University](https://seller-it.tiktok.com/university/essay?knowledge_id=4722472217970464)] : partenaires
de l'EEE contractent avec TikTok Technology Limited, droit anglais, arbitrage CCI à Dublin ; §3.8 accord écrit
de chaque abonné, suppression rapide des données inutiles, pas de revente ni d'usage pour soi.

**Sanctions** : système de points ; la résiliation retire l'app du Service Market, coupe tous les appels API et
peut interdire définitivement le retour [confirmé,
[6506bc5ede672602b7bc0efb](https://partner.tiktokshop.com/docv2/page/6506bc5ede672602b7bc0efb)].

Pas de conditions propres à la France trouvées, ni de DPA ou de clauses contractuelles types fournies par
TikTok.

## 9. Réponses aux 9 questions de la première version

| # | Question | Réponse | Statut |
|---|---|---|---|
| 1 | Les API Affiliate Seller sont-elles ouvertes en France ? | Contradiction : « not available in the UK and EU markets » (page non datée) contre changelogs « For All Markets » et un filtre noté « not supported in … FR » | **À demander** (priorité 1) |
| 2 | Hôte d'autorisation des vendeurs UE | `services.tiktokshop.com/open/authorize?service_id=…` ; jetons sur `auth.tiktok-shops.com` | Rapporté (guides d'intégrateurs, SDK), conforme au code |
| 3 | Messagerie (IM) en France, format, quotas | Endpoints et format connus (§5) ; quotas par boutique, par créateur, condition de GMV ; 10 000 appels/jour. Disponibilité France inconnue, valeurs des quotas non publiées | Partiel, **à demander** |
| 4 | Message par créateur ? max par appel ? commission d'un seul créateur ? | Un message par collaboration ; 50 créateurs et 100 produits par appel ; commission par produit (1-80 %), pas par créateur | Répondu [spec] |
| 5 | Données créateurs : audience, GMV, catégories | Démographie des abonnés (âge, genre, localisation), GMV exact seulement si le créateur l'autorise, niveau créateur ; liste des catégories via le filtre `category` (référentiel à récupérer) | Largement répondu [spec] |
| 6 | Quelle vidéo pour la collaboration ? | Compteurs vidéo/live par produit dans la collaboration ; `content_id` + `content_type` sur chaque commande affiliée ; pas d'URL de vidéo | Partiel [spec] |
| 7 | Limites de débit | Dynamiques, non publiées ; 429 / `36009002` ; 10 000 appels/jour sur plusieurs API Affiliate | Partiel [rapporté + spec] |
| 8 | Révocation par l'app (RGPD) | Aucune API trouvée ; la marque révoque dans Seller Center, nous supprimons les jetons et les données | Répondu par la négative, à confirmer |
| 9 | Signature des webhooks en UE | `HMAC-SHA256(app_secret, app_key + corps)` dans `Authorization`, sans distinction de région documentée | Répondu [spec + SDK] |

Questions nouvelles, à poser aussi (texte prêt dans demande-tiktok.md) : boutique de test France, catégorie
d'app qui couvre à la fois Affiliate et catalogue/commandes, quotas de prospection en UE, sort de l'endpoint de
lien de promotion, calendrier de fin des anciennes versions, signification de « Security review is waived ».

## 10. Ce qui est déjà prêt dans le code

- OAuth (URL d'autorisation, échange du code, rafraîchissement automatique, stockage chiffré des jetons).
- Signature HMAC-SHA256 des requêtes (testée) et vérification des webhooks : **conformes** à la doc.
- Limiteur de débit partagé (token bucket Postgres) et reprises exponentielles.
- Webhook avec désautorisation (type 6).
- Mappers de réponses : **à refaire** sur les noms de champs de la spec (voir les propositions dans le résumé
  de session et `TODO(api-access)` dans `src/server/tiktok/partner/client.ts`).

## 11. Plan B si les API Affiliate restent fermées en France

Sans les API Affiliate, ShopAgent ne peut ni chercher de créateurs, ni inviter, ni relancer par l'API. Le
scraping et l'automatisation de Seller Center sont **interdits** (conditions §2.4, règle du projet). Options à
arbitrer par le propriétaire, aucune n'est décidée :

1. **Attendre l'ouverture UE** en gardant le mode simulé pour les démonstrations, et demander à entrer dans un
   éventuel programme bêta.
2. **Mode assisté** : ShopAgent garde la notation IA, la rédaction des messages et le suivi, mais la marque
   envoie elle-même les invitations depuis Seller Center et saisit ou importe les créateurs (CSV) ; seules les
   API boutique/catalogue/commandes sont branchées. Valeur réduite, à valider avec les marques pilotes.
3. **Marché britannique** : même phrase « not available in the UK » ; aucune piste.
4. **Statut de partenaire affilié (TAP)** : TikTok a des API « Affiliate Partner » pour les agences ; même
   ambiguïté sur l'UE, et c'est un autre métier. À évoquer seulement si TikTok le propose.

## 12. Sources (consultées le 1er décembre 2026)

Officielles (TikTok) :
- Affiliate Seller API overview — https://partner.tiktokshop.com/docv2/page/affiliate-seller-api-overview (non daté)
- Affiliate API Solution Guide — https://partner.tiktokshop.com/docv2/page/affiliate-integration (non daté)
- Developer onboarding — https://partner.tiktokshop.com/docv2/page/developer-onboarding (non daté)
- TTS developer guide — https://partner.tiktokshop.com/docv2/page/tts-developer-guide (non daté)
- Seller developer onboarding one-pager — https://partner.tiktokshop.com/docv2/page/seller-developer-onboarding-onepager
- App review process — https://partner.tiktokshop.com/docv2/page/app-review-process
- Create your app — https://partner.tiktokshop.com/docv2/page/create-your-app ; Publish custom app — https://partner.tiktokshop.com/docv2/page/publish-custom-app ; Test your app — https://partner.tiktokshop.com/docv2/page/test-your-app
- Configuration guide (webhook) — https://partner.tiktokshop.com/docv2/page/configuration-guide
- Webhooks overview — https://partner.tiktokshop.com/docv2/page/tts-webhooks-overview
- Data security and privacy review — https://partner.tiktokshop.com/docv2/page/data-security-and-privacy-review
- Rate limits — https://partner.tiktokshop.com/docv2/page/rate-limits (copie du 6 sept. 2026)
- Changelog — https://partner.tiktokshop.com/docv2/changelog ; Creator Outreach Quota Rule Adjustment (9 oct. 2026) — https://partner.tiktokshop.com/docv2/page/vzfn7sdc ; Get Weekly Creator Outreach Quota — https://partner.tiktokshop.com/docv2/page/get-weekly-creator-outreach-quota-202607 ; affiliate orders `sku_name` (oct. 2026) — https://partner.tiktokshop.com/docv2/page/pcr7j9rd ; retrait de Creator Search Affiliate Trace Orders (15 août 2026) — https://partner.tiktokshop.com/docv2/page/si5r1bv3
- Violation management — https://partner.tiktokshop.com/docv2/page/6506bc5ede672602b7bc0efb
- EU: TikTok Shop Developer Terms Of Service (27 nov. 2024) — https://seller-es.tiktok.com/university/essay?knowledge_id=4601207860463392&lang=en-GB
- Global: TikTok Shop Partner Center Terms of Service (24 juin 2024) — https://seller-it.tiktok.com/university/essay?knowledge_id=4722472217970464

Tierces :
- Spécification OpenAPI générée depuis la doc, v2026.11.26 — https://github.com/isaackogan/TikTok-Shop-Api-SDKs
- EcomPHP/tiktokshop-php (v2.6.0 du 26 nov., v2.2.0 sandbox désactivée) — https://github.com/EcomPHP/tiktokshop-php
- Apideck, création d'app et configuration (non daté) — https://developers.apideck.com/apis/ecommerce/tiktok/configuration
- Hookdeck, webhooks TikTok Shop (non daté) — https://hookdeck.com/webhooks/platforms/guide-to-tiktok-shop-webhooks-features-and-best-practices
- Deltologic, guide d'intégration 2026 (10 nov. 2026) — https://www.deltologic.com/blog/tiktok-shop-api-integration-guide
- openlinker, issue sandbox et signature (4 sept. 2026) — https://github.com/openlinker-project/openlinker/issues/2882
