# NOTES — préférences d'enseignement & working notes

## Préférences confirmées de Louis

- **Une leçon à la fois**, suite calibrée sur son feedback ; pas de plan global imposé.
- À la fin de chaque leçon il dit où il en est → je propose la suite dans sa **zone proximale**.
- **Exercices instrument (guitare/piano) seulement quand c'est devenu fun/gratifiant** — pas systématiquement.
- Veut un cours **très interactif** + une app **déployée** accessible multi-terminaux (Vercel).
- **Fan d'Eric Biato** (dont il possède les cours) → exploiter comme ressource/contexte, **ne pas copier**.
- Notation **latine (Do Ré Mi) + anglo (C D E)** en parallèle dans chaque leçon.
- Langue de travail : **français**.

## Pédagogie à honorer (skill teach)

- Leçons **courtes**, belles (typo soignée, esprit Tufte), **boucle de feedback serrée**.
- Viser la **storage strength** (rétention) > illusion de fluence : récupération espacée, espacement, interleaving.
- Quiz : **toutes les réponses de même longueur** (aucun indice par le format).
- Littéralement **citer les sources** de `RESOURCES.md` dans chaque leçon.
- Après chaque leçon → un **learning-record** (`learning-records/0001-...md`) pour calibrer la suivante.
- Déléguer la **sagesse** à une **communauté** quand pertinent (cf. RESOURCES).

## Décisions techniques (contexte app)

- App bâtie en **FoldKit** (MVU/Elm sur Effect-TS) — conventions dans `AGENTS.md`. Respecter strictement l'archi Elm (flux unidirectionnel, messages = faits, modèle = source unique, effets dans les Commands).
- **Leçons ET fiches de référence vivent dans l'app** ; les fiches s'impriment depuis le navigateur (`@media print` à prévoir) — pas de fichiers HTML autonomes.
- Notation + audio via **abcjs** (lib impérative) → à envelopper dans le cycle de vie géré FoldKit (Mount / ManagedResource / CustomElement), jamais dans la `view` pure.
- abcjs charge ses soundfonts depuis un CDN → audio = **connexion requise + geste utilisateur (clic)** pour démarrer l'AudioContext.

## Backlog features (PAS pour le début)

- **Drone / nappe d'accompagnement** jouable en fond, déclinable en plusieurs tonalités (Web Audio), pour pratiquer accords/arpèges par-dessus.
- **Pistes MIDI** pour s'entraîner.
- Modules à venir : intervalles → gammes → modes → harmonie → rythme/mélodie → écriture (mélodie/harmonie/paroles/chanson) → désenclavement guitare → piano.

## Working notes (session setup FoldKit — 2026-06-11)

- Scaffold FoldKit posé depuis l'exemple **`routing`** (Submodel, routeur typé, tests) — c'est la base de la navigation multi-leçons adaptative.
- Contenu pédagogique vanilla de la **Leçon 1** préservé dans `port-source/` (gitignoré) : textes FR, chaînes ABC, pool de notes, logique de l'entraîneur. **À porter en MVU**, puis supprimer `port-source/`.
- `abcjs@6.6.3` ajouté en dépendance.
- **Port de la Leçon 1** = prochaine grosse étape de build (cf. handoff §4). Candidat à un workflow `ultracode` (composant `AbcView` + entraîneur MVU).

### ⚠️ Nettoyage Vanilla — obligation explicite de Louis

Louis veut **voir le Vanilla disparaître complètement du repo** quand on n'en aura
plus besoin. **Dernière étape obligatoire du port de la Leçon 1** : `rm -rf port-source/`
**et** retirer la ligne `port-source/` de `.gitignore` (le dossier n'existera plus).
Vérifier qu'aucun import ne référence encore `port-source/` avant suppression.
Ne pas considérer la Leçon 1 « terminée » tant que ce dossier existe encore.
