# ydradmin

Interface d'administration (Vue 3 + Vite + Pinia + Bootstrap) de l'API Yu-Gi-Oh! Destiny Reborn.

## Prérequis

- Node.js `^20.19.0` ou `>=22.12.0`, npm.
- L'API (`../../newkryproject`) installée et lancée : voir son README.
- Un compte administrateur sur cette API : `php bin/console app:create-user <nom> <mot de passe> <e-mail> --admin` dans `../../newkryproject`.

## Installation

```sh
npm install
cp .env.example .env   # puis renseigner VITE_API_URL
```

`VITE_API_URL` est l'adresse de l'API suivie de `/api` :

- en local : `http://localhost:8123/api`, serveur PHP lancé dans `../../newkryproject` avec `php -d xdebug.mode=off -S 127.0.0.1:8123 -t public` ;
- **`localhost` obligatoire**, comme l'admin : avec `127.0.0.1` ou le virtual host WAMP `yugiohdestinyreborn`, le navigateur voit deux sites différents et n'envoie pas le cookie de session.

La session est un cookie `HttpOnly` posé par l'API (détail : `../../newkryproject/docs/users.md`, « Connexion et sessions »), séparé de celui du site public. L'adresse exacte de l'admin doit être dans `ADMIN_URL` côté API.

## Lancer l'admin

```sh
npm run dev
```

L'admin est sur http://localhost:5173 ; se connecter avec le compte administrateur.

## Scripts

| Commande             | Description                                     |
| -------------------- | ----------------------------------------------- |
| `npm run dev`        | Serveur de développement                        |
| `npm run build`      | Type-check puis build de production             |
| `npm run type-check` | Vérification des types (`vue-tsc`)              |
| `npm run lint`       | ESLint (avec correction automatique)            |
| `npm run format`     | Prettier                                        |
| `npm run gen`        | Régénère les types depuis l'API (nécessite PHP) |
| `npm run test:unit`  | Tests unitaires (Vitest)                        |
| `npm run test:e2e`   | Tests e2e (Playwright)                          |

## Types générés depuis l'API

```sh
npm run gen   # exporte le schéma OpenAPI depuis ../../newkryproject puis régénère les types
```

- `openapi/openapi.json` et `src/types/openapi.d.ts` sont générés et commités.
- `src/types/api-types.ts` expose des alias lisibles (`CardInput`, `ApiCard`, ...). Les `*Form` sont ces types d'entrée.
- `src/types/conformance.ts` vérifie à la compilation que les modèles écrits à la main restent compatibles avec le schéma : après un `npm run gen`, un échec de `npm run type-check` signale une évolution de l'API.

## Conventions

- **Icônes** : seules les icônes enregistrées dans `src/icons.ts` sont embarquées (bundle allégé). Toute nouvelle icône FontAwesome doit y être ajoutée.
- **Routes** : chargées à la demande (`src/helpers/router.ts`). Une route inconnue affiche `NotFoundView`.
- **Stores / listes / modales** : `createResourceStore` (stores CRUD), `useListView` + `SortableHeader` (listes), `FormModal` + `useSubmit` (formulaires en modale).
- **Slug** : généré par l'API depuis le nom ou le titre (cartes, extensions, tags, actualités, animés, mangas, films, jeux vidéo, personnages, rulings, decks), affiché sous le nom dans les listes, en lecture seule : il ne figure dans aucun formulaire ni aucune écriture.
- **Textes alternatifs** : `ImageAltField` (255 caractères, règle `imageAltRule`, vide envoyé à `null` par `toNullableText`) pour la couverture des actualités (`imageAlt`), la jaquette et l'image du titre des films (`coverImageAlt`, `titleImageAlt`), la photo et la bannière des personnages (`photoAlt`, `bannerAlt`) ; les blocs image et les images de carrousel ont leur `alt` (500 caractères). Une image présente sans alt est signalée (traitée comme décorative par le site), sans bloquer l'enregistrement.
- **Description pour les moteurs** (`metaDescription`, 320 caractères au plus, facultative) : composant `MetaDescriptionField` (compteur, règle `metaDescriptionRule`) dans les formulaires des cartes, extensions, actualités, catégories d'actualités, animés, mangas, films, jeux vidéo, personnages, rulings et tags. Le texte est envoyé sans espaces de bord ; vide, il part à `null` (`toMetaDescription`) : la clé disparaît alors des réponses et le site public reprend un texte de repli (chapô, description, synopsis, résumé). Les actualités ont aussi un **auteur affiché** (`authorName`, 120 caractères, texte libre sans lien avec un compte).

## Contenu éditorial (actualités)

- Pages `/content/actuality` (liste), `/content/actuality/new` et `/content/actuality/:id` (édition), `/content/actuality_category`.
- Le contenu d'une actualité est une liste de blocs ; le format est décrit dans `../newkryproject/docs/content-blocks.md`. L'OpenAPI type `blocks` de façon générique : les types sont écrits à la main dans `src/types/content-blocks.ts` (à tenir à jour avec cette doc).
- L'éditeur est dans `src/components/content/` : `BlockEditor` (liste glisser-déposer récursive, `vue-draggable-plus`), `BlockItem` (un bloc) et `RichTextEditor` (TipTap pour les champs HTML).
- Les blocs reçoivent un `uid` côté éditeur (clé du glisser-déposer) retiré par `toApiBlocks`, qui omet aussi les champs vides : l'API refuse les champs inconnus.
- Les erreurs 422 (`blocks[2].children[0].content`) sont rattachées au bloc fautif.
- Le bloc « Liens externes » (`links`, 1 à 50 liens avec titre, adresse, type libre et description) remplace les médias externes : il est utilisable dans tous les contenus en blocs. Les animés, mangas et personnages n'ont pas de contenu en blocs et donc pas de liens.
- Modération des commentaires : `/content/actuality_comment` (ressource `actuality_comments`, administrateurs uniquement). Pas de création ; on peut modifier le texte, masquer/ré-afficher (`hidden`) et supprimer. L'auteur n'est qu'un pseudo (le compte utilisateur n'est pas exposé). Supprimer une actualité qui a des commentaires renvoie un 409 : supprimer les commentaires d'abord.
- Smileys : `/content/smiley`. Un code unique de 10 caractères maximum (ex. `:)`) et une image facultative, utilisable par un seul smiley (422 sinon). Supprimer un smiley ne supprime pas le fichier.

## Utilisateurs

- Page `/users` (ressource `users`, administrateurs uniquement) : liste filtrable par nom et email, création, modification, suppression. Le mot de passe n'est jamais lu ; à l'écriture (`plainPassword`) il est obligatoire à la création et, laissé vide à la modification, il reste inchangé.
- Rôles : `ROLE_USER`, `ROLE_MEDIATOR` (équipe de médiation des échanges) ou `ROLE_ADMIN` (qui inclut la médiation) uniquement. L'API refuse qu'un administrateur retire son propre rôle (422) ou supprime son propre compte (403) : l'interface verrouille le rôle de son compte et masque sa suppression. Un compte qui a des commentaires renvoie un 409 à la suppression : supprimer d'abord ses commentaires.
- Bannissement : champ `banned` (modale ou bouton « Bannir » avec confirmation dans la liste, filtre Statut). Un compte banni ne peut plus se connecter ; ses commentaires restent, à masquer via la modération. Impossible de bannir son propre compte (verrouillé dans l’interface, 422 côté API).
- Impersonation : le bouton clé « Se connecter en tant que » (masqué pour soi, les administrateurs et les comptes bannis) génère via `POST /users/{id}/impersonate` un jeton du joueur valable 15 minutes, affiché dans une modale avec un bouton Copier. L'admin garde sa propre session (ses écrans exigent ROLE_ADMIN et ne servent pas sous l'identité d'un joueur) : le jeton sert à tester le site public. Il n'est jamais stocké, il disparaît à la fermeture de la modale.
- E-mail : la colonne « E-mail » (Confirmé / En attente) reflète `emailVerified`. Filtre « E-mail » dans la liste. Les comptes créés par l’inscription publique démarrent non confirmés et ne peuvent pas se connecter ni être impersonnés ; la case « Adresse e-mail confirmée » de la modale permet de les confirmer à la main (comptes créés par l’admin : confirmés d’office).
- Collection : la colonne « Collection » indique si le joueur a rendu sa collection publique (`collectionPublic`, lecture seule : il le règle lui-même via `PATCH /me`).
  & (le type `User` désigne l'utilisateur connecté, lu sur `/me`).

## Collection

- Sociétés de gradation : page `/card_management/grading_company` (ressource `grading_companies`, lecture publique, écriture réservée aux administrateurs). Un nom unique de 100 caractères maximum, utilisé par les cartes gradées des collections des joueurs.
- Prix de référence : page `/card_management/card_price` (ressources `card_prices` et `card_price_histories`, lecture publique, écriture réservée aux administrateurs). Un prix par impression et par rareté, en euros à deux décimales : la valeur d'un exemplaire non gradé dans les échanges quand le joueur n'a pas fixé la sienne. Filtres par nom et référence de carte (recherche partielle), rareté et extension ; tri par référence. En création, la rareté se choisit parmi celles de l'impression ; en édition, seul le montant change. L'API ajoute un point d'historique à chaque création ou changement de montant ; le bouton « Historique » les liste avec leur écart, à partir d'une date (`recordedAt[gte]`). Supprimer un prix garde son historique. Import CSV (« Importer un CSV ») : fichier ou texte collé, envoyé en JSON `{content, commit}` à `POST /card_prices/import` ; colonnes `reference`, `rarity` (nom, facultatif si l'impression n'en a qu'une), `price`, séparateur `;` ou `,`, 5000 lignes au plus. Un aperçu (`commit: false`, rien n'est écrit) montre les créations, modifications, lignes inchangées et erreurs par numéro de ligne (en-tête = 0) ; « Enregistrer » (`commit: true`) écrit les lignes valides. Modifier le contenu oblige à refaire l'aperçu.
- Les collections, listes de souhaits et doubles sont gérés par les joueurs depuis le site public ; l'admin ne les consulte pas. Pour qu'une impression puisse y figurer (ou être importée en CSV), renseigner son `code` et ses raretés dans la modale de carte.

## Decks

- Page de modération `/decks` (ressource `decks`) : liste filtrable (nom, auteur, format, public, masqué), résumé des cartes par section, bascule masquer/afficher (PATCH `{hidden}` seul : le reste du deck appartient au joueur), suppression, et feuille de tournoi PDF.
- Trois PDF par deck, pour contrôle : feuille de tournoi (`sheet`, en-tête facultatif prénom/nom/pays/COSSY saisi dans le panneau au-dessus de la liste), liste simple (`list`) et planche de proxies (`proxies`). Chacun exige une session ouverte : il est téléchargé via `fetchWrapper.getBlob` puis ouvert dans un nouvel onglet (un lien direct n'enverrait pas l'en-tête `Origin` exigé par l'API).
- Le sous-type de carte a un indicateur `extraDeck` (Fusion, Synchro, Xyz, Lien) qui sert à ranger les cartes dans l'Extra Deck.
- Les règles de validation viennent des formats de jeu, groupes de cartes, restrictions (limites 0/1/2 par format) et des formats liés aux extensions : tout se saisit dans les pages « Formats de jeu », « Restrictions » et la modale d'extension.

## Échanges

- Page de modération `/trades` (ressource `trades`, l'administrateur voit tous les échanges) : liste filtrable par statut, proposeur et destinataire, triable par identifiant et date de modification, avec un badge « Partiel » quand une carte n'est pas arrivée.
- Le détail s'ouvre dans une modale : statut, tour de réponse, confirmations, valeur indicative de la proposition en cours (`balance`, jamais bloquante), lignes groupées par proposition (la plus récente en premier, « En cours » pour la révision courante), colonne « Reçu / Quantité » pour un échange terminé ou partiel, fil de messages (`/trade_messages?trade=`, texte brut) et évaluations (`/trade_ratings?trade=`).
- Le bouton « Annuler l'échange » (avec confirmation) appelle `POST /trades/{id}/cancel`, visible tant que l'échange est en négociation ou accepté : les cartes mises de côté sont libérées et les listes de souhaits restaurées. Un 409 (déjà terminé, refusé ou annulé) s'affiche tel quel. L'administrateur ne peut ni accepter, ni refuser, ni confirmer à la place des joueurs.
- Médiation : colonne et filtres « Médiation » (À traiter, Pris en charge) et « Médiateur » dans la liste. Dans le détail, « Prendre en charge » (demande en attente) et « Remettre dans la file » (échange pris en charge) ; le médiateur en charge peut aussi écrire dans la conversation (formulaire visible pour lui seul, l'API refuse les autres) et annuler l'échange. Un médiateur non administrateur ne voit que les échanges dont la médiation a été demandée.
- Pour un échange terminé, le détail indique pour chaque joueur si l'échange a mis à jour sa collection (`proposerUpdatesCollection`, `recipientUpdatesCollection`).
- Navigation du médiateur : un compte `ROLE_MEDIATOR` sans `ROLE_ADMIN` n'a que la page Échanges (menu réduit, redirection vers `/trades` après connexion et depuis toute autre route). Les rôles sont lus sur `GET /me` (`roles`) : c'est une commodité d'affichage, l'API reste l'autorité.

## Animés et mangas

- Pages sous `/anime_manga` : animés (et leur page « Structure » : saisons, arcs, liens arc/saison), mangas, épisodes, chapitres, personnages, genres, signes astrologiques. Le contrat est décrit dans `../newkryproject/docs/anime-manga.md`.
- Épisodes et chapitres réutilisent l'éditeur de blocs des actualités (`useBlockContent`) et ont un état brouillon (`visible: false`). Leurs personnages se gèrent avec `AppearanceEditor` (`/api/episode_characters`, `/api/chapter_characters`) ; la liste des cartes avec compteur vient de `GET /api/{ressource}/{id}/cards` (hors OpenAPI, typée à la main dans `types/models/Appearance.ts`).
- Films (`/anime_manga/movie`, `../newkryproject/docs/movies.md`) : même modèle que les épisodes (blocs, brouillon, personnages et cartes via `AppearanceEditor kind="movie"`), avec en plus jaquette et image du titre, personnage principal et position.
- Personnages principaux : un manga a une page `/anime_manga/manga/:id` (personnages avec position et statut de principal) et un arc a un panneau « Personnages » dans la structure de son animé. Ces listes ne sont pas dans le détail du manga ou de l'arc : `LinkedCharacters` les lit par filtre (`/api/manga_characters?manga=<id>`, `/api/arc_characters?arc=<id>`).
- Fiches (animés, mangas, personnages) : le contenu en blocs (liens externes compris) se modifie depuis la fiche (`/anime_manga/anime/:id`, `/anime_manga/manga/:id`, `/anime_manga/character/:id`) avec `ContentEditor`, qui n'envoie que `blocks` (les autres champs restent dans la modale). Pas de brouillon sur ces trois fiches. Le détail (avec `blocks` et `media`) a un schéma distinct de la liste (`ApiAnimeDetail`...).
- Les relations sont lues sous la forme `{ @id, id }` seulement : les libellés (nom de l'animé, arc, saison...) sont reconstruits côté admin à partir de listes chargées.

## Catalogue

- Chaque page du catalogue (`/card_management`) a une modale de création/modification et un bouton de suppression (`useRemoveAction`) : si l'élément est encore référencé, l'API répond 409 et son message est affiché tel quel.
- Formats de jeu et restrictions (nombre d'exemplaires d'un groupe de cartes dans un format : 0, 1 ou 2) : `/card_management/game_format` et `/card_management/restriction`. Le lien extensions ↔ formats se règle depuis la modale de l'extension (`gameFormats`, la liste remplace l'existant) ; la liste des formats affiche leurs extensions.
- Rulings (`/card_management/ruling`, `../newkryproject/docs/rulings.md`) : le lien avec les cartes appartient à la carte abstraite ; il se règle depuis le ruling (sélecteur de cartes) ou depuis la modale de la carte abstraite. Dans les deux cas la liste envoyée remplace l'existant (`[]` détache tout).
- Les icônes (types et sous-types de carte, extensions, attributs de monstre, signes) sont lues avec leur `contentUrl` : `MediaThumb` affiche l'icône actuelle dans les modales.

## Jeux vidéo

- Pages sous `/video_game` : jeux (liste filtrable, création/édition) et supports. Le contrat est décrit dans `../newkryproject/docs/video-games.md`.
- Un jeu a un résumé court en texte brut, un état brouillon (`visible`) et son contenu (présentation et test) en blocs, avec le même éditeur que les actualités. Ses personnages se gèrent avec `CharacterLinks` (`/api/video_game_characters`) ; la fiche d'un personnage liste ses jeux (`GET /api/video_games?character=<id>`).
- Les relations sont lues avec un libellé (`{ @id, id, name }`, `seasonNumber`, `title`...) : types `NamedRef`, `SeasonRef`... dans `types/models/Ref.ts`.

## Sécurité

- La session est un cookie `HttpOnly` : aucun script ne peut le lire, et aucun jeton n'est gardé dans le navigateur. Une faille XSS pourrait quand même agir avec la session ouverte. Ne jamais utiliser `v-html` avec du contenu venant de l'API (le BBCode des cartes doit être converti puis assaini avant affichage).
- Un 401 de l'API déconnecte l'utilisateur ; un 403 (droits insuffisants) ne le déconnecte pas. Une panne ou une coupure réseau pendant la vérification de la session n'est pas une déconnexion : la page de connexion le dit et propose de réessayer.
- En production, `VITE_API_URL` doit pointer vers une URL HTTPS.
- `npm audit --omit=dev` ne remonte aucune vulnérabilité ; les alertes restantes concernent des outils de développement (vitest, eslint, etc.).

## Backend

L'API (Symfony / API Platform) se trouve dans `../newkryproject`.
