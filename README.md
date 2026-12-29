# Déjà Vu

Déjà Vu est un catalogue et une bibliothèque privée de films, séries et animes. Le catalogue vient de TMDB. Les suivis, notes et avis personnels sont stockés dans PostgreSQL. Seules les moyennes et les quantités de notes communautaires sont publiques.

## Démarrage local

Prérequis : Docker avec Compose, Java 21, Maven 3.9, Node.js 22.18+ et npm. Copier `.env.example` vers `.env` à la racine et renseigner les valeurs privées. Compose charge le fichier automatiquement. Spring Boot lancé depuis l’IDE ou Maven attend ces variables dans son environnement.

| Variable | Rôle |
| --- | --- |
| `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD` | Base, compte applicatif et mot de passe PostgreSQL |
| `POSTGRES_PORT` | Port PostgreSQL local, 5432 par défaut dans l’override de développement |
| `DB_URL` | URL JDBC locale si la base ou le port diffère de `jdbc:postgresql://localhost:5432/dejavu` |
| `TMDB_TOKEN` | Jeton de lecture de TMDB, fourni exclusivement au serveur |
| `TMDB_ANIME_MIN_VOTES` | Seuil de votes du classement TMDB des animes, 100 par défaut |
| `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `ADMIN_DISPLAY_NAME` | Initialisation du premier administrateur sur base vide |
| `COOKIE_SECURE` | `true` derrière HTTPS. Choisir `false` pour un essai local en HTTP |
| `SPRING_PROFILES_ACTIVE`, `FRONTEND_PORT` | Profil Docker et port HTTP local de Nginx |

Depuis la racine, démarrer uniquement PostgreSQL. Le port est publié sur l’interface de boucle locale.

```sh
docker compose -f compose.yml -f compose.dev.yml up -d db
```

Configurer au minimum `POSTGRES_PASSWORD`, `TMDB_TOKEN`, `ADMIN_USERNAME` et `ADMIN_PASSWORD` dans la configuration de lancement Spring Boot, puis lancer :

```sh
cd back
mvn spring-boot:run
```

Dans un autre terminal :

```sh
cd front
npm ci
npm run dev
```

Vite transmet `/api` au backend sur `127.0.0.1:8080`. Définir `DEJAVU_DEV_API` dans le terminal Vite si le backend écoute sur une autre adresse. La variable frontend de la phase 1 est obsolète. Transférer le jeton vers l’environnement serveur avant de retirer l’ancienne valeur de la configuration locale. Les images publiques continuent de venir du CDN TMDB.

## Comptes privés

Le premier démarrage sur une base vide initialise l’administrateur si les deux variables d’identification sont présentes. Le mot de passe doit comporter au moins 12 caractères et tenir dans la limite de 72 octets de BCrypt. Une base déjà initialisée n’est pas modifiée par ces variables. Les retirer de l’environnement du service une fois le compte créé.

Se connecter avec ce compte, ouvrir **Mon compte → Administration**, puis créer les comptes membres. Communiquer les identifiants par un canal privé et inviter le membre à changer son mot de passe. Le changement de mot de passe invalide les sessions du compte. L’application utilise des sessions de huit heures, un cookie HttpOnly et SameSite=Lax, un jeton CSRF séparé et une limite temporaire des tentatives de connexion.

## Production avec Docker

Renseigner les variables de production dans un fichier `.env` privé, garder `COOKIE_SECURE=true` derrière HTTPS et lancer :

```sh
docker compose -f compose.yml config --quiet
docker compose -f compose.yml up -d --build
```

Nginx sert le build et transmet `/api` à Spring Boot sur le même domaine. Le backend et la base n’ont pas de port publié en production. PostgreSQL conserve ses données dans le volume `postgres-data` sur un réseau interne. Les clés des fichiers frontend ne contiennent aucun jeton TMDB.

Pour intégrer un Traefik existant, créer un fichier d’override local qui connecte uniquement `frontend` au réseau Docker externe de Traefik. Déclarer le routeur HTTPS pour le domaine voulu, le service de destination sur le port **8080** et le label `traefik.docker.network` avec le nom exact du réseau externe. Conserver les réseaux `app` et `data` du compose principal. Appliquer cet override après validation sur le VPS cible.

## Architecture et données

React Router, TanStack Query, i18next et CSS Midnight Cinema côté frontend. Spring Boot 3.5, Spring MVC, Security, JPA, JDBC, Flyway, RestClient et Caffeine côté backend. Flyway gère le schéma versionné et Hibernate le valide en lecture. Les mutations et agrégations SQL utilisent JDBC, avec transactions et vérification de version pour la progression.

```mermaid
erDiagram
  APP_USER ||--o{ USER_MEDIA : suit
  MEDIA ||--o{ USER_MEDIA : "données privées par membre"
  MEDIA ||--o{ SEASON : contient
  USER_MEDIA ||--o{ USER_SEASON : "suivi rattaché"
  SEASON ||--o{ USER_SEASON : "saison suivie"
```

- `media` utilise une clé interne et une identité unique `(tmdb_type, tmdb_id)`. Les séries et animes appartiennent au namespace TV. Les animes sont les séries d’animation d’origine japonaise d’après TMDB.
- `season` utilise une clé interne et le couple unique `(media_id, season_number)`. La saison 0 contient les hors-série. Les œuvres et saisons locales nécessaires aux suivis sont conservées comme référence, même durant une panne TMDB.
- `user_media` et `user_season` contiennent les données privées. La suppression d’une œuvre retire le suivi et les notes de son auteur. Les clés étrangères et contraintes d’unicité évitent les suivis orphelins et les doublons.
- Les métadonnées de référence sont stockées en anglais. Le catalogue, les fiches et les titres de la bibliothèque suivent le sélecteur FR/EN, initialisé selon les préférences du navigateur. Les titres français des œuvres suivies et de leurs saisons sont récupérés par lots en arrière-plan. La bibliothèque affiche les titres de référence tant que la traduction est indisponible et reste consultable et modifiable sans TMDB. Une tâche actualise par petits lots les métadonnées de suivi datant d’au moins 24 heures. La fiche de bibliothèque propose aussi une actualisation explicite.

### Règles de suivi

- Les films et saisons suivent quatre statuts indépendants. Une série ou un anime a un statut calculé. Dans l’ordre : saison actuelle en cours, toutes les saisons diffusées terminées, abandon intégral ou mélange terminé/abandonné sans saison diffusée restante, au moins une saison terminée avec du suivi restant, puis saison planifiée. Les saisons futures et spéciales ne bloquent pas le statut global. En l’absence de saison principale suivie, le statut reste neutre.
- L’ajout groupé **Toutes les saisons diffusées** est fondé sur les dates de première diffusion connues et exclut par défaut la saison 0. La sélection manuelle permet aussi de planifier une saison future. Les entrées déjà suivies sont conservées.
- Les épisodes sont suivis par compteur. Une progression positive démarre une saison prévue. Une saison dont la fin est confirmée est automatiquement terminée lorsque le total est atteint. Pour déterminer cette fin, le serveur utilise les dates des épisodes, le statut de la série, l’existence d’une saison ultérieure et les finales explicitement marquées par TMDB. Une saison en diffusion peut rester **À jour** sans être terminée.
- Une correction de total ne réduit jamais silencieusement le compteur. Une saison terminée est rouverte si de nouveaux épisodes diffusés dépassent le compteur. Les modifications utilisent une version, y compris les boutons ±1, afin qu’une double soumission ne puisse pas rejouer le même incrément.
- Les notes sont facultatives, de 1 à 10 par demi-point. Les moyennes SQL excluent les notes nulles. Les notes globales et de saison sont calculées séparément. Le classement départage les égalités par nombre de notes puis identifiant interne.
- Les statistiques lisent uniquement les données personnelles. Le temps compte les films terminés avec durée connue et les épisodes vus. Pour les épisodes sans durée connue, la moyenne de la même saison sert d’estimation lorsqu’elle existe. Les éléments sans durée exploitable et les œuvres terminées sans date de fin sont signalés séparément. Les genres peuvent se chevaucher.

## Routes et API

Pages du catalogue : `/`, `/search`, `/movies`, `/series`, `/anime`, `/trending`, `/popular`, `/top-rated`, `/releases`, `/upcoming`, `/discover`, `/about`. Fiches : `/movie/:id`, `/serie/:id`, `/anime/:id` et `/serie/:id/season/:number` ou `/anime/:id/season/:number`.

Pages privées : `/library`, `/library/movies`, `/library/series`, `/library/anime`, `/statistics`, `/account`, et `/admin` pour l’administrateur. La connexion se fait sur `/login`.

| Préfixe `/api/v1` | Opérations |
| --- | --- |
| `/auth` | GET `/csrf`, GET `/me`, POST formulaire `/login`, POST `/logout` |
| `/account`, `/admin` | PUT `/password`, GET et POST `/users` sous `/admin` |
| `/catalog` | GET recherche, tendances, listes, discovery, genres, options, collections, fiches et saisons. Les fiches utilisent `movie` ou `tv` et les identifiants TMDB. Le suffixe `/watch-offers` liste les disponibilités en France par type d’offre pour une sélection de plateformes directes, avec attribution à JustWatch. `/free-watch-offers` reste disponible pour leurs offres gratuites |
| `/library` | GET bibliothèque (`language=fr` ou `language=en`), `/summary` et `/tracking/{movie\|tv}/{tmdbId}` |
| `/library/media` | POST avec référence TMDB, GET/PATCH/DELETE `/{id}`, POST `/{id}/seasons` et `/{id}/refresh` |
| `/library/collections` | POST `/{id}/films` ajoute en une fois les films sélectionnés d’une collection TMDB, avec un statut commun et des notes individuelles facultatives |
| `/library/seasons` | POST avec référence TMDB et numéro de saison, PATCH/DELETE `/{id}`, POST `/{id}/progress` |
| `/community` | GET `/top-rated`, POST `/ratings/batch` (maximum 100 références) |
| `/statistics/me` | GET statistiques de l’utilisateur connecté |

Les identifiants dans `/library/media/{id}` et `/library/seasons/{id}` sont les clés internes des œuvres et saisons communes. L’autorisation s’applique toujours au suivi de l’utilisateur issu de la session. Une création utilise `reference: { tmdbType: "MOVIE" | "TV", tmdbId, seasonNumber? }`. Les mutations requièrent le header renvoyé par `GET /auth/csrf`. Les éditions transmettent les champs personnels et la `version` lue, les suppressions passent `?version=`, et une progression transmet `{ delta, version }`. Un conflit renvoie HTTP 409.

## Sauvegarde et restauration

Depuis la racine, créer une sauvegarde PostgreSQL au format custom, puis copier le fichier hors du conteneur. Exemple avec les valeurs `dejavu` de la base et de l’utilisateur.

```sh
docker compose -f compose.yml exec -T db pg_dump -U dejavu -d dejavu -Fc -f /tmp/dejavu-backup.dump
docker compose -f compose.yml cp db:/tmp/dejavu-backup.dump ./dejavu-backup.dump
```

Conserver ce fichier dans un emplacement privé, idéalement chiffré et hors du VPS. Pour vérifier une restauration, copier l’archive dans le conteneur et créer **une nouvelle base** distincte avant d’exécuter `pg_restore`. L’exemple restaure sans écraser la base active.

```sh
docker compose -f compose.yml cp ./dejavu-backup.dump db:/tmp/dejavu-restore.dump
docker compose -f compose.yml exec -T db createdb -U dejavu dejavu_restore
docker compose -f compose.yml exec -T db pg_restore -U dejavu --exit-on-error --no-owner -d dejavu_restore /tmp/dejavu-restore.dump
```

Tester les migrations sur cette copie avant toute bascule. Ne jamais utiliser `docker compose down -v` sur une pile contenant des données à conserver.

## Validation

- Depuis `front`, exécuter `npx tsc -b`, `npm run lint` et `npm run build`.
- Depuis `back`, exécuter `mvn test` puis `mvn package`. Le test REST intégré utilise PostgreSQL via Testcontainers et simule TMDB. Il peut aussi utiliser une base PostgreSQL **de test vide** nommée `dejavu_test` via `DEJAVU_TEST_DB_URL`, `DEJAVU_TEST_DB_USER` et `DEJAVU_TEST_DB_PASSWORD`. Recréer cette base de test entre deux exécutions.
- Depuis la racine, exécuter `docker compose -f compose.yml config --quiet`.
- Le test navigateur `npm run test:smoke` utilise une pile locale jetable avec TMDB actif. Définir `DEJAVU_SMOKE=1`, `DEJAVU_SMOKE_URL`, `DEJAVU_SMOKE_USER` et `DEJAVU_SMOKE_PASSWORD` avec le compte admin de cette pile. Le test crée un membre temporaire, ajoute des œuvres et modifie son mot de passe. Exécuter `npx playwright install chromium` ou définir `DEJAVU_BROWSER_CHANNEL=msedge` si Edge est installé.

## Limites et attribution

La bibliothèque d’un membre est chargée en une requête et défile sur une seule page par catégorie. Dans la vue « Tout », les œuvres sont classées par statut puis par titre par défaut. Les dates, épisodes et durées dépendent des informations disponibles dans TMDB. Les listes personnalisées, les revisionnages, le suivi épisode par épisode et la publication d’avis sont hors périmètre.

Les données et les visuels sont fournis par [The Movie Database](https://www.themoviedb.org). Le logo officiel et l’attribution sont affichés dans le pied de page et dans À propos, selon les [règles TMDB](https://developer.themoviedb.org/docs/faq).

> This product uses the TMDB API but is not endorsed or certified by TMDB.
