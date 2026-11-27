# Ce qu'il faut obtenir de TikTok pour passer au vrai client

Aujourd'hui l'application tourne sur `MockTikTokShopClient`. Pour passer en `TIKTOK_CLIENT=partner`, voici
précisément ce qu'il faut obtenir. Chaque point incertain est marqué `TODO(api-access)` dans
`src/server/tiktok/partner/client.ts`.

> Sources : index public de la documentation TikTok Shop Partner Center (titres des pages), SDK open source
> EcomPHP/tiktokshop-php, documentation d'intégrateurs tiers. **Le contenu des pages Partner Center n'a pas pu
> être lu sans compte** : tout est à revérifier une fois l'accès obtenu.

## 1. Compte et application

1. **Compte développeur TikTok Shop Partner Center** (partner.tiktokshop.com) en tant qu'**ISV / App
   Developer**, avec l'entité MakeYourApp (Kbis, TVA, adresse UE).
2. **Création d'une application** ciblant le **marché UE / France** (vérifier s'il faut une app distincte par
   région : US et UE/UK ont des conditions séparées, cf. « EU-UK TikTok Shop Developer Terms of Service » et
   « Terms and Policies (France) »).
3. Récupérer : **App Key**, **App Secret**, **Service ID** → `TIKTOK_APP_KEY`, `TIKTOK_APP_SECRET`,
   `TIKTOK_SERVICE_ID`.
4. Déclarer l'URL de redirection OAuth : `https://<domaine>/api/tiktok/callback`.
5. Déclarer l'URL de webhook : `https://<domaine>/api/webhooks/tiktok`.
6. **Revue de l'application** (« App review », « App Scoring and Tiering ») : préparer une vidéo de démo, la
   politique de confidentialité, la description des données utilisées. Le mode mock sert de démo.
7. Accès **sandbox** (`open-api-sandbox.tiktokglobalshop.com`) avec une boutique de test FR si disponible.

## 2. Autorisations (packages de scopes) à demander

| Besoin ShopAgent | Package / scope à demander | Endpoints utilisés |
|---|---|---|
| Connexion boutique | Authorization | `GET /authorization/202309/shops` |
| Catalogue | Product (lecture) | `POST /product/202309/products/search`, `GET /product/202309/products/{id}` |
| Découverte créateurs | **Affiliate Seller** — marketplace creators | `POST /affiliate_seller/202406/marketplace_creators/search`, `GET /affiliate_seller/202406/marketplace_creators/{id}` |
| Invitations ciblées | **Affiliate Seller** — target collaborations | `POST /affiliate_seller/202405/target_collaborations`, `GET/PUT/DELETE /affiliate_seller/202409/target_collaborations/{id}`, `POST /affiliate_seller/202409/target_collaborations/search` |
| Suivi par créateur | **Affiliate Seller** — « Query Creator Promotion Details in Target Collaboration » | chemin/version inconnus |
| Liens d'affiliation | **Affiliate Seller** | `POST /affiliate_seller/202405/products/{id}/promotion_link/generate` |
| Commandes affiliées | **Affiliate Seller** — orders | `POST /affiliate_seller/202405/orders/search` (pas de webhook : polling horaire) |
| Échantillons | **Affiliate Seller** — sample applications | `POST /affiliate_seller/202409/sample_applications/search`, `.../{id}/review`, `.../{id}/fulfillments/search` |
| Relances créateurs | **Affiliate Seller — IM (messagerie)** | `POST /affiliate_seller/202412/conversations`, `POST /affiliate_seller/202412/conversations/{id}/messages` |
| Webhooks | Event subscription | types 1 (commande), 6 (désautorisation), 7 (expiration autorisation), 33 (message affilié), 56 (statut échantillon) |

Le package Affiliate semble **soumis à validation séparée** (« TikTok Shop Affiliate (Creator Collaboration)
Developer onboarding & termination Rules ») : prévoir une demande dédiée.

## 3. Questions à poser à TikTok (support Partner Center / account manager)

1. Les **API Affiliate Seller sont-elles ouvertes aux boutiques France** ? Les changelogs 2026 indiquent « For
   All Markets », à confirmer pour FR.
2. Hôte d'autorisation des vendeurs UE : `services.tiktokshop.com` ?
3. **Messagerie créateurs (IM 202412)** : disponible en FR ? Format du message texte ? Quotas
   (« Creator Outreach Quota », « Weekly Creator Outreach Records ») ?
4. **Target collaboration** : message personnalisé **par créateur** possible, ou un seul message par
   collaboration ? Nombre max de créateurs par appel ? Changer la commission d'**un seul** créateur ?
5. Données disponibles sur les créateurs : **démographie d'audience** (genre, âge, pays) agrégée ? GMV ?
   Catégories (liste des `category_id`) ?
6. Peut-on savoir **quelle vidéo** un créateur a publiée pour la collaboration (contenu lié) ?
7. **Limites de débit** exactes par app / boutique / endpoint et codes d'erreur de dépassement.
8. Endpoint de **révocation** de l'autorisation par l'app (pour la suppression RGPD).
9. Signature des webhooks identique en UE (`Authorization = HMAC-SHA256(app_secret, app_key + body)`) ?

## 4. Ce qui est déjà prêt dans le code

- OAuth (URL d'autorisation, échange du code, rafraîchissement automatique des jetons, stockage chiffré).
- Signature HMAC-SHA256 des requêtes (testée), en-tête `x-tts-access-token`, `shop_cipher`.
- Limiteur de débit partagé (token bucket Postgres) + reprises exponentielles sur 429 / 5xx.
- Webhook avec vérification de signature et désautorisation.
- Mappers de réponses : **à ajuster** sur les vraies réponses (noms de champs supposés).

## 5. Bascule

1. Renseigner les variables `TIKTOK_*`, puis `TIKTOK_CLIENT=partner`.
2. Écrire des tests de contrat sur des réponses réelles enregistrées (sandbox) et corriger les mappers.
3. Mapper les catégories TikTok vers `src/server/domain/categories.ts`.
4. Si la messagerie n'est pas disponible : passer `capabilities.messaging` à `false` ; les relances deviennent
   des tâches pour la marque (déjà géré par l'interface « Actions pour vous » du pipeline).
