# job-alerts

Chaque matin vers 8 h (Argentine), lit plusieurs sites d'emploi, garde les offres de développement
à temps partiel ou en contrat (hors temps plein, WordPress et Java) ouvertes à l'Argentine, et envoie les nouvelles par email.
L'email présente d'abord les offres en anglais, puis celles dans d'autres langues.
Un email part s'il y a du nouveau, si une source tombe en panne, et le lundi pour le bilan.

## Mise en ligne

1. Pousser ce dossier dans un dépôt GitHub **privé**, puis l'importer dans Vercel (Framework : Other).
2. Vercel > Storage : ajouter **Upstash Redis** et le relier au projet. Les variables Redis s'ajoutent seules.
3. Vercel > Settings > Environment Variables :
   - `GMAIL_USER` : l'adresse Gmail
   - `GMAIL_APP_PASSWORD` : un mot de passe d'application (https://myaccount.google.com/apppasswords, validation en deux étapes requise)
   - `CRON_SECRET` : une longue chaîne aléatoire
   - `MAIL_TO` : facultatif, si le destinataire est une autre adresse
4. Redéployer, puis tester.

## Tester

En local, avec les vrais sites, sans email : `npm install` puis `npm run dry` (Node 22 ou plus).

En ligne, sans email (enlever `?dry=1` pour envoyer vraiment). Dans PowerShell :

    Invoke-RestMethod "https://TON-PROJET.vercel.app/api/cron?dry=1" -Headers @{ Authorization = "Bearer TON_CRON_SECRET" }

## Ajouter une API

1. Créer `src/sources/monapi.ts` :

```ts
import { stripHtml } from "../core/text.js";
import { jsonSource, toDate } from "./helpers.js";

export const monapi = jsonSource<any>({
  id: "monapi",                    // unique, à ne plus changer ensuite
  name: "Mon API",
  requiredEnv: ["MONAPI_KEY"],     // facultatif : sans la clé, la source est ignorée
  urls: () => ["https://api.exemple.com/jobs"],
  headers: (env) => ({ authorization: `Bearer ${env.MONAPI_KEY}` }),
  items: (body) => body.results,
  map: (j) => ({
    id: String(j.id), title: j.title, company: j.company, url: j.url,
    description: stripHtml(j.description ?? ""),
    location: j.location ?? "", employmentType: j.type ?? "", tags: [],
    publishedAt: toDate(j.date),
  }),
});
```

2. L'ajouter à la liste dans `src/sources/index.ts`.

Si l'API est paginée par `page=2`, ajouter `maxPages: 4`.
Pour un flux RSS, utiliser `rssSource`. Pour un cas particulier, écrire un objet `JobSource` à la main.
Filtres, doublons, délais, pannes et email s'appliquent automatiquement.
Pour couper une source sans toucher au code : `DISABLED_SOURCES=remoteok`.

## Régler les filtres

Tout est dans `src/config.ts` : mots-clés, technologies exclues, lieux, points, ancienneté maximale, nombre d'offres par email.

## Conditions des sources

Usage personnel. Garder le nom du site et son lien d'origine dans l'email, et ne pas republier les offres ailleurs.
