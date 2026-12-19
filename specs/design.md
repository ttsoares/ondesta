# Design — OndEsta v1

## Overview

```
 House (no Internet)                                   Home / anywhere with Internet
 ┌──────────────┐  Wi-Fi AP, plain HTTP  ┌──────────────────────────┐  publish  ┌──────────────┐   HTTPS   ┌──────────────┐
 │ Phone (Expo) │ ─────────────────────▶ │ Notebook: Next.js        │ ────────▶ │ Cloudflare R2│ ◀──────── │ Website      │
 │ photos+voice │   POST /api/phone/...  │ + MongoDB (master copy)  │  (S3 API) │ photos+JSON  │   fetch   │ Next.js on   │
 └──────────────┘                        │ review UI, publish CLI   │           └──────────────┘           │ Vercel       │
                                         └──────────────────────────┘                                      └──────────────┘
```

- The **notebook is the only writer**. R2 holds a published snapshot; the website only reads it.
- No online database in v1. In v2, buyers and orders go to Atlas, **never into the catalog**, so a publish can never
  overwrite a sale.

## Repository layout

```
OndEsta/
  specs/        requirements.md, design.md, tasks.md
  phone/        Expo app (TypeScript)
  notebook/     Next.js 16 app + scripts/publish.mts + local MongoDB
  web/          Next.js 16 app for Vercel
```

Three independent `package.json` files, no workspace tooling. Shared code is small (types, search normalization) and is
copied rather than packaged: `notebook/lib/catalog.ts` defines the catalog JSON types, and `web/lib/catalog.ts` holds
an identical copy. *shortcut: copied types, upgrade to a workspace package if they start to drift.*

## Phone app (`phone/`)

- **Expo** with a **development build / APK** (`npx expo run:android` or `eas build --local`). Expo Go cannot load
  the native modules.
- **Libraries**: `expo-image-picker` (camera), `expo-image-manipulator` (resize to ≤1600 px, JPEG 0.8),
  `expo-audio` (hold-to-talk recording, `HIGH_QUALITY` preset), `expo-build-properties`
  (allow cleartext HTTP), `@react-native-async-storage/async-storage` (settings).
- **Settings screen**: notebook address (default `http://192.168.12.1:3000`, the notebook's `ap0` address under
  `create_ap`/`wihotspot`, which works without Internet) and the shared token. Stored in AsyncStorage.
- **No-Internet Wi-Fi**: Android may route app traffic to mobile data when the Wi-Fi has no Internet. Capture runs
  in airplane mode with Wi-Fi on, or with "keep Wi-Fi connection" accepted.
- **Screens**: Settings → Houses (pick) → Capture (photos row, description + mic, price + mic, Save).
- **Reachability**: `GET /api/phone/ping` every 5 s and before Save; the capture screen is disabled while it fails.
- **Speech**: hold the mic to record, release to send the audio (`audio` part) to `POST /api/phone/transcribe`
  (timeout 30 s; the button shows "Transcrevendo…"). The description mic replaces the field with the final transcript (top alternative only; an empty result keeps the old text). The price mic takes the
  transcript, removes `R$` (case-insensitive: Task 0 saw `"r$ 120"` for "cento e vinte reais"), `reais`, spaces and
  thousand dots, and accepts it only if what remains is `^\d+$` and > 0; otherwise it opens the
  number keypad (Req 2.6). Function `parsePrice(text): number | null` gets unit tests.
- **Save**: `multipart/form-data` to `POST /api/phone/items` with `houseId`, `description`, `price`, `photo0..photo2`,
  header `Authorization: Bearer <token>`. Timeout 30 s.
- **Expo SDK 58 gotchas (found on the device, Task 4)**:
  - the global `fetch` is Expo's own: `FormData` file parts must be Blob-like (`new File(uri)` from
    `expo-file-system`), not React Native's `{uri, name, type}` ("Unsupported FormDataPart implementation");
  - `expo-image-picker` with `microphonePermission: false` *removes* `RECORD_AUDIO` from the whole app, breaking
    speech; leave it unset;
  - Android is edge-to-edge: wrap the app in `SafeAreaView` (`react-native-safe-area-context`) and the capture form
    in `KeyboardAvoidingView`, or the navigation bar hides Save and the keyboard hides the description.
- **Speech engine (2026-12-08)**: Android's offline pt-BR recognizer on the LG K51s (Task 0) worked but was too
  inaccurate, so the planned fallback became the design: the notebook transcribes each clip right after release
  with whisper.cpp (`small-q5_1`, `-l pt`, 4 threads, a price hint as `--prompt`), ~6 s per clip. Setup: README,
  Setup checklist item 6. Capture is already blocked when the notebook is unreachable, so there is no on-phone
  fallback.

## Notebook app (`notebook/`)

- **Next.js 16 + MongoDB 7 local**, db `ondesta`. Connection helper copied from WhereIsIt `app/lib/mongodb.ts`.
- **Network**: runs with `-H 0.0.0.0` so the phone reaches it over the access point (WhereIsIt binds 127.0.0.1).
  The AP is WPA2 with a long password and only the owner's phone joins it. `0.0.0.0` also listens on every other
  network the notebook joins (e.g. home LAN), so `ufw` (default deny incoming) allows port 3000 only on `ap0`.
  - `/api/phone/*` requires `Authorization: Bearer $PHONE_TOKEN` (from `.env.local`), compared in constant time.
  - The review pages and their routes have no login. *Accepted risk: any device that knows the AP password could
    reach them; acceptable for one owner on a private AP.*
- **Photo storage**: `$DATA_DIR/photos/<itemId>-<n>.jpg` (`DATA_DIR` default `~/OndEsta-data`). Written to a temp
  name, then renamed; on any failure the written files are deleted (Req 3.4).
- **Validation** (shared by phone route and edit route): `validateItem({description, price})` → trimmed description
  1–2000 chars, `Number.isInteger(price) && price > 0`. Pattern follows WhereIsIt `app/api/save/route.ts`:
  validate, derive server-side fields, map duplicate-key error `11000` to HTTP 409.

### API

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/api/phone/ping` | token | reachability check → `{ok:true}` |
| GET | `/api/phone/houses` | token | `[{_id, name}]` sorted by name |
| POST | `/api/phone/items` | token | multipart item → `201 {_id}` |
| POST | `/api/phone/transcribe` | token | multipart `audio` (≤2 MB) → ffmpeg 16 kHz → whisper.cpp → `{text}` |
| GET | `/photos/<file>` | none | serves local photos to the review UI |
| — | review pages | none | houses CRUD, item list/edit/delete (server actions) |

### Pages

- `/` — houses list with item counts and pending count; create-house form.
- `/houses/[id]` — house description edit; items list (thumbnail, description, price, status), edit and delete.
- Global header shows "N alterações pendentes".

## Data model (MongoDB `ondesta`)

```ts
houses: { _id: ObjectId, name: string, description: string, createdAt: Date, updatedAt: Date }
  // unique index on { name: 1 } with collation { locale: "pt", strength: 1 }  (case- and accent-insensitive; strength 2 would keep accents distinct)

items: {
  _id: ObjectId, houseId: ObjectId, description: string, price: number /* int, reais */,
  photos: string[] /* file names */, status: "draft" | "published" | "removed",
  createdAt: Date, updatedAt: Date, publishedAt: Date | null
}
  // index { houseId: 1, createdAt: -1 }, index { status: 1 }

meta: { _id: "publish", lastPublishedAt: Date | null }
```

**Pending** (Req 4.2, 6.1):
- item: `status == "draft"` OR `status == "removed"` OR `updatedAt > publishedAt`
- house: `updatedAt > meta.lastPublishedAt`

Editing a published item keeps `status: "published"` and bumps `updatedAt`; the website shows the old text until the
next publish.

## Publish (`notebook/scripts/publish.mts`, `npm run publish`)

R2 is used through the S3 API (`@aws-sdk/client-s3`, endpoint `https://<account>.r2.cloudflarestorage.com`).
Credentials in `notebook/.env.local`: `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`.

R2 layout:
```
photos/<itemId>-<n>.jpg            immutable, Cache-Control: public, max-age=31536000, immutable
catalog/houses.json                [{id, name, description, itemCount, coverPhoto}]
catalog/house-<houseId>.json       {house, items: [{id, description, price, photos}]}
```

Steps (stop on first error, mask credentials in messages as WhereIsIt `scripts/publish-atlas.sh` does):
1. Load pending items/houses. None → print "Nada a publicar", exit 0.
2. Upload photos of `draft` items (skip a key that already exists, so a re-run after a failure is cheap).
3. Rebuild **all** catalog files from MongoDB (≤10 houses, small) using items with status `draft` or `published`;
   upload each house file, then `houses.json` last. `Cache-Control: max-age=60`.
   A house with no visible item still gets its file, with `items: []`; the website answers 404 for it.
   Deleting the file would not work: Next caches only 200 responses and would keep serving the old copy,
   with the deleted items (bug found in task 10).
4. One `bulkWrite`: `draft` → `published`; set `publishedAt` to the `updatedAt` **read in step 1** for every
   included item (an edit made while publishing stays pending); set `meta.lastPublishedAt` to the step-1 start time.
5. Delete R2 photos of `removed` items, then delete those items and their local photo files.
6. Print the counts (Req 6.2).

A crash between steps leaves changes pending; re-running repeats idempotent uploads and finishes (Req 6.5, 6.6).
The pure function `planPublish(items, houses, lastPublishedAt)` (what to upload, include, delete) gets unit tests.

## Publish button (v1.2, Req 14)

- **Shared logic:** the publish moves from `scripts/publish.mts` into `lib/publish.ts`, as `publish()` returning the
  result line. The command and a server action (`publishNow`) both call it. The command prints the same lines as
  before.
- **Bucket rule** (`lib/publishTarget.ts`, pure, unit-tested):
  - the real database `ondesta` uses `R2_BUCKET` from the env;
  - any other database uses `ondesta-test`, or `R2_BUCKET` if that is set to anything except `ondesta`.
  - So sample mode needs no `R2_BUCKET` on the command line, and the sample can never reach the public site.
- **Reachability:** before publishing, the action makes a `HEAD` request to the R2 endpoint with a 4 s timeout.
  - Any HTTP answer counts as online.
  - A network error or timeout gives "Sem Internet: publique quando houver conexão", and the publish doesn't start.
  - It is checked on click, not on every page load, so pages stay fast without Internet.
- **One at a time:** a module-level promise in the app; a second click while one runs gets "Já está publicando".
  `shortcut: the lock is per app process; a command-line publish at the same moment is not blocked (rare: one owner).`
- **UI:** a `PublishButton` client component in the layout header, using `useActionState`. It shows "Publicando…"
  while running, then the result or the error. Pages refresh afterwards, so the pending count updates.

## Website (`web/`)

- **Next.js 16 on Vercel Hobby**. Env: `CATALOG_URL` (R2 public URL, `r2.dev` for development, a custom domain later).
- Server components `fetch` the catalog with `next: { revalidate: 300 }` (Req 7.9).
- Routes: `/` houses, `/casa/[id]` grid, `/item/[id]` detail (needs a lookup over the house files, cached),
  `/busca?q=` search.
- **Search**: `normalize(s) = s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase()`; an item matches when
  every query word is contained in its normalized description. Runs on the server over all loaded items (≤10k).
  Unit tests for `normalize` and `matches`.
- Prices: `new Intl.NumberFormat("pt-BR", {style:"currency", currency:"BRL", maximumFractionDigits:0})`.
- Images: plain `<img loading="lazy">` from R2 (no Next image optimization, to stay in the free tier).
- `lang="pt-BR"`, mobile-first layout. Tailwind optional.
- **Hosting limit**: Vercel Hobby forbids commercial use; move to a commerce-allowed host before v2 sales.

## Website v1.1 visual design (approved 2026-11-30, made with the `frontend-design` skill)

**Subject:** used household goods from a family's houses, sold item by item.
**Audience:** local buyers, mostly on phones, often arriving from a link shared on WhatsApp.
**Primary job:** browse the photos, find something, see its price and which house it is in.
**Reference:** galleria-five.vercel.app. We take its masonry grid with text over the photo and its slideshow view.
We don't copy its look.

**Palette** (5 values):

| Name | Hex | Use |
|---|---|---|
| Parede | `#B8D7F9` | page background, a light blue (owner's choice 2026-11-30; was a cool gray `#ECEEEC`) |
| Tinta | `#000000` | text |
| Grafite | `#3F4549` | secondary text, inactive controls (6.5:1 on Parede) |
| Linha | `#5F87B2` | hairlines; field and chip borders (3.75:1 on white, WCAG 1.4.11) |
| Etiqueta | `#FFD60A` | the price sticker, the only color on the page; black text on it, 14.9:1 |

**Type:**
- **Descriptions** in Libre Caslon Text, a serif. They are the owner's own dictated words, so they are shown verbatim.
- **Prices, filters, buttons and counts** in Barlow Condensed 600, a condensed sans like the numerals on a market
  price sticker.
- Both are loaded with `next/font` and self-hosted at build time.
- Sizes 14 / 16 / 20 / 28 / 44 px; serif body at line-height 1.6, sans at 1.3.

**Layout, desktop:**
```
ondesta                                   [ Buscar…                          ]     Ver em apresentação
Casa [Todas ▾]  Categoria (Móveis) (Cozinha) (Decoração) …   Preço [de] [até]   Ordenar [Recentes ▾]   38 itens
┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐
│    ▰R$120│ │          │ │    ▰R$ 80│ │    ▰R$350│   ▰ = yellow sticker, top-right, tilted -3°
│  photo   │ │  photo   │ │  photo   │ │  photo   │
│▒Cadeira  │ │    ▰R$ 45│ └──────────┘ │          │   ▒ = dark gradient with the description, 2 lines
└──────────┘ │▒Luminária│ ┌──────────┐ │▒Sofá de  │
             └──────────┘ │  photo   │ └──────────┘
```

**Layout, phone:**
- Two columns.
- The header holds the wordmark and the search.
- A "Filtros (2)" button opens a bottom sheet; the number counts the active filters.
- The count of matching items sits under the search.

**Slideshow / item view (`/item/<id>`):**
```
ondesta                                                                     Fechar apresentação
┌───────────────────────────┐   Cadeira de madeira com assento de palha, bom estado
│                           │   ▰ R$ 120
│        large photo        │   Casa da Praia  (link → gallery filtered by that house)
│                           │   Móveis         (link → gallery filtered by that category)
└───────────────────────────┘
[thumb][thumb][thumb]
─────────────■──────────────────────────────────────────────  progress through the current list
Cadeira de madeira…   Casa da Praia                                          ‹  12 de 38  ›
```
On a phone the photo comes first, with text under it; swiping changes the item.
- **Moving between items:** previous/next use `replace`, so Back leaves the slideshow in one step. **Esc** closes it.
- **The bottom bar** shows only the arrows and the counter on a phone, since the description is right above.
- **Shared links:** each item page sets its title ("Adaptadores · R$ 15") and `og:image`, so a link shared on
  WhatsApp shows the item.
- **Position:** `neighbors()` in `lib/gallery.ts` (unit-tested) finds it. An item outside the current filters, or
  reached by a link without filters, is shown on its own or within the whole catalog.

**Alignment:** everything left-aligned to one page margin, 24 px on a phone and 40 px on desktop.
Prices and counts sit right-aligned in their own boxes.

**Principles:**
1. **The photos are the content.** The chrome stays gray and quiet, with no card borders or shadows.
   Corners are slightly rounded, at the owner's request (2026-11-30): photos 8 px; buttons, chips and fields
   6 px; the price sticker 2 px; the phone filter sheet has rounded top corners.
2. **The yellow price sticker is the one bold element.** Brazilian buyers know it from street markets and garage
   sales. No other accent color.
3. **The owner's words, verbatim.** The first letter is capitalized; cards show 2 lines, the item view shows all.
4. **Labels are sentence case** in plain Portuguese ("Ver em apresentação", "Limpar filtros").
5. **Motion, answering the visitor only:**
   - a gallery photo grows 10% on hover or keyboard focus (300 ms), inside its rounded frame (owner's request);
   - a 200 ms crossfade between slides.
   - Under `prefers-reduced-motion` both happen without animation.

**Review against generic defaults** (what was changed, and why):
- Galleria's off-white became a **cool gray**, to avoid the generated-page cream.
- Galleria's tracked ALL-CAPS "START SLIDESHOW" became **sentence case**.
- No item numbering (01/02): items are not a sequence. The "12 de 38" counter is real position information.
- No meta strings with middle dots. House and category are separate links, each with its own job.
- The sticker tilt is the only playful touch. Everything else is a straight grid.

**Implementation notes:**
- **Masonry** uses CSS `columns`. Photo sizes are unknown to the catalog, and columns need none.
  `shortcut: column masonry reads top-to-bottom per column, not row by row; switch to a JS layout with photo
  sizes in the catalog if the order bothers visitors.`
- **Filters, search and slideshow position live in URL search params** (`?casa=&cat=&de=&ate=&ordem=&q=`).
  - The gallery keeps them in its own state and writes the URL after each change. Built from the URL directly,
    a second quick change was lost, because the URL updates a moment later (found in Task 13).
  - URLs the gallery wrote itself are ignored when they come back; Back and shared links still win.
- **"Ver em apresentação"** sits beside the item count, not in the header, because it opens the current filtered
  list.
- **"Newest"** comes from the creation time inside each Mongo id, so the catalog needs no date field.
- **The gallery page loads the whole catalog once** (server, cached 5 min) and filters on the client.
  `shortcut: whole catalog in the page; move filtering to the server past ~2000 items.`
- **Routes:**
  - `/` becomes the gallery with filters;
  - `/casa/<id>` redirects to `/?casa=<id>`;
  - `/busca?q=` redirects to `/?q=`;
  - `/item/<id>` is the slideshow view.
- Accessibility follows `frontend-a11y`: visible focus ring (2 px Tinta), filter controls with labels,
  `alt` = the item's description.

## Categories (v1.1)

- **The list** lives in `notebook/lib/categories.ts`: Arte, Brinquedos, Cama e banho, Colecionável, Cozinha, Decoração,
  Eletrodomésticos, Eletrônicos, Esporte e lazer, Ferramentas, Iluminação, Instrumentos musicais, Jardim,
  Livros e mídia, Móveis, Roupas e acessórios, Utensílios domésticos, Outros.
  - It's alphabetical, with "Outros" last.
  - The owner's words (arte, brinquedo, instrumento = musical, utensílio) were merged in on 2026-11-30.
  - When the list changes, items the AI classified can be re-sorted by setting their `categoryBy` back to `null`.
- **Data model:** `items.category: string | null` and `items.categoryBy: "ai" | "owner" | null`.
- **Publish:** a new step before step 2 classifies every visible item with `categoryBy !== "owner"` and no category
  (or "Outros" from a failed try):
  - one OpenRouter chat call per batch of ≤20 descriptions, which must answer JSON `{id: category}`;
  - an answer not in the list becomes "Outros";
  - the result is stored with `categoryBy: "ai"`.
- **The catalog** gets `category` on each item. `houses.json` is unchanged: the website builds the category
  filter from the items it loads.
- **Failure handling** uses `categoryBy`:
  - `null` means never classified, or the last try failed (the category shows "Outros" meanwhile);
    such items are retried on every publish;
  - an AI answer of "Outros" is final (`categoryBy: "ai"`);
  - new categories alone are enough to make a publish rewrite the catalog.
- **Model:** first `nvidia/nemotron-3.5-super-vl:free`: it classified the 13 sample items sensibly in 48 s, while
  `google/gemma-4-31b-it:free` answered 429. The owner then switched to `qwen/qwen3.7-flash`.
  - The call sends `reasoning: { enabled: false }`, as the search route does. With it, a full sample publish with
    12 classifications takes about 7 s.
- **Notebook edit form:** a category select.
  - Picking a category sets `categoryBy: "owner"`.
  - The first option, "<categoria> (IA)", leaves the category to the AI. Choosing it after an owner choice hands the
    item back to the AI.
- **Env** (`notebook/.env.local`): `OPENROUTER_API_KEY` and `OPENROUTER_MODEL`, a free model picked at
  implementation time from the OpenRouter model list.
- **Unit tests:** the pure parts, i.e. parsing the model answer and choosing which items to classify.

## Fuzzy search (v1.1)

1. **Local, on the client, instant:**
   - normalize as in v1; every query word must match some word of the description;
   - a word matches when the description word contains it (v1 rule), or when its start is within edit distance 1
     (query words of 4–6 letters) or 2 (7+ letters) of the query word;
   - exact matches rank before typo matches.
   - Unit-tested in `web/lib/search.ts`.
2. **AI fallback, only when step 1 finds nothing:**
   - the client calls `GET /api/relacionados?q=` on Vercel;
   - the route asks OpenRouter for ≤8 related Portuguese words (JSON array) and returns them, with an 8 s timeout;
   - the client runs step 1 with each word, any one of them matching.
   - Cache: `unstable_cache` keyed by the normalized query, revalidated after 7 days (Req 12.6).
   - Errors and HTTP 429 return `[]`.
3. **Env on Vercel** (and in `web/.env.local` for local dev): `OPENROUTER_API_KEY` and `OPENROUTER_MODEL`.
   Keys are never printed or committed.
   - `OPENROUTER_MODEL` may list several models separated by commas. OpenRouter falls back on errors, and the route
     retries once with the second model when the first answers without a word list. Both tries share the 8 s limit.
   - First choice 2026-11-30: `baidu/ernie-5.5-flash-preview:free,particle-ai/particle-1:free`.
     **The owner then switched to `qwen/qwen3.7-flash`** (a paid model, very cheap per call), on Vercel and locally.
   - The request sends `reasoning: { enabled: false }`. "Thinking" models (qwen3.7-flash, nemotron) otherwise use
     the whole `max_tokens` budget on reasoning and return empty content: `finish_reason=length`, which the
     route logged as `resposta sem palavras: ""`. With reasoning off, qwen3.7-flash answers in about 1.3 s.
   - Vercel reads only the variables set in its dashboard, never `.env.local`. A variable reaches a deployment
     only after a redeploy.
   - Findings from Task 15:
     - the AI often answers phrases ("fone de ouvido"); they are split into words of 3+ letters, and any one
       matching is enough;
     - AI words match exactly, with no typo tolerance ("toca" from toca-discos had matched "coçador");
     - the answer varies between calls, and the first good answer is the one cached for 7 days.
   - Timing: the gallery list follows the typing after a 300 ms pause. The AI is asked 400 ms after a search with
     no results, so typing doesn't fire a request per key.
4. **Abuse:** each new query is a paid call (qwen3.7-flash).
   - The route answers only requests a browser marks `Sec-Fetch-Site: same-origin`; others get 403.
   - Scripts can fake that header, so the real cap is a **credit limit on the OpenRouter key** (owner, dashboard).
   - No per-IP rate limit yet: it needs a shared store on Vercel (shortcut noted in the route).
5. **Privacy:** OpenRouter free models may log prompts. Only the visitor's query is sent for search, and only the
   public item descriptions for categories.

## Error handling

| Case | Behavior |
|---|---|
| Phone cannot reach notebook | capture disabled, message "Notebook não encontrado" |
| Save fails (network/4xx/5xx) | form kept, message shown, owner retries |
| Bad token | 401, phone shows "Token inválido — verifique as configurações" |
| Invalid item | 400 with Portuguese message |
| Duplicate house name | 409 "Já existe uma casa com este nome" |
| Publish error | stop, masked error, changes stay pending |
| Website cannot load catalog | page shows "Catálogo indisponível, tente mais tarde" |

## Backup

`notebook/scripts/mongo-backup.sh <db> <folder-prefix> [photos-dir]` runs at the end of every publish
(`lib/backup.ts`, real database only), replacing the earlier cron job (2026-12-12). A backup failure is reported in
the result line but does not fail the publish, which has already succeeded.

- **Offsite:** with `BACKUP_OFFSITE` set, `rsync -aH` copies the whole backup folder to another machine over ssh
  (`BatchMode`, so it never waits for a password). No `--delete`: the other machine keeps every dated folder.
- **Unchanged data:** it keeps the new dump only if it differs from the newest backup, compared with `diff -r`.
  Repeated dumps of unchanged data are byte-identical.
- **Photos:** copied with `rsync --link-dest` (hard links to the previous backup).
- **Cleanup:** deletes `<prefix>YYYY-MM-DD` folders older than 30 days, but always keeps the newest one.

Restore: `mongorestore --drop --nsInclude 'ondesta.*' <dir>`, copy the photos back, reset `meta.lastPublishedAt`
and publish (steps in `notebook/README.md`).

## Testing strategy

- **Unit** (`node --test`, as WhereIsIt): `parsePrice` (phone), `validateItem`, `planPublish` (notebook),
  `normalize`/`matches` (web).
- **Notebook e2e** (Cypress, separate `ondesta_test` DB, as WhereIsIt): create house, post an item through the phone
  API with `cy.request`, edit, delete.
- **Publish** against a separate R2 test bucket.
- **Manual device test**: the v1 end-to-end check in `tasks.md`.
