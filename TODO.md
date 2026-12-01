# TODO — what is still open

State on 2026-11-30: v1.2 complete (Tasks 1–17), last commit `3ba275b`, pushed.
Specs in `specs/`; modes and workflows in `README.md`.

## Before Saturday (capture day at the houses)

1. **Start the notebook app in normal mode** (nothing is running now). In `notebook/`:
   `npm run build && npm run start`
   (no `MONGODB_DB` / `DATA_DIR` on the command line → database `ondesta`, bucket `ondesta`).
   Check: the header shows the real pending count, not the sample items.
2. Connect the phone to the notebook hotspot and check "Item salvo" on one test capture,
   then delete that test item before publishing.

## Open checks

- **Slideshow thumbnails:** add 2–3 sample items with 2–3 photos each (sample mode),
  publish, and check the thumbnails in the slideshow on http://localhost:3001.
- **First real publish:** after Saturday, click "Publicar" (normal mode) and check
  https://ondesta.vercel.app shows the real items with categories.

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

## Never commit

`categorias.txt`, `operacao.txt`, `.env.local`, vim swap files.
