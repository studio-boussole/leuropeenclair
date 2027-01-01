# Comment marche le site

Chaque fichier du site a un seul rôle.

| Fichier | Son rôle |
|---|---|
| `index.html` | Le squelette : le titre, les zones vides, l'ordre des parties |
| `style.css` | L'apparence : couleurs, tailles, disposition sur téléphone |
| `app.js` | Le comportement : ce qui se passe quand on coche un pays |
| `donnees.json` | Les chiffres, et rien d'autre |
| `langues/fr.json`, `langues/en.json` | Tous les textes, une langue par fichier |
| `fiches/fr.json`, `fiches/en.json` | Les fiches pays : gouvernement et retraite |
| `fiches/sources.json` | Les liens des fiches et la date de vérification |
| `historique/fr.json`, `historique/en.json` | Les gouvernements d'il y a 5 et 10 ans et leurs lois |
| `historique/sources.json` | Les dates et les liens de cet historique |
| `presidentielle/fr.json`, `presidentielle/en.json` | Les propositions des candidats à la présidentielle de 2027 |
| `presidentielle/sources.json` | La liste des candidats, leur parti, les dates et les liens |
| `polices/` | La police d'écriture Archivo et sa licence, pour ne rien charger chez Google |
| `maj_donnees.py` | Le petit programme qui va chercher les chiffres chez Eurostat |
| `.github/workflows/site.yml` | Les consignes pour que GitHub mette le site à jour chaque jour |

## Le trajet d'un chiffre

1. `maj_donnees.py` demande le chiffre à Eurostat et l'écrit dans `donnees.json`.
2. Quand quelqu'un ouvre la page, `app.js` lit `donnees.json` et les textes de sa langue.
3. `app.js` dessine les barres et la courbe dans les zones vides de `index.html`.
4. `style.css` leur donne leurs couleurs.

## Trois petits exercices

1. **Changer un texte.** Dans `langues/fr.json`, remplace « Les derniers chiffres » par un titre à toi.
2. **Changer une couleur.** Dans `style.css`, trouve `--bandeau` et remplace `#ffd91a` par une autre couleur, par exemple `#7fd1ff`.
3. **Ajouter une explication.** Dans `langues/fr.json`, cherche `absences` : c'est là que vit la phrase sur le salaire minimum italien.

## Changer le nom du site

Le nom est la ligne `titre` de `langues/fr.json` et de `langues/en.json`. L'en-tête et l'onglet du navigateur le reprennent tout seuls. Pense aussi aux trois endroits de `index.html` où il est écrit (`<title>`, la description juste dessous et `<h1>`) : ils servent pendant le chargement et aux moteurs de recherche.

## Choisir les pays à comparer

- **Les drapeaux du menu** ouvrent la fiche d'un pays. **Les cases à cocher**, juste sous le bandeau, choisissent les pays des barres et de la courbe.
- Les cases sont faites par `dessinerCases` dans `app.js`. `cocher` bloque la dernière : il faut toujours au moins un pays.
- La barre reste visible quand on descend grâce à une seule ligne de `style.css` : `position: sticky`.

## Les mentions légales

L'adresse est `#mentions`. Le texte est dans `langues/fr.json` et `langues/en.json`, tout en bas, sous `mentions`. Si le site change d'hébergeur, il faut changer le nom et l'adresse de l'hébergeur dans les deux langues.

## Ajouter une langue

1. Copie `langues/en.json` sous un nouveau nom, par exemple `langues/es.json`, et traduis les textes entre guillemets à droite des deux-points. Ne touche pas aux mots entre accolades, comme `{pays}`.
2. Fais de même avec `fiches/en.json`, `historique/en.json` et `presidentielle/en.json`.
3. En haut du premier fichier, `locale` règle les dates, les nombres et le nom des pays (`es-ES` pour l'espagnol).
4. Dans `app.js`, ajoute la langue à la ligne `LANGUES`.

Le site s'ouvre toujours en français. Si un visiteur choisit une autre langue, son navigateur s'en souvient pour la prochaine fois.

Pour partager le site directement en anglais, ajoute `#en` à la fin de son adresse.

## Les exemples de calcul

- **Sous chaque chiffre :** la phrase est dans `langues/fr.json` (ligne `exemple`), et le calcul dans `app.js`, dans `CALCULS`. Le résultat change tout seul quand Eurostat publie un nouveau chiffre.
- **Dans la partie retraite :** le texte est dans `fiches/fr.json`, sous `exemples`. Si un taux change, refais le calcul à la main dans les deux langues.

## Les volets des fiches pays

Chaque partie d'une fiche est un volet : un titre et un résumé toujours visibles, et le détail quand on l'ouvre. Le navigateur sait déjà le faire avec deux balises, `<details>` (le volet) et `<summary>` (la ligne qu'on touche).

- La fonction `volet` de `app.js` fabrique un volet.
- Un volet ouvert le reste quand on passe à un autre pays : c'est pratique pour comparer.
- Les chiffres sont rangés par thème, selon le `theme` de chaque indicateur dans `maj_donnees.py`.
- `VITRINE`, dans `app.js`, est la liste des chiffres visibles sans ouvrir le thème.

## Les chiffres pour 100 ou 1 000 habitants

L'Allemagne a plus d'habitants que l'Espagne : comparer des nombres de personnes ne dirait pas grand-chose. Quand un indicateur a une ligne `pour`, `maj_donnees.py` divise le nombre d'Eurostat par la population du pays au 1er janvier, puis multiplie par 100 ou par 1 000. Les deux nombres du calcul sont gardés dans `donnees.json`, et l'exemple de la fiche les montre.

## Mettre à jour une fiche pays

Les chiffres viennent tout seuls d'Eurostat, mais pas les textes des fiches. Quand un gouvernement change :

1. Corrige le texte dans `fiches/fr.json` et `fiches/en.json`.
2. Ajoute le lien de ta source dans `fiches/sources.json`.
3. Change la date `verifie` en haut de ce fichier, une fois tous les pays relus.

## Ajouter une loi à l'historique

1. Dans `historique/sources.json`, trouve le pays puis le gouvernement, et ajoute la loi à sa place dans l'ordre des dates : un `id` court, sa `date` et au moins une source.
2. Dans `historique/fr.json` et `historique/en.json`, ajoute son `nom` et son `texte` sous le même `id`.
3. Garde la règle du site : dire ce que la loi prévoit, sans dire si c'est bien ou mal.

## Mettre à jour la présidentielle

L'adresse de la page est `#presidentielle`.

1. **Un candidat arrive ou se retire :** ajoute ou enlève son bloc dans `presidentielle/sources.json`. S'il a des propositions, elles sont dans `fr.json` et `en.json`, sous le même `id`. Son `orientation` (gauche, droite, autre…) suit la règle écrite sur la page, jamais notre avis.
2. **Une proposition change :** corrige le texte dans les deux langues, puis le lien dans `sources.json`, sous le même sujet.
3. Garde la règle du site : les mêmes neuf sujets et la même longueur pour tout le monde, sans dire si c'est bien ou mal.
4. **Un nouveau sondage sort :** dans `sources.json`, sous `derniersSondages`, remplace le bloc du même institut et mets le plus récent en premier. Recopie les scores de la notice officielle, pas d'un article. S'il donne des résultats par zone, mets aussi à jour `carte` (les scores, le nombre de réponses et les dates).
5. Change la date `verifie` une fois la liste relue.

**L'encart de l'accueil** disparaît tout seul le lendemain du second tour (`tours` dans `sources.json`). Ses textes sont sous `encart` dans `fr.json` et `en.json`. Pour le retirer plus tôt, enlève la balise `<aside id="encart">` de `index.html`, puis la fonction `dessinerEncart` de `app.js` et la ligne qui l'appelle dans `afficher`.

## Les cartes du vote

- **Résultats de 2022 :** `presidentielle/2022.json` contient les voix, les inscrits et l'abstention de chaque département, recopiés des fichiers du ministère de l'Intérieur. Ils ne changeront plus. Les pourcentages sont calculés par `carte2022` dans `app.js`.
- **Sondage par zone :** le bloc `carte` de `presidentielle/sources.json`, à mettre à jour quand un nouveau sondage donne des résultats par zone.

## Le jeu des candidats

L'adresse est `#jeu`. Les questions sont dans `presidentielle/fr.json` et `en.json`, sous `jeu`. La réponse qui correspond à chaque candidat est dans `presidentielle/sources.json`, sous `jeu` aussi, avec sa source quand elle n'est pas déjà sur la page.

- **Le calcul :** la fonction `calculer` de `app.js`. Un point par réponse identique, divisé par le nombre de positions connues.
- **Si un candidat change d'avis :** change son `choix` et sa source.
- **Sans source, pas de position :** enlève le candidat de la question. Il ne sera ni avantagé ni pénalisé.
- **Rien n'est gardé :** les réponses sont dans la variable `partie`, qui disparaît avec la page.

## Voir le site sur un ordinateur

Il faut Python installé. Dans le dossier du site, lance `python3 -m http.server`, puis ouvre `http://localhost:8000`.
Un double-clic sur `index.html` ne suffit pas : le navigateur refuserait de lire `donnees.json`.
