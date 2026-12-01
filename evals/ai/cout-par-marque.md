# Coût de l’IA par marque et par mois

Calculé le 2026-12-01 à partir du passage d’évaluation « baseline » (40 exécutions, claude-opus-5-5,
effort medium) : coût moyen mesuré par appel, multiplié par des volumes mensuels supposés. Prix : 4 $ / million de tokens en entrée,
20 $ en sortie, lots à −50 %. Recalcul : `pnpm tsx evals/ai/cost.ts`.

## Coût mesuré par appel

| Appel | Coût moyen |
|---|---|
| Notation d’un créateur pour un produit | 0,0059 $ (0,0029 $ en lot) |
| Message d’invitation | 0,0150 $ |
| Relance | 0,0116 $ |
| Rapport du lundi | 0,0445 $ |

## Par marque et par mois

### Usage typique : 5,29 $ (≈ 5 €)

Volumes : 700 notations (dont 600 en lot), 99 invitations, 108 relances, 4,3 rapports.

| Poste | Coût |
|---|---|
| Notation (lots, −50 %) | 1,77 $ |
| Notation (immédiate) | 0,59 $ |
| Invitations | 1,48 $ |
| Relances | 1,25 $ |
| Rapport du lundi | 0,19 $ |

### Usage intensif : 16,97 $ (≈ 16 €)

Volumes : 2300 notations (dont 2000 en lot), 330 invitations, 360 relances, 4,3 rapports.

| Poste | Coût |
|---|---|
| Notation (lots, −50 %) | 5,90 $ |
| Notation (immédiate) | 1,77 $ |
| Invitations | 4,94 $ |
| Relances | 4,18 $ |
| Rapport du lundi | 0,19 $ |

## Lecture

- Rapporté à un abonnement de 99 € ou 149 € par mois, l’IA pèse environ 5 % du prix en usage typique et
  10 % en usage intensif sur l’offre à 149 €.
- Les invitations et relances coûtent plus que la notation : la sortie (texte rédigé et raisonnement) est facturée 5 fois l’entrée.
- Les volumes sont des hypothèses de bêta : à remplacer par les vrais volumes dès que des marques utilisent le produit.
