# mlsANIME

Site de streaming d'animes et de lecture de scans en français, construit avec TanStack Start. Deux sources sont reliées, récupérées côté serveur par scraping (pas d'API officielle, donc le site peut casser si une source change) :

- **Anime-Sama** (`anime-sama.tv`) : animes VOSTFR/VF, épisodes, lecteurs vidéo, planning et scans.
- **Toonaki** (`toonaki.com/fr`) : manhwas, webtoons et mangas VF — nouveautés, tops, catalogue, recherche, fiches et chapitres. La lecture des planches se fait sur toonaki.com (compte gratuit requis) : l'app ouvre le chapitre dans un nouvel onglet, et propose un bouton « Voir sur Anime-Sama » pour retrouver une éventuelle fiche équivalente.

## Fonctionnalités

- Accueil avec tendances, animes en français et grands classiques
- Catalogue paginé et recherche (avec repli sur AniList pour deviner les slugs), filtres par genre, tri et années
- Lecteur vidéo : raccourcis clavier (espace, ←/→, J/L, ↑/↓, M, F, I, N/P, < >), mini-lecteur, vitesse mémorisée par série, qualité des flux adaptatifs, épisode suivant automatique
- Lecteur de scans : défilement ou page par page, sens de lecture droite → gauche, double page sur grand écran
- Suivi : statuts (À voir, En cours, Terminé, Abandonné), calendrier « Mes séries », notifications de sorties (app ouverte)
- Fiche d'un anime : synopsis, saisons, épisodes
- Lecture en VOSTFR ou VF
- Sélecteur de lecteurs : tous les lecteurs d'un épisode sont proposés, et le site bascule sur le suivant si un lecteur échoue
- Bibliothèque : favoris (les deux sources) et reprise de lecture, stockés dans le navigateur
- Filtre par source (« Toutes », « Anime-Sama », « Toonaki ») dans Explorer et la recherche rapide

## Lecteurs vidéo

| Lecteur                     | Traitement                                                  |
| --------------------------- | ----------------------------------------------------------- |
| Sibnet                      | flux MP4 direct, via le proxy du site                       |
| ansembed, vidmoly, vidspeed | flux HLS direct, via le proxy du site                       |
| Sendvid                     | flux MP4 direct ; les vidéos supprimées (404) sont masquées |
| embed4me et autres          | affichés dans une iframe (« intégré »)                      |

Les flux directs sont vérifiés avant d'être proposés et passent par `/api/proxy`, qui ajoute le `Referer` exigé par les hébergeurs. Un lecteur qui ne peut pas être résolu en flux direct est proposé en iframe, sans enregistrement de la progression.

## État du service

`/status` (et `/api/health` en JSON) contrôle en direct les deux sources et AniList. Quand une source est dégradée ou en panne, un bandeau s'affiche sur le site ; une panne d'Anime-Sama est signalée en « source indisponible », une panne de Toonaki en « service dégradé ».

## Prérequis

- Node.js 22 ou plus récent
- npm

## Démarrage

```bash
npm install
npm run dev
```

Le site est servi sur http://localhost:8082.

## Scripts

| Commande                | Rôle                                                                                                                                                                  |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run dev`           | serveur de développement (port 8082)                                                                                                                                  |
| `npm run build`         | build de production                                                                                                                                                   |
| `npm run preview`       | prévisualisation du build                                                                                                                                             |
| `npm test`              | tests hors-ligne : parseurs du scraping sur fixtures (`src/lib/anime/__fixtures__/`), progression, langue, sauvegarde                                                 |
| `npm run test:contract` | tests « live » : quelques requêtes réelles vers les deux sources, vérifient que les scrapers leur correspondent encore (aussi lancés chaque jour par GitHub Actions) |
| `npm run typecheck`     | vérification TypeScript                                                                                                                                               |
| `npm run lint`          | ESLint                                                                                                                                                                |
| `npm run format`        | Prettier                                                                                                                                                              |
| `npm run visual`        | contrôle visuel mobile et bureau, thèmes clair et sombre (serveur de développement lancé, Chrome installé) : invariants de mise en page + captures dans `qa/screens/` |

## Structure

```
src/
  routes/                pages et route proxy (/api/proxy)
  components/            composants, dont le lecteur vidéo (video-player.tsx)
  lib/anime/
    anime-sama.server.ts scraping et résolution des lecteurs (serveur uniquement)
    toonaki.server.ts    scraping du catalogue et des fiches Toonaki (serveur uniquement)
    toonaki.parsers.ts   parseurs purs du HTML Toonaki
    sources.ts           registre des deux sources et préfixe des identifiants
    functions.ts         fonctions serveur appelées par les pages
    library-store.ts     favoris et progression (zustand)
```

## Technologies

TanStack Start, TanStack Router et Query, React 19, Tailwind CSS 4, Radix UI, hls.js, Zustand, Nitro (déploiement Vercel).

## Avertissement

Ce projet n'héberge aucun contenu vidéo. Il relaie des liens publiés par des sites tiers, dont l'accès et la légalité dépendent de ta juridiction. Utilise-le à tes risques.
