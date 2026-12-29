# Identité graphique de DéjàVu

DéjàVu emprunte au programme de cinémathèque sa hiérarchie et au billet imprimé ses repères. Trois pistes ont guidé le choix. L’affiche de festival donnait la priorité aux aplats de couleur, la revue de cinéma à la typographie, et le billet à la géométrie. Le programme de cinémathèque réunit ces idées tout en gardant la place centrale des affiches et des backdrops.

## Marque et typographie

- Le wordmark **DÉJÀVU** est dessiné en SVG. Le double D évoque deux images successives. Le symbole peut vivre seul en favicon et les deux SVG s’utilisent en monochrome.
- **Bricolage Grotesque** donne sa silhouette aux grands titres. **DM Sans** sert aux interfaces et aux textes. Une monospace système ponctue les dates, les index de navigation et les métadonnées courtes.
- Les polices de l’interface sont distribuées avec le frontend sous licence SIL Open Font License. Le japonais et les autres écritures s’appuient sur les polices système. [Licences des polices](front/public/font-licenses.txt)

## Couleurs et formes

- Encre #171614, surface #201E1B, papier #F2EADC. Ces trois tons structurent l’interface.
- Le corail #F3715C identifie les actions principales et les repères de marque. Le film reprend le demi-cercle corail, la série le damier bleu #9AB0F0 et l’anime l’étoile jaune #EEC461. Chaque symbole accompagne un libellé lorsque la catégorie est utile.
- Les découpes et les pointillés marquent les transitions du programme, les dates de visionnage et les panneaux de suivi. Les affiches restent rectangulaires et conservent leurs couleurs.

Les variables et les styles partagés résident dans [index.css](front/src/index.css). Le wordmark, les pictogrammes et leur composition se réutilisent via [Brand.tsx](front/src/components/ui/Brand.tsx). Les notes TMDB utilisent les tokens dédiés qui préservent leurs couleurs et leur typographie. Le logo officiel et la mention d’attribution restent ceux du projet existant.
