# My Digital Life Planner : mise en ligne (étape 1)

À faire de préférence sur un ordinateur. Décompressez d'abord `planner-application.zip`.

## 1. GitHub (le code)
1. Créez un compte sur github.com.
2. "New repository", nom `planner`, cochez **Private**.
3. "uploading an existing file" : glissez tout le CONTENU du dossier décompressé, puis "Commit changes".

N'y déposez jamais `mes-donnees.json` ni vos sauvegardes.

## 2. Vercel (la mise en ligne)
1. Créez un compte sur vercel.com avec "Continue with GitHub".
2. "Add New… > Project", choisissez `planner`, puis "Deploy".
3. Vous obtenez l'adresse de votre application.

## 3. Sur l'iPhone
1. Ouvrez l'adresse dans Safari.
2. Partager > "Sur l'écran d'accueil".
3. Ouvrez l'application DEPUIS cette icône (ses données sont distinctes de celles de Safari).
4. Réglages > Importer un fichier > `mes-donnees.json` (enregistré auparavant dans l'app Fichiers).

À ce stade, les données restent sur l'appareil : faites de temps en temps "Sauvegarder dans un fichier".

## 4. Supabase (copie en ligne et synchro entre appareils)
1. Créez un compte sur supabase.com, puis un projet dans une région européenne.
2. "SQL Editor" : collez le contenu de `supabase/schema.sql`, puis "Run".
3. "Authentication > Users > Add user" : votre adresse et un mot de passe long (cochez la confirmation automatique).
4. Dans les réglages d'Authentication, **désactivez les nouvelles inscriptions** ("Allow new users to sign up").
5. Relevez l'adresse du projet (Project URL) et la clé publique ("anon" ou "publishable"). Jamais la clé secrète.
6. Dans Vercel : Settings > Environment Variables, ajoutez `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY`, puis relancez un déploiement ("Redeploy").
7. Dans l'application : Réglages > Se connecter.

Un projet Supabase gratuit peut être mis en pause après une période d'inactivité : il se réactive depuis supabase.com.

## Ce que contient l'étape 1
Accueil (météo, emplois du temps du jour, eau, vitamines, tenue), agenda, emplois du temps avec vacances, dressing complet, sauvegarde et synchro.

## Pas encore là
Les autres rubriques, les notifications du matin, le Calendrier Apple, le code de protection de la santé.

## Pour les développements
`npm install`, `npm run dev`, `npm run build`.
