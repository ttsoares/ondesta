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
  `expo-speech-recognition`.
- **Libraries**: `expo-image-picker` (camera), `expo-image-manipulator` (resize to ≤1600 px, JPEG 0.8),
  `expo-speech-recognition` (`lang: "pt-BR"`, `requiresOnDeviceRecognition: true`), `expo-build-properties`
  (allow cleartext HTTP), `@react-native-async-storage/async-storage` (settings).
- **Settings screen**: notebook address (default `http://192.168.12.1:3000`, the notebook's `ap0` address under
  `create_ap`/`wihotspot`, which works without Internet) and the shared token. Stored in AsyncStorage.
- **No-Internet Wi-Fi**: Android may route app traffic to mobile data when the Wi-Fi has no Internet. Capture runs
  in airplane mode with Wi-Fi on, or with "keep Wi-Fi connection" accepted.
- **Screens**: Settings → Houses (pick) → Capture (photos row, description + mic, price + mic, Save).
- **Reachability**: `GET /api/phone/ping` every 5 s and before Save; the capture screen is disabled while it fails.
- **Speech**: the description mic appends the final transcript (top alternative only). The price mic takes the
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
- **Speech quirk**: after a good final result Android may still emit `no-speech`; ignore it when a final result
  already arrived in that session.
- **Device risk**: offline pt-BR recognition on the LG K51s (Android 11) needs the Google offline language pack.
  Task 0 proved it works in airplane mode (2026-11-29; on Android 11 `requiresOnDeviceRecognition` only sets
  `EXTRA_PREFER_OFFLINE`). Fallback: the phone records audio and the notebook transcribes it with
  whisper.cpp (would change Req 2.4 to "transcribed when saved").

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

`notebook/scripts/mongo-backup.sh <db> <folder-prefix> [photos-dir]` runs from cron every 15 minutes.

- **Once a day:** it does real work once per day the notebook is on. A fixed 02:00 cron never ran, because the
  notebook is off at night.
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
