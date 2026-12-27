# TODO — what is still open

State on 2026-12-05: first real capture done ("Casa das conversas", 13 items) and published; the site serves
bucket `ondesta` (Vercel `CATALOG_URL` switched back). Specs in `specs/`; modes and workflows in `README.md`.

## Open checks

- **Publicar pending (2026-12-06):** "vitrô furado a bala" (renamed from "vitro") and "calota de Landau" set to
  Decoração in the database; the live site shows them only after Publicar in the notebook.
- **"Navegar" (infinite grid) on a real tablet:** drag and tap pass in an emulated touch tablet (2026-12-06);
  real hardware still untried.

## Owner actions (dashboards, money)

- **OpenRouter credit limit** on the key: `qwen/qwen3.7-flash` is paid, and
  `/api/relacionados` is only guarded by same-origin (a script can still call it).
- **Domain `.com.br`:** when the marketing campaign starts (r2.dev has a rate limit;
  fine for 1–2 visitors now).

## Cleanup (only when asked)

- Sample data: database `ondesta_sample`, `~/OndEsta-sample`, bucket `ondesta-test`.

## Known shortcuts (upgrade when the condition happens)

- `notebook/lib/publish.ts:106` — a deleted house keeps its last `house-<id>.json`; matters only if houses become deletable.
- `notebook/lib/publish.ts:122` — one publish can remove ≤1000 photos; batch if ever more.
- `notebook/app/PublishButton.tsx` / `actions.ts` — the publish lock is per running app; a CLI `npm run publish` at the same moment is not blocked.
- `web/app/page.tsx:7` — whole catalog filtered in the browser; move filtering to the server past ~2000 items.
- `web/app/api/relacionados/route.ts:53` — no per-IP rate limit; add one if the OpenRouter bill shows abuse.
- `web/lib/catalog.ts:3` — types copied from the notebook; share a package if they drift.
- `web/app/infinito/page.tsx` — the grid is hidden by CSS below 768 px, so a phone opening `/infinito` still loads the photos.
- R2 CORS (both buckets) allows only `ondesta.vercel.app` and localhost:3000/3001, plus `https://www.vivogarimpo.art.br` on the production bucket: add a new site domain there, or the grid shows empty tiles.

## Never commit

`categorias.txt`, `operacao.txt`, `.env.local`, vim swap files.
