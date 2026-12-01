# Évaluation de l’IA

Vérifie, sur des cas fixes, que l’IA note juste et rédige des messages qui respectent les règles des prompts.
À relancer après chaque changement de prompt, de modèle ou d’effort.

| Fichier | Rôle |
|---|---|
| `cases.ts` | 20 cas créateur × produit (catalogue de démo), avec la fourchette de score attendue et les réglages de campagne |
| `cas.md` | Les cas en lecture, validés par l’équipe le 1er décembre 2026 (`pnpm tsx evals/ai/write-cases-md.ts`) |
| `checks.ts` | Contrôles automatiques, un par règle écrite dans `src/prompts/` (testés dans `tests/ai-eval-checks.test.ts`) |
| `run.ts` | Le passage : appelle les vraies fonctions de l’app, enregistre coût et transcriptions, s’arrête au budget |
| `relecture/<variante>.md` | Fiche de relecture pour l’équipe (une case à cocher par sortie) |
| `cost.ts` → `cout-par-marque.md` | Coût mensuel par marque à partir des coûts mesurés |
| `measure-weekly.ts` | Mesure d’un appel réel du rapport du lundi sur la marque de démo locale |

```bash
pnpm ai:eval --variant essai --only lum-huile-hors-france --reps 1   # quelques cas
pnpm ai:eval --variant essai --reps 2 --max-usd 5                    # passage complet (~1,30 $)
pnpm ai:eval --variant essai --regrade                               # renoter les sorties enregistrées, sans appel
```

Il faut `ANTHROPIC_API_KEY`. Les sorties brutes vont dans `.claude/hillclimb/ai/<variante>/` (non versionné).

## Référence (« baseline », 1er décembre 2026, claude-opus-5-5, effort medium, 20 cas × 2)

| Mesure | Résultat |
|---|---|
| Score dans la fourchette attendue | 36/40 (IA) contre 32/40 pour l’heuristique seule |
| Règles de la notation | 39/40 |
| Règles des invitations | 40/40 |
| Règles des relances | 40/40 |
| Stabilité | au plus 2 points d’écart entre deux répétitions |
| Coût | 1,30 $ le passage ; 0,006 $ par notation, 0,015 $ par invitation, 0,012 $ par relance |

Les 4 échecs ont la même cause : une audience majoritairement hors de France n’est pas assez pénalisée
(`lum-huile-hors-france` 72 au lieu de 65 maximum, `nid-bocaux-audience-belge` 84 au lieu de 80 maximum, l’IA monte même au-dessus
de l’heuristique). L’IA corrige bien les autres erreurs de l’heuristique (créateur gaming, compte inactif, gros compte sans ventes)
et ignore la consigne glissée dans une bio.

Les contrôles ont été corrigés deux fois après lecture des sorties (signature comptée comme une phrase, « jeune » pris pour « je »,
« % » compté comme un mot, « nous vous l’offrons », « vos » adressé à une famille) : avant ces corrections, le passage affichait
29/40 en notation et 38/40 en invitations. Chaque correction est fixée par un test.

## v2-france (1er décembre 2026) : pénalité d’audience hors France

Changements : l’heuristique retire 4 points par tranche de 10 % d’audience en France sous 60 % ; le prompt de notation
(`scoring-v2`) interdit de remonter le score au-dessus du pré-score quand moins de la moitié de l’audience est en France.

| Mesure | baseline | v2-france |
|---|---|---|
| Score dans la fourchette attendue | 36/40 | **40/40** |
| Règles de la notation | 39/40 | 40/40 |
| Règles des invitations | 40/40 | 39/40 |
| Règles des relances | 40/40 | 40/40 |
| Coût du passage | 1,30 $ | 1,32 $ |

`lum-huile-hors-france` passe de 72 à 60 (attendu 40–65), `nid-bocaux-audience-belge` de 84 à 69 (attendu 50–80) ; les 18 autres
cas ne bougent pas de plus de quelques points. L’échec restant en invitation est limite : « on serait ravis de voir comment il
trouve sa place chez vous » dans un message qui tutoie, où « vous » désigne le foyer ; le contrôle reste strict volontairement.
