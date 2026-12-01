# Tasks — OndEsta v1

Each task ends with its done-criteria checked. References point to `requirements.md` (R) and `design.md`.

**Current status (2026-11-30):** v1 accepted (tasks 0–10). v1.1 complete (tasks 11–16); open point: check the slideshow thumbnails once sample items have 2–3 photos. v1.2 complete: task 17 (publish button). Real capture in the houses on Saturdays. Prerequisites and hotspot facts: see `../README.md`.

- [x] **0. Spike: offline speech on the LG K51s** — _R 2.4, 2.5_
  - Install the Google offline pt-BR speech pack on the phone.
  - Minimal Expo dev build with `expo-speech-recognition` (`lang: "pt-BR"`, `requiresOnDeviceRecognition: true`).
  - Done when: in airplane mode, a spoken sentence and "cento e vinte reais" come back as text; note what the price
    transcript looks like (`120`, `R$ 120`, or words). If it fails, stop and switch design to the whisper.cpp fallback.
  - Result (2026-11-29, airplane mode, Android 11): description exact; "cento e vinte reais" → `"r$ 120"`;
    a spurious `no-speech` error may follow a good result. Spike app kept as the start of `phone/`.

- [x] **1. Scaffold** — _design: Repository layout_
  - `phone/` (Expo, TypeScript), `notebook/` and `web/` (Next.js 16, TypeScript), root `README.md`, `.gitignore`.
  - Done when: each app starts empty (`npx expo run:android`, `npm run dev` ×2).

- [x] **2. Notebook: database and houses** — _R 1_
  - `lib/mongodb.ts` (from WhereIsIt), indexes (unique house name with pt collation), `meta` doc.
  - `/` page: list houses, create house; `/houses/[id]`: edit description.
  - Done when: duplicate name (also with different case/accent) is refused with the 409 message.

- [x] **3. Notebook: phone API** — _R 3, design: API_
  - Token check, `GET /api/phone/ping`, `GET /api/phone/houses`, `POST /api/phone/items` (multipart, temp + rename,
    cleanup on failure), `validateItem` + unit tests, `/photos/<file>` route.
  - Run with `-H 0.0.0.0`.
  - Done when: `curl` with and without token gives 201 / 401 / 400 as specified; no orphan files after a forced error.

- [x] **4. Phone app** — _R 2, design: Phone app_
  - Settings (address, token), houses picker (remembers last), capture screen: 1–3 photos with resize,
    description mic, price mic + `parsePrice` (unit tests) + keypad fallback, Save, reachability check.
  - Cleartext HTTP enabled via `expo-build-properties`.
  - Done when: on the K51s connected to the notebook AP, an item saved on the phone appears in MongoDB with its photos.

- [x] **5. Notebook: review** — _R 4, R 5_
  - Items list per house (thumbnail, description, price, status, newest first), edit description/price, delete with
    confirmation (immediate for never-published, `removed` for published), pending counter in header.
  - Done when: editing a published item increases the pending count; deleting a draft removes its files.

- [x] **6. Publish** — _R 6, design: Publish_
  - `planPublish` pure function + unit tests; `scripts/publish.mts` with R2 S3 client; `npm run publish`.
  - Done when: against a test bucket, a first run uploads everything, a second run prints "Nada a publicar", a run
    killed after step 2 completes correctly on re-run, removed items leave no photo on R2.

- [x] **7. Website** — _R 7, design: Website_
  - Catalog loader with revalidate 300, pages `/`, `/casa/[id]`, `/item/[id]`, `/busca?q=`; `normalize`/`matches`
    + unit tests; BRL format; mobile layout; error page when the catalog is unavailable.
  - Deploy to Vercel Hobby with `CATALOG_URL`.
  - Done when: published items are visible on the Vercel URL; `sofa` finds `Sofá`.

- [x] **8. Backup** — _R 8_
  - Cron line installed on the notebook; restore steps in `notebook/README.md`.
  - Done when: a restore into a scratch DB gives the same item count.

- [x] **9. Phone: standalone release APK** — _R 2, design: Phone app_
  - `cd phone/android && ./gradlew assembleRelease`: the JS bundle is inside the APK, no Metro, no cable.
    Signed with the debug keystore that `expo prebuild` sets up (fine for sideloading on the owner's phone;
    a real keystore only if it ever goes to a store). Install with `adb install -r app-release.apk`.
  - Done when: with the cable unplugged and the notebook's dev tools stopped (only `npm run start` of the notebook
    running), the installed app opens, keeps its settings and saves an item.
  - Result (2026-11-30): 68 MB APK (all 4 CPU types), installed over the debug app with its settings kept.
    With the cable unplugged, it saved "bolas de gude" with its photo to the notebook.

- [x] **10. End-to-end check (v1 acceptance)**
  0. Switch from the test bucket to the real one:
     - In the Cloudflare dashboard, enable the public r2.dev URL on bucket `ondesta`.
     - Set `R2_BUCKET=ondesta` in `notebook/.env.local`.
     - On Vercel, set `CATALOG_URL` to the `ondesta` r2.dev URL, then redeploy.
     - Optional: delete the "Casa Teste" / "bobina vortex" test data from the notebook first.
  1. Phone on the notebook AP, **airplane mode with Wi-Fi on**: capture 3 items (one with 3 photos).
  2. All 3 appear on the notebook. Edit the price of one, delete another.
  3. `npm run publish` on the notebook with Internet → counts printed.
  4. Website shows 2 items, with the edited price; search finds an item with and without accents.
  5. R2 has no photo of the deleted item. A second `npm run publish` prints "Nada a publicar".
  - Result (2026-11-30): run with test items, on the real pipeline: bucket `ondesta`, Vercel `CATALOG_URL`
    set to its r2.dev URL, release APK.
    - All 5 steps passed. The site showed the items 21 s after publish.
    - Search: `magneticas` and `MAGNÉTICAS` both find "Orgonites magnéticas".
    - Cleanup: removing the published items and publishing again deleted their 4 photos from R2, and the site was
      empty after 283 s.
    - Bug found and fixed: a house whose last item was removed kept its `house-<id>.json`, so `/casa/<id>` still
      showed the deleted items. Deleting the file is not enough, because Next caches only 200 responses and keeps
      the old one. Publish now rewrites it with `items: []`, and the website answers 404 for such a house.
    - The notebook database was emptied afterwards. The site shows "Nenhum item publicado ainda".

## v1.1 — Website redesign, filters, fuzzy search (approved 2026-11-30)

**Sample data** lives apart from the real data, so the Saturday captures are never mixed with it:
- database `ondesta_sample`;
- photos in `~/OndEsta-sample/photos`;
- published to the test bucket `ondesta-test`;
- local web dev reads that bucket (`web/.env.local`). The real site and the `ondesta` bucket are not touched.

- [x] **11. Sample data** — _for R 10–13_
  - Notebook in sample mode:
    `MONGODB_DB=ondesta_sample DATA_DIR=~/OndEsta-sample npm run start`
    (the env set on the command line wins over `.env.local`).
  - The owner captures ~15 home items with the phone, across 2–3 houses; some items get 2–3 photos.
  - Publish with `MONGODB_DB=ondesta_sample DATA_DIR=~/OndEsta-sample R2_BUCKET=ondesta-test npm run publish`.
  - Done when: `ondesta-test` has the sample catalog, and the real `ondesta` database and bucket are unchanged.
  - Result (2026-11-30): 13 items in 3 houses, published to `ondesta-test`; the real database and bucket are unchanged.
    All items have 1 photo; add a few with 2–3 photos before Task 14.
  - Found while capturing, and fixed in the phone app:
    - the price mic gave `120g` when "reais" was cut off; it now pre-fills the first number heard and opens the keypad;
    - a new description recording now replaces the text instead of appending to it (Req 2.4 updated).

- [x] **12. Categories** — _R 11.5–11.7, design: Categories_
  - `categories.ts`, the classify step in publish, the category in the catalog, and the select on the notebook edit
    form.
  - The owner puts `OPENROUTER_API_KEY` in `notebook/.env.local`. I pick a free `OPENROUTER_MODEL`.
  - Done when:
    - publishing the sample data gives sensible categories;
    - with a wrong key, publish still completes (items get "Outros") and retries next time;
    - a category set by the owner survives a publish.
  - Result (2026-11-30): all three checks pass on the sample data.
    - Wrong key: publish completed; all 13 items got "Outros" and were left for a retry.
    - Real key: 13 categories set by the AI and published to R2.
    - Owner choice "Cama e banho" on "Coçador de costas" survived the next publish; a third publish printed
      "Nada a publicar".

- [x] **13. Gallery with filters** — _R 10.1–10.2, R 11.1–11.4, R 13_
  - New look (palette, fonts, sticker), masonry grid, filter bar or sheet, everything in the URL.
  - The new `/` gallery; redirects from `/casa/<id>` and `/busca`.
  - Done when: desktop and phone screenshots are approved by the owner; filters combine and survive Back; keyboard
    and contrast checks pass.
  - Result (2026-11-30), checked with Playwright on the sample data:
    - Filters combine. Brinquedos plus Eletrônicos gives 7 items; adding Casa da Praia gives 3; adding a price
      range and a sort works too.
    - Back from an item, and Back after a shared link, restore the list.
    - Old links: `/busca` and `/casa/<id>` redirect into the gallery; an unknown house still gives 404.
    - Keyboard: Tab reaches the chips, Enter toggles them, and the 2 px focus outline shows.
    - Contrast: 6.1:1 for gray text, 14.9:1 on the sticker.
    - Phone: the filter sheet works.
    - Bug found and fixed: a quick second filter change dropped the first one (see design.md).
    - Owner's changes, then approved: rounded corners; 10% zoom on hover; background `#B8D7F9`.
      Gray text and borders were darkened to keep WCAG AA on the blue.

- [x] **14. Slideshow / item view** — _R 10.3–10.6_
  - Done when:
    - prev/next follow the filtered list;
    - ←/→ and swipe work;
    - a shared `/item/<id>` link opens on its own, without the list;
    - reduced motion removes the crossfade.
  - Result (2026-11-30), checked with Playwright on the sample data:
    - With Eletrônicos sorted by lowest price, the item opens at "1 de 5" with no ‹. →, › and ← move along the
      list, and the filters stay in the URL.
    - Back and Esc return to the filtered gallery.
    - `/item/<id>` with no filters gives "6 de 13". An item outside the current filters is shown alone.
    - Swipe left and right on a phone works.
    - Reduced motion: the animation is `none` (otherwise `fade`).
    - Shared link: title "Adaptadores · R$ 15" plus `og:image`.
    - Not checked yet: the thumbnails. All sample items have 1 photo; check when items with 2–3 photos are added.

- [x] **15. Fuzzy search** — _R 12, design: Fuzzy search_
  - Local typo-tolerant matching (unit tests), live results, the `/api/relacionados` route with cache and timeout.
  - The owner adds `OPENROUTER_API_KEY` and `OPENROUTER_MODEL` on Vercel.
  - Done when:
    - `cadera` finds the sample chair, with no AI call;
    - `algo pra sentar` shows related items under its own heading;
    - the same query again makes no OpenRouter call;
    - with the key removed, "Nenhum item encontrado" is shown.
  - Result (2026-11-30), on the sample data (which has no chair, so other typos were used):
    - "carregadr" finds "Carregador de celular" and "luminaira" finds the LED lamp, with 0 AI calls, while typing
      and with the focus kept in the box.
    - "algo para ouvir música" gives "1 item relacionado", the "Fone sem fio".
    - The same query again: 8–18 ms, served from the cache, with no OpenRouter call.
    - With an empty `OPENROUTER_API_KEY`: "Nenhum item encontrado para …", no error on the page.
    - Fixed along the way:
      - AI phrases didn't match ("fone de ouvido");
      - typo tolerance on AI words gave a false match ("toca" found "coçador");
      - a free model answered without a list; it now retries with the second model.

- [x] **16. Deploy and clean up**
  - Push, which makes Vercel redeploy. The live site still reads the real bucket (empty until Saturday), so check the
    new look locally against the sample bucket and live with the empty state.
  - Empty `ondesta-test` and drop `ondesta_sample` when the sample data is no longer needed.
  - Result (2026-11-30):
    - Live check: `/` (desktop and phone) shows the new look and "Nenhum item publicado ainda", with no console
      errors. `/busca` redirects (307); an unknown house, item or page gives 404.
    - Live `/api/relacionados` with qwen3.7-flash: "algo pra sentar" → cadeira, sofá, banco… in 1.8 s; repeated, 0.6 s.
    - Security review follow-up: the route answers only same-origin browser requests (403 otherwise). The gallery
      still gets its related items.
    - Sample data kept on purpose: the owner will add items with 2–3 photos to check the slideshow thumbnails.
      Removal steps are in the README ("Sample mode").

## v1.2 — Publish button (approved 2026-11-30)

- [x] **17. Publish button on the notebook page** — _R 14, design: Publish button_
  - `lib/publish.ts` (shared), `lib/publishTarget.ts` (bucket rule plus tests), `publishNow` action with the
    reachability check and the lock, a `PublishButton` in the header, and simpler sample commands in the README.
  - Done when, in sample mode:
    - the button publishes and shows the result;
    - a second click during a publish is refused;
    - without Internet it says "Sem Internet" and nothing changes;
    - the sample database can't reach the public bucket, even with `R2_BUCKET=ondesta` given on purpose;
    - `npm run publish` still works.
  - Result (2026-11-30), in sample mode:
    - Button: "1 alteração pendente | Publicar (1)" → "Publicado em ondesta-test: … 1 atualizado(s) …" → 0 pending.
    - Two tabs clicking at once: the second gets "Já está publicando. Aguarde o resultado."
    - No Internet (a second app instance with its web requests sent to a dead proxy): "Sem Internet: publique quando
      houver conexão.", and the edit stayed pending. `canReachCloudflare()` is false within 42 ms in a network
      namespace with no network, and true on the normal network.
    - `R2_BUCKET=ondesta` given on purpose with the sample database: published to `ondesta-test`; the real bucket
      stayed `[]`.
    - A plain `npm run publish` (real, empty database) prints "Nada a publicar".

