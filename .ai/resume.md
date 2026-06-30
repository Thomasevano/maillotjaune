# maillotjaune — Résumé projet (Fantasy Tour de France)

> Doc de reprise. État : phase concept/recherche. Aucun code écrit. MVP = GitHub + PCS.

## Concept

App fantasy inspirée de **82-0.com** (foot : 1 joueur/décennie → équipe à travers les époques, machine à sous) et **7a0.com.br** (foot : 11 joueurs par poste/formation, contrainte « a vraiment joué là »).

Version cyclisme : l'utilisateur compose une équipe de coureurs du **Tour de France hommes** pris à différentes époques. **But : l'équipe choisie doit gagner le maillot jaune.** Simulation étape par étape sur un parcours (cible : 2026).

## Décisions clés

- **Équipe = 8 coureurs** (taille réelle d'une équipe sur le Tour actuel).
- **Modèle hybride** : 8 slots = 8 rôles + **étalement temporel forcé** (machine à sous tire une décennie par pick, façon 82-0/7a0) pour préserver le gimmick « à travers les époques ».
- **Rôles** : leader GC/grimpeur (vise le jaune), grimpeurs d'appui (maillot à pois), sprinteur (vert), poisson-pilote/lead-out, rouleur/spécialiste CLM, puncheur, domestiques.

## Données — 3 sources, 3 rôles distincts

| Source | Contenu | Rôle dans le projet | Accès |
|---|---|---|---|
| **GitHub LeTourDataSet** (`TDF_Riders_History.csv`) | Classement général final 1903→2025. ~10 200 lignes, ~3 600 noms uniques, 112 éditions. Par coureur-année : rang, temps total, écart. | **Colonne vertébrale GC + normalisation inter-époques (z-score).** | `git clone`, déjà en main, structuré |
| **ProCyclingStats (PCS)** | Vecteur de spécialités **calculé**, 6 axes/coureur : `one_day_races, gc, time_trial, sprint, climber, hills`. + victoires d'étape par type, maillots, startlists (→ récupère les DNF). | **Notes de rôle/spécialité** — ce que le dataset GC ne peut PAS donner. **Source primaire nouvelle.** | Scraper `procyclingstats` (pip, themm1, v0.2.8 mars 2026, actif), classe `Rider`. **Pas d'API self-serve.** |
| **FirstCycling** | Profondeur historique (DB norvégienne) : vieux résultats, tables de victoires all-time, histos nation/équipe. Pas de vecteur spécialité calculé (résultats bruts). | **Backfill histoire profonde** pour les coureurs d'il y a 60 ans, là où PCS s'amincit. **Phase 2.** | Scrape only (pas d'API). Wrappers : `baronet2/FirstCyclingAPI` (pip), `firstcycling-mcp` |

### Limites du dataset GitHub (important)
- **Finishers only** → pas de DNF. ~3 600 ≠ tous les participants. Les spécialistes qui abandonnent avant Paris (sprinteurs purs) sont absents.
- **Aucun rôle, aucune donnée par étape.** Ne note qu'**un seul axe** : la domination GC. Ex. Cavendish (35 victoires d'étape, meilleur sprinteur) ≈ absent ou ~150e au GC → noté ~0 si on rate sur le GC. → **insuffisant seul pour un jeu à rôles.**

### La page PCS /info/api ≠ API publique
Contact email, payant (bras OptimaData), **throttle pour le reste de 2026**. Pas de clés/endpoints self-serve. Pour hobby → scraper `procyclingstats`. API officielle seulement si commercial + budget + attente.

### Stratégie : empiler, pas choisir
**MVP = GitHub + PCS.** FirstCycling = phase 2 (quand on pousse « vieux coureurs compétitifs » et que les gaps PCS pre-1980 mordent).
**Légal** : scrapes = ToS gris (ok hobby, risque commercial). Commercial → deal data officiel PCS.

## Moteur de simulation étape par étape

**Insight clé** : les écarts au GC ne se creusent **quasi qu'en montagne + CLM**. Plat = peloton groupé → même temps GC pour tous, seul le sprinteur gagne l'étape (+ points verts). → le moteur GC peut ne regarder que montagne + CLM.

**Logique** : `perf = f(capacité pertinente au type d'étape, fatigue accumulée, aléa)` → écart de temps ; étape plate = 0 au GC ; cumul sur 21 étapes → classement général → plus petit temps total après l'étape 21 = **maillot jaune**.

**Adversaire** (spectre) :
- **MVP** : « force d'équipe » scalaire → courbe **non-linéaire** force→proba de jaune, sans adversaires explicites (modèle 82-0 : chaque victoire en plus est plus dure à grappiller).
- **Complet** : vrais temps cumulés vs peloton (favoris réels 2026 : Pogačar, Vingegaard, Evenepoel… ou peloton généré).

## Normalisation inter-époques (LA question dure)

**Règle d'or : normaliser DANS chaque époque, jamais sur les chiffres bruts.** Pas de vitesse/temps brut entre époques (parcours 5 289 km en 1912 vs 3 333 en 2026, matériel, nutrition, dopage, et débuts notés aux points et non au temps).

**Méthode — domination relative** : par coureur-année, calculer l'écart au vainqueur + le **z-score** dans la distribution des temps de l'année. Un coureur qui écrase son époque de X écarts-types court comme X écarts-types au-dessus dans n'importe quelle époque. Mapper en percentiles par capacité (grimpeur 99e pct des années 70 = grimpeur 99e pct aujourd'hui). Le dataset GC permet exactement ça (peloton entier classé chaque année).

**Option avancée** : curseur « profondeur de l'époque » (dominateur d'un peloton clairsemé de 1910 vs dense de 2020) = **paramètre réglable**, pas en dur (c'est LE débat subjectif du concept).

**Rating par époque (hybride)** :
- **1990+** : vecteur PCS direct → percentile par axe.
- **1950–90** : PCS plus mince → dériver de victoires d'étape + maillots + GC.
- **1903–50** : sparse → z-score GC + **curation manuelle** des noms célèbres (Coppi, Bartali, Bobet, Anquetil).

## Étapes 2026 — À CRÉER À LA MAIN

2026 = futur → **aucun dataset structuré n'existe nulle part**. LeTourDataSet repo = GC only. Encoder 21 lignes à la main depuis le parcours officiel.

**Schéma par étape** :
`stage_no | type(flat/hilly/mtn/ITT/TTT) | distance_km | elev_gain_m | summit_finish(bool) | final_climb_km | final_climb_grad% | max_alt_m`

**Minimal-first** : commencer `type + mountain_difficulty + ITT_km` ; enrichir le profil après. ~1 aprem de boulot.

**Parcours 2026** (annoncé 23 oct 2025) : 21 étapes, 3 333 km. Départ Barcelone le 4 juillet avec un **CLM par équipes** (19,7 km, 1er CLM équipes en ouverture depuis 1971). 7 plates, 4 vallonnées, 8 de montagne, 5 arrivées au sommet dont **2× Alpe d'Huez** (étapes 19 et 20), **1 seul CLM individuel** (étape 16, 26 km), finale Paris/Montmartre le 26 juillet. Tracé favorise les purs grimpeurs sachant aussi rouler en chrono.

## Prochaines étapes / offres en attente

Au choix (non démarrés) :
1. **Pipeline de fusion** : vecteurs spécialité PCS joints aux z-scores GC GitHub → une table de rating coureur unique.
2. **CSV des étapes 2026.**
3. **Modèle de notation** (dimensions + dérivation de chaque rating depuis PCS).
4. **1re fonction de sim d'étape.**

**Questions ouvertes** :
- Adversaire : peloton réel 2026 vs généré vs scalaire MVP ?
- Curseur « profondeur d'époque » : on/off ?
- Périmètre : seulement parcours 2026, ou plusieurs Tours jouables ?
- Dédup des noms sur 120 ans (dataset GitHub) : stratégie ?

## Liens

- Dataset : https://github.com/thomascamminady/LeTourDataSet/blob/master/data/men/TDF_Riders_History.csv
- Refs concept : https://www.82-0.com — https://7a0.com.br/en
- PCS spécialités : https://www.procyclingstats.com/info/rider-specialties
- PCS API (contact-gated) : https://www.procyclingstats.com/info/api
- Scraper PCS : https://pypi.org/project/procyclingstats/ — docs https://procyclingstats.readthedocs.io/en/stable/api.html
- FirstCycling wrappers : https://github.com/baronet2/FirstCyclingAPI — https://github.com/r-huijts/firstcycling-mcp
