# Recensement des élèves en situation de handicap

Formulaire web pour l'**IEF de Keur Madiabel** (Académie de Kaolack).

Le directeur renseigne son école et son nom une seule fois. Il peut ensuite ajouter des élèves ; la liste du bas affiche uniquement les élèves de son école. Les données sont enregistrées directement dans **Supabase**. Le site est hébergé sur **GitHub Pages**.

## Site en ligne

- **Application** : https://kebe776-blip.github.io/recensement-handicap-ief-keur-madiabel/
- **Dépôt GitHub** : https://github.com/kebe776-blip/recensement-handicap-ief-keur-madiabel
- **Projet Supabase** : `pnaaierfouiejkxrznpi` (région `eu-west-1`)

La table `eleves`, le trigger et les règles RLS sont déjà en place. La base est vide.

---

## Fonctionnalités

- Première visite : saisie libre du nom de l'école ou daara et du chef d'établissement. Ces informations ne sont pas redemandées dans le formulaire élève.
- Bouton **Aucun élève** à la configuration : enregistre l'école et le chef avec `aucun_eleve = true`, sans données élève ; la liste affiche alors « Aucun élève déclaré ».
- Formulaire : prénom, nom, sexe (liste **F / M**), âge, classe en saisie libre, localité, type de handicap, ordonnances/consultation, contact parental, observations.
- Types de handicap : **Visuel**, **Auditif**, **Moteur** (comme le fichier Excel).
- Suivi médical : **Consultation**, **Ordonnance**, **Consultation et Ordonnance**, **Aucun**.
- Liste filtrée sur l'école : tableau avec les colonnes **N°, prénom, nom, sexe, âge, type de handicap**, 10 derniers élèves par défaut, bouton pour tout afficher, recherche, total filles/garçons, récapitulatif par handicap et par suivi.
- Export Excel global depuis l'écran d'accueil (toutes les écoles), au format CSV (séparateur `;`, accents conservés), protégé par le mot de passe `kebson89`.
- Aucune suppression ni modification depuis le site : les corrections se font dans Supabase.
- Affichage adapté au téléphone.

---

## Structure du projet

```
index.html
css/style.css
js/config.js          ← URL + clé publique Supabase
js/app.js             ← logique du formulaire et de la liste
js/ecoles.js          ← liste interne pour préremplir la localité
js/vendor/supabase.js ← bibliothèque Supabase incluse localement
supabase/schema.sql   ← table + sécurité à exécuter dans Supabase
README.md
favicon.svg
robots.txt
.nojekyll
.gitignore
```

---

## 1. Configurer Supabase

> Pour ce projet, `js/config.js` est déjà renseigné et le script SQL a déjà été exécuté sur le projet Supabase de l'IEF. Les instructions ci-dessous servent de référence ou pour recréer un environnement.

### Créer le projet

1. Créez un compte sur [supabase.com](https://supabase.com) et un nouveau projet.
2. Choisissez une région proche du Sénégal (par exemple **Europe / Paris**).
3. Gardez le mot de passe de la base de données quelque part.

### Exécuter le script SQL

1. Dans le menu de gauche, ouvrez **SQL Editor**.
2. Cliquez sur **New query**.
3. Copiez tout le contenu de `supabase/schema.sql` et collez-le dans l'éditeur.
4. Cliquez sur **Run**.

Le script crée la table `eleves`, l'index, le calcul automatique du nom d'école et les règles de sécurité. Il autorise uniquement la lecture et l'ajout pour la clé publique, et révoque explicitement la modification et la suppression.

### Récupérer l'URL et la clé

1. Ouvrez **Project Settings** puis **API** (ou **API Keys**).
2. Copiez :
   - **Project URL** : `https://xxxxxxxx.supabase.co`
   - **anon public key** ou **publishable key** : la clé publique.
3. Ne copiez jamais la clé `service_role` dans le site.

### Remplir `js/config.js`

Ouvrez `js/config.js` et remplacez les deux valeurs :

```js
window.SUPABASE_CONFIG = {
  url: "https://xxxxxxxx.supabase.co",
  anonKey: "VOTRE_CLE_PUBLIQUE"
};
```

Rechargez la page : l'écran « Bienvenue » doit apparaître.

> L'application refuse les clés `service_role` et les clés secrètes `sb_secret_...` : elles ne doivent jamais être publiées dans le site.

---

## 2. Tester en local

Dans le dossier du projet :

```bash
python -m http.server 8000
```

Si Python n'est pas installé, vous pouvez utiliser Node.js :

```bash
npx serve .
```

Puis ouvrez [http://localhost:8000](http://localhost:8000) (ou l'adresse affichée par `serve`).

> Ne double-cliquez pas directement sur `index.html` : certains navigateurs bloquent les appels réseau depuis `file://`. Utilisez le petit serveur local.

Testez :

1. Renseignez une école et un chef d'établissement.
2. Ajoutez un élève.
3. Vérifiez qu'il apparaît dans la liste et dans **Supabase > Table Editor > eleves**.
4. Testez la recherche et l'export global des écoles.
5. Rechargez la page : l'école doit rester mémorisée sur l'appareil.

---

## 3. Publier sur GitHub Pages

> Le dépôt et GitHub Pages sont déjà configurés pour ce projet : https://kebe776-blip.github.io/recensement-handicap-ief-keur-madiabel/. Les étapes ci-dessous servent de référence.

### Créer le dépôt

1. Créez un dépôt **vide** sur [github.com](https://github.com) (sans README ni `.gitignore`).
2. Pour GitHub Pages gratuit, le dépôt doit être **public**. Le code ne contient aucun secret : la clé publique Supabase est faite pour être visible.
3. Envoyez tous les fichiers du projet (sauf le dossier `.git` s'il existe).

Avec Git en ligne de commande :

```bash
# Si le dossier n'est pas encore un dépôt Git :
git init
git add .
git commit -m "Formulaire recensement"

# Dans tous les cas :
git branch -M main
git remote add origin https://github.com/VOTRE-COMPTE/VOTRE-DEPOT.git
git push -u origin main
```

> Le dossier livré contient déjà un dépôt Git local avec un premier commit. Dans ce cas, commencez directement à `git branch -M main`.

### Activer GitHub Pages

1. Dans le dépôt : **Settings** > **Pages**.
2. **Source** : *Deploy from a branch*.
3. **Branch** : `main`, dossier `/ (root)`.
4. Cliquez sur **Save**.
5. Attendez 1 à 2 minutes. L'adresse sera du type :
   `https://VOTRE-COMPTE.github.io/VOTRE-DEPOT/`

Ouvrez cette adresse et testez l'ajout d'un élève.

> Si le dépôt est privé, GitHub Pages nécessite un compte payant. Vous pouvez aussi héberger le dossier sur Netlify ou Vercel (gratuit).

---

## Utilisation

### Première visite

Le directeur saisit :
- le nom de son **école ou daara**, en saisie libre ;
- son nom de **chef d'établissement**.

Ces informations sont mémorisées dans le navigateur de l'appareil. Le bouton **Modifier** en haut permet de les changer.

Si l'école n'a aucun élève en situation de handicap, cliquez sur **Aucun élève** : l'école et le chef sont enregistrés, les champs élèves restent vides, et la liste affiche « Aucun élève déclaré ».

En bas de l'écran d'accueil, le bouton **Exporter Excel — toutes les écoles** est réservé à l'IEF (mot de passe requis).

### Ajouter un élève

Remplissez le formulaire puis cliquez sur **Enregistrer l'élève**. L'école et le chef d'établissement sont repris automatiquement du profil de l'appareil. L'élève est immédiatement envoyé dans Supabase et apparaît en haut de la liste.

### Liste

- Le tableau affiche **N°, prénom, nom, sexe, âge et type de handicap**.
- Si une déclaration « Aucun élève » existe, la liste affiche « Aucun élève déclaré pour cette école ».
- Les **10 derniers élèves** sont affichés par défaut.
- **Afficher tous les élèves** pour voir toute l'école.
- La recherche filtre par nom, classe, handicap, chef, localité ou observations.

### Changer d'école

Cliquez sur **Modifier** en haut. Si vous changez le nom de l'école, la liste bascule sur la nouvelle école. Les élèves déjà enregistrés ne sont pas supprimés.

### Exporter toutes les écoles (IEF)

1. Revenez à l'écran d'accueil (première visite ou bouton **Modifier**).
2. Cliquez sur **Exporter Excel — toutes les écoles**.
3. Saisissez le mot de passe `kebson89`.
4. Le fichier `recensement-toutes-les-ecoles-...csv` contient toutes les écoles :
   - les élèves avec le statut **Élève** ;
   - les déclarations **Aucun élève** avec les champs élèves vides.

---

## Confidentialité et sécurité

> **Important** : le site n'a pas de connexion pour consulter ou ajouter des élèves. Le filtrage par école est fait dans l'interface, pas dans la base. Toute personne qui connaît le lien et la clé publique peut techniquement lire ou ajouter des données via l'API Supabase. Le mot de passe d'export est une protection simple, pas une sécurité forte.

Mesures déjà en place :

- La clé `service_role` n'est **jamais** utilisée dans le site, et l'application bloque son utilisation par erreur (ainsi que les clés secrètes `sb_secret_...`).
- Les règles RLS autorisent seulement la **lecture** et l'**ajout**. La modification et la suppression sont bloquées.
- L'export global de toutes les écoles demande le mot de passe `kebson89`, défini dans `js/app.js`. Ce mot de passe est visible dans le code source : il empêche un export accidentel, mais ne protège pas les données contre une personne techniquement avancée.
- Le fichier `robots.txt` et la balise `noindex` demandent aux moteurs de recherche de ne pas indexer le site.
- Le pied de page rappelle de ne pas diffuser le lien.

Recommandations :

- Ne publiez pas le lien sur les réseaux sociaux.
- Exportez régulièrement la liste en CSV comme sauvegarde.
- Pour une protection plus forte, ajoutez plus tard une connexion ou un code d'accès.

Les données personnelles (handicap, téléphone) sont sensibles : utilisez l'outil uniquement pour le recensement prévu par l'IEF.

---

## Corriger ou supprimer un élève

L'application ne propose pas ces actions. Utilisez Supabase :

1. Ouvrez **Table Editor** > **eleves**.
2. Trouvez la ligne.
3. Modifiez les champs ou supprimez la ligne avec le bouton prévu.

Si vous modifiez le nom de l'école d'une ligne, le champ `ecole_cle` est recalculé automatiquement par le trigger.

Une déclaration « Aucun élève » est une ligne de `eleves` avec `aucun_eleve = true` et tous les champs élèves vides. Pour l'annuler, supprimez cette ligne dans Supabase.

---

## Dépannage

### « Configuration requise »

L'URL ou la clé dans `js/config.js` n'est pas renseignée, ou contient encore `VOTRE-...`. Corrigez le fichier et rechargez.

### « La table eleves n'existe pas »

Le script `supabase/schema.sql` n'a pas été exécuté. Ouvrez Supabase > SQL Editor et exécutez-le.

### « La base refuse l'opération »

Vérifiez que le script SQL a bien créé les règles RLS et les autorisations. Réexécutez `supabase/schema.sql` dans un projet neuf.

### La liste est vide alors que des élèves existent dans Supabase

Deux causes possibles :

1. **Le nom de l'école ne correspond pas.** La liste est filtrée sur une clé sans accents, sans majuscules et avec des espaces normalisés. Vérifiez le nom exact via « Modifier » et écrivez toujours le même nom.
2. **La règle de lecture RLS manque.** Dans Supabase > **Authentication** > **Policies** (ou **Database** > **Policies** selon la version), vérifiez que la politique `eleves_select_anon` existe sur la table `eleves`. Réexécutez `supabase/schema.sql` si besoin.

### Le projet Supabase est en pause

Avec le plan gratuit, un projet inactif depuis 7 jours est mis en pause. Ouvrez le tableau de bord Supabase et cliquez sur **Restore** / **Resume**.

### Les accents ou les noms d'école ne correspondent pas

L'application normalise les majuscules, accents et espaces pour retrouver la liste d'une école. Écrivez toujours le même nom d'école pour éviter les variantes.

### Le site ne se met pas à jour après une modification

GitHub Pages peut mettre quelques minutes à publier. Faites `Ctrl + F5` pour forcer le rechargement.

---

## Notes techniques

- Site 100 % statique : HTML, CSS et JavaScript, sans compilation.
- Les fichiers CSS/JS sont appelés avec un paramètre de version (`?v=...`) dans `index.html` pour forcer le rechargement après un déploiement. Augmentez la version du fichier modifié.
- Bibliothèque Supabase incluse dans `js/vendor/supabase.js` (version 2.119.2), pour ne pas dépendre d'un CDN.
- La liste interne `js/ecoles.js` est générée à partir de `LISTE DES ECOLES.xlsx` (101 écoles, 5 communes) ; elle sert à préremplir la localité quand le nom saisi correspond.
- Âge accepté : 3 à 30 ans.
- Champs obligatoires pour un élève : prénom, nom, sexe, âge, type de handicap, suivi médical. Le chef d'établissement est demandé lors de la configuration de l'école. Une déclaration « Aucun élève » ne contient que l'école et le chef.
- Champs facultatifs : classe, localité, contact parental, observations.
- Une seule déclaration « Aucun élève » par école (index unique).
- Les déclarations « Aucun élève » apparaissent dans l'export global avec le statut « Aucun élève » et des champs élèves vides.
- Navigateurs récents : Chrome, Edge, Firefox, Safari.
