# Politiques de sécurité et de confidentialité (questionnaire TikTok)

Quatre documents en anglais, rédigés le 1er décembre 2026 pour le questionnaire « sécurité des données et
confidentialité » de TikTok Shop Partner Center. Ils décrivent ce que fait réellement ShopAgent ; les
sources en Markdown sont ici, les PDF à téléverser dans `pdf/`.

| PDF | À joindre (« Importer ») aux questions |
|---|---|
| `1-information-security-policy.pdf` | Politique de sécurité des informations ; cloisonnement du réseau ; antivirus ; cadre de sécurité au quotidien ; gestion des vulnérabilités |
| `2-access-control-and-data-classification.pdf` | Contrôle d'accès et moindre privilège ; classification des données et chiffrement |
| `3-incident-response-procedure.pdf` | Réponse aux incidents (aussi la base du « Oui » sur la notification des violations) |
| `4-data-protection-policy.pdf` | Politique interne de protection des données personnelles |

## À rendre vrai avant d'envoyer le questionnaire

Ces documents sont des engagements : TikTok peut auditer. Cochez avant l'envoi :

- [ ] Double authentification active sur GitHub, Railway, Partner Center et contact@makeyourapp.eu (confirmé le 1er déc. 2026)
- [ ] Antivirus actif sur l'ordinateur de travail (confirmé le 1er déc. 2026) ; chiffrement du disque activé (BitLocker / FileVault) ; verrouillage automatique de l'écran
- [ ] Mots de passe dans un gestionnaire de mots de passe
- [ ] Alertes de sécurité GitHub activées : dépôt → Settings → Code security → **Dependabot alerts** : Enable
- [ ] Aucune autre personne n'a accès à la production (confirmé le 1er déc. 2026)
- [ ] La base Postgres n'a pas d'accès public : vérifié le 1er déc. 2026 (aucun TCP Proxy en production ni en staging) ; le refermer après tout usage ponctuel
- [ ] Sauvegardes de la base : **pas encore actives** (plan Hobby). Le document le dit et les exige avant l'arrivée des marques pilotes
- [ ] Informations société complétées dans `src/lib/legal.ts` (la politique de confidentialité publique est lue par TikTok)

## Mise à jour

Toute évolution du traitement (nouveau sous-traitant, nouvelles données stockées, nouvel accès à la
production) doit être reportée dans ces documents, dans `/confidentialite` et dans `SUBPROCESSORS`
(`src/lib/legal.ts`). Régénérer les PDF après modification.
