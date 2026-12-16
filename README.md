# 2,500 dots

A static site at [https://2500dots.com](https://2500dots.com) that redraws the 2,500-dot chart of global AI use. February 2026 is [Damian Player's original](https://x.com/damianplayer/status/2025234388137468387). December 2026 is an estimate. Months without a source are left blank.

The pages are separate HTML files: `/`, `timeline.html`, `tracker.html` and `methodology.html`. Netlify serves those files directly.

## Run it locally

```bash
npm install
npm test
npm run dev
```

`npm run dev` starts Vite. `npm test` checks that the data file is well formed and that the February and December 2026 figures still resolve to their published dot counts. `npm run build` writes the site to `dist/`.

## Deploy with GitHub and Netlify

1. Create a GitHub repository and push this project to it.
2. In Netlify, choose **Add new site**, then **Import an existing project**, and pick that GitHub repository. Authorise Netlify if it asks.
3. The build settings are already in `netlify.toml`. Netlify reads them on import:
   - Build command: `npm run build`
   - Publish directory: `dist`
   - Node: 22
4. If the import screen asks you to type them, use those same values. Deploy.

A push to the production branch builds the site again. You do not change the DNS when you add a month.

## Connect 2500dots.com

In the Netlify site, open **Domain management** and add `2500dots.com`. Netlify also adds `www.2500dots.com`. Set `2500dots.com` as the primary domain so `www` redirects to it. The canonical address of the home page is `https://2500dots.com/`.

Netlify then shows **Pending DNS verification** with the records for this site. Use those if they differ from the list below. At the registrar, for ordinary external DNS, Netlify's published records are:

| Host | Type | Value |
| --- | --- | --- |
| `www` | CNAME | the site's `something.netlify.app` name, shown on the Netlify domain screen |
| `@` (the bare domain) | ALIAS, ANAME, or flattened CNAME, if the DNS host supports one | `apex-loadbalancer.netlify.com` |
| `@`, if the DNS host has none of those | A | `75.2.60.5` |

Leave any mail records in place. DNS can take up to a day to propagate. Netlify issues the certificate after the records verify.

## Add a month

Open `data/months.json` and copy the December 2026 object.

- Set `id` to `YYYY-MM` and `date` to a day in that month.
- `users` is everyone who has used AI. It already includes people who pay and people on a coding scaffold. Do not add those groups again. Never-used and free-chatbot counts are calculated from `users`, `paid`, `coding` and the population.
- For an estimate, supply `scenarios.low`, `scenarios.central` and `scenarios.high`, each with `users`, `paid` and `coding` in millions. Leave out `dots`. The site rounds the dots so they total 2,500.
- For a published total, omit `scenarios` and set `dots` and `labels` instead. Use `"basis": "reported"` and `"estimate": false`.
- The February chart is the one case of `"basis": "original-chart"`. Its dots are the squares in the original image.
- Set `"basis": "interpolated"` and `"estimate": true` only when you mean to show a derived month. The tracker badges it as interpolated.
- Add `sourceIds`. Add any new source to `data/sources.json`, and put the same link on the methodology page.
- If you do not have a source, do not add the month. The tracker draws the gap.

A timeline point is a separate object in `data/milestones.json`.

- `sort` is `YYYY-MM-DD` and is only used to order the list. It is not shown.
- If the source has a day, set `date` to it and leave `dateLabel` null.
- If it does not, leave `date` null, set `dateLabel` to the words you want shown, and pick a `sort` value that places the point correctly. Do not invent a day in `dateLabel`.
- `kind` is `snapshot` (attach a `monthId`), `measurement`, or `context`.
- `body` should only say what the cited sources say.
- `sourceIds` must exist in `data/sources.json`.

Run `npm test`, commit, and push. Netlify publishes the new month from that push.
