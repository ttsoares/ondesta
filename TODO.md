# TODO — what is still open

State on 2026-11-30: v1.2 complete (Tasks 1–17), last commit `3ba275b`, pushed.
Specs in `specs/`; modes and workflows in `README.md`.

## Before Saturday (capture day at the houses)

1. **Start the notebook app in normal mode** (nothing is running now). In `notebook/`:
   `npm run start` — already built on 2026-12-01 (rebuild only if notebook code changes; the build needs Internet)
   (no `MONGODB_DB` / `DATA_DIR` on the command line → database `ondesta`, bucket `ondesta`).
   Saturday is capture only: don't publish; back home we review and decide the next steps.
   Check: the header shows the real pending count, not the sample items.
2. Connect the phone to the notebook hotspot and check "Item salvo" on one test capture,
   then delete that test item before publishing.

## Open checks

- **Vercel shows the TEST items (demo, from 2026-12-01).** `CATALOG_URL` on Vercel points at `ondesta-test`
  (`https://pub-f27a9d58a2db479ca2d5dc785e7962f3.r2.dev`). Before or right after the first real publish, set it back
  to `https://pub-60a3f4806409447f85b484b59b15b7e1.r2.dev` (bucket `ondesta`) and redeploy, or the real items won't show.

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
