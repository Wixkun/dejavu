# Fixtures locales Wixkun

`fixture.json` contient les œuvres, les suivis et les notes destinés au compte local Wixkun. `rapport-import.json` détaille les rapprochements et l’entrée sans équivalent TMDB. Ces fichiers restent locaux. Le mot de passe initial est conservé dans `.env.wixkun-local`, à la racine du projet. Il peut être changé dans **Mon compte**.

Les films cochés sont terminés et les autres sont à voir. Les films d’animation également présents dans MyAnimeList gardent la note de cet export. Pour les séries, les épisodes vus et les notes sont importés au niveau de la saison quand les deux catalogues concordent. Les notes différentes de parties réunies dans une saison TMDB figurent dans son avis privé. Les dates de visionnage restent vides.

Pour les animes, l’import copie la note de l’unique saison notée ou calcule la moyenne des saisons notées, arrondie au demi-point. Les hors-séries sont exclus du calcul. Lorsqu’une saison TMDB regroupe plusieurs parties notées séparément dans MyAnimeList, leur moyenne compte pour une seule saison. Une note globale déjà présente est conservée.

Pour les franchises, la fixture contient les longs-métrages déjà sortis de la collection principale. Elle inclut les deux volumes de Kill Bill et les trois OSS 117 avec Jean Dujardin.

## Recharger la fixture

`node fixtures/wixkun/render-sql.mjs` produit le SQL prévu pour une base locale vide dont Flyway a créé le schéma. Avec `--reset`, le SQL remplace les comptes et les suivis dans une seule transaction. Le fichier SQL attend la variable `WIXKUN_PASSWORD_HASH` dans l’environnement de `psql`, avec un hash BCrypt de coût 12. Vérifier la cible et sauvegarder sa base avant d’utiliser `--reset`.
