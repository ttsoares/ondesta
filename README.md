# OndEsta

Catalog of items in houses (no Internet on site), published to a public showcase website.
Inspired by WhereIsIt (`~/WHEREISIT/rw_WhereIsIt`). Method: Spec Driven Development, Kiro-style.

- Specs: [`specs/requirements.md`](specs/requirements.md), [`specs/design.md`](specs/design.md), [`specs/tasks.md`](specs/tasks.md)
- Flow: Android phone (Expo; photos + offline pt-BR voice) → notebook (Next.js + MongoDB, master copy) over the
  notebook's Wi-Fi hotspot → `npm run publish` → Cloudflare R2 (photos + JSON catalog) → website on Vercel (read-only).

## Status (2026-11-29)

- Specs v1 written and approved. Task 0 passed: offline pt-BR speech works on the K51s (`phone/` spike app).
- Task 1 done: `phone/` (Expo), `notebook/` (Next 16, port 3000), `web/` (Next 16, port 3001) all start.
- Task 2 done: houses list/create/edit on the notebook (MongoDB `ondesta`).
- Task 3 done: phone API (`/api/phone/ping|houses|items`, token, photos in `~/OndEsta-data/photos`).
- Task 4 done: phone app saves items (photos + voice description/price) to the notebook over the hotspot.
- Task 5 done: notebook review (items per house, edit, delete with confirmation, pending counter).
- Task 6 done: `npm run publish` (in `notebook/`) syncs to Cloudflare R2.
- Task 7 done: website live at https://ondesta.vercel.app/ (Vercel, imported from GitHub, root `web/`; redeploys on push).
  `CATALOG_URL` = public r2.dev URL of the real `ondesta` bucket (switched on 2026-11-30).
- Task 8 done: daily backup into `~/OndEsta-backup/<date>/`. `notebook/scripts/mongo-backup.sh` runs from cron every 15 min, works once a day,
  skips unchanged data and deletes backups older than 30 days. Restore steps are in `notebook/README.md`.
- Task 9 done: standalone release APK on the phone (no Metro, no cable needed).
- Task 10 done (2026-11-30): end-to-end check passed with test items on the real bucket `ondesta`. **v1 is accepted.**
- v1.1 done (2026-11-30, tasks 11–16):
  - new website look: gallery with filters, slideshow item view, typo-tolerant search with AI related words;
  - AI categories at publish;
  - AI model `qwen/qwen3.7-flash` (`OPENROUTER_*` in `notebook/.env.local`, `web/.env.local` and on Vercel);
  - sample data kept in sample mode (see below).
- **Before Saturday:** restart the notebook app in **normal** mode. Right now it runs in sample mode.
- **Next:** first real capture in the houses (Saturdays). On `http://localhost:3000`, create the real houses;
  on the phone, capture the items; back home with Internet, run `npm run publish`.

## Resume here

**Current data:**
- **Real database `ondesta`:** empty (test data removed on 2026-11-30). `meta.lastPublishedAt` is null.
- **R2 bucket `ondesta-test`:** empty (test data removed 2026-11-30). Its public URL is still on, for future tests.
- **R2 bucket `ondesta`:** only `catalog/houses.json` = `[]`. Its public URL is `https://pub-60a3f4806409447f85b484b59b15b7e1.r2.dev`.
- **Live website:** reads `ondesta` and shows "Nenhum item publicado ainda". `R2_BUCKET=ondesta` is set in `notebook/.env.local`.

**Notebook** (in `notebook/`):
```bash
# mongod starts at boot (systemd, enabled)
npm run build && npm run start       # http://192.168.12.1:3000 for the phone, http://localhost:3000 here
npm run publish                      # needs Internet; R2_BUCKET in .env.local picks the bucket
```
**Sample mode (v1.1 UI work):**
- The ~15 home items live in the `ondesta_sample` database and `~/OndEsta-sample/`, and are published only to the
  test bucket.
- Settings given on the command line win over `.env.local`.
- The local website `cd web && npm run dev` (http://localhost:3001) reads the test bucket.

```bash
MONGODB_DB=ondesta_sample DATA_DIR=~/OndEsta-sample npm run start                          # notebook app, sample data
MONGODB_DB=ondesta_sample DATA_DIR=~/OndEsta-sample R2_BUCKET=ondesta-test npm run publish  # → test bucket
```
Use the plain commands above for the real thing (Saturdays).

**Removing the sample data** (when it's no longer needed):
1. On http://localhost:3000, running in sample mode, delete every sample item.
2. Run the sample publish command above. That deletes their photos from `ondesta-test`.
3. Run `mongosh ondesta_sample --eval 'db.dropDatabase()'` and `rm -rf ~/OndEsta-sample`.
Turn the hotspot on first: `wihotspot` (SSID `Dell`). ufw allows port 3000 only on `ap0`.

**Phone dev build** (in `phone/`; the LG K51s on USB with debugging on, `adb devices` lists it):
```bash
# toolchain, already set in ~/.bashrc
export JAVA_HOME=~/.local/jdk-17 ANDROID_HOME=~/Android/Sdk
export PATH=$JAVA_HOME/bin:$ANDROID_HOME/platform-tools:$PATH

npx expo prebuild -p android             # only after app.json changes or a new native package
(cd android && ./gradlew assembleDebug)
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
adb reverse tcp:8081 tcp:8081
npx expo start --dev-client --localhost --port 8081     # Metro, keep it running
adb shell am start -a android.intent.action.VIEW \
  -d "exp+ondesta://expo-development-client/?url=http%3A%2F%2Flocalhost%3A8081" com.ttsoares.ondesta
```
- **Release APK (the one for use in the houses):** run `(cd android && ./gradlew assembleRelease)` and then
  `adb install -r android/app/build/outputs/apk/release/app-release.apk`.
  - The JS is inside the APK, so you don't need Metro, `adb reverse` or the cable.
  - It's signed with the same debug key as the dev build, so it installs over it and keeps the settings.
  - After a dev session, reinstall the release APK.
- **App settings on the phone:** URL `http://192.168.12.1:3000` plus the `PHONE_TOKEN` from `notebook/.env.local`.
- **Pitfalls:** the Expo SDK 58 gotchas (FormData `File` parts, mic permission, edge-to-edge layout) are in
  `specs/design.md` under "Phone app".

**Tests:** run `npm test` in `phone/`, `notebook/` and `web/`.

**Website:** `web/` on Vercel; every push to `main` redeploys it. Its only env variable is `CATALOG_URL`.

## Facts checked on the notebook

- Hotspot: `create_ap` (GUI `wihotspot`), config `/etc/create_ap.conf`, SSID `Dell`, 2.4 GHz,
  interface `ap0` = **192.168.12.1/24**. The K51S got 192.168.12.172.
- The hotspot works without Internet (DHCP is local; `eth0` is only for Internet sharing, `-n` disables it).
- Phone must be in airplane mode with Wi-Fi on (or "keep Wi-Fi connection" accepted), or Android may send app
  traffic to mobile data.

## Setup checklist

1. ✅ Offline reachability (2026-11-29): notebook without Internet, phone in airplane mode + Wi-Fi `Dell` opened
   `http://192.168.12.1:3000` (pages and `/api/phone/ping`). No firewall change was needed.
2. ✅ Hotspot password changed to a long one (2026-11-29) (the review pages rely on it; see design.md, Notebook app).
3. ✅ Google offline speech pack for Português (Brasil) on the phone.
4. Notebook secrets live in `notebook/.env.local` (git-ignored): `PHONE_TOKEN` (typed into the phone app settings);
   `R2_*` (account, key id, secret, bucket) for `npm run publish`.
   `OPENROUTER_API_KEY` and `OPENROUTER_MODEL` (v1.1: publish asks this free model for each item's category).
5. ✅ Cloudflare R2 (2026-11-29): buckets `ondesta-test` (tests) and `ondesta` (real), account API token
   `ondesta-publish` (Object Read & Write, only those two buckets, no expiry). `R2_BUCKET=ondesta` in `.env.local` since 2026-11-30.
   Public r2.dev URLs: `ondesta` = `https://pub-60a3f4806409447f85b484b59b15b7e1.r2.dev` (the website reads it);
   `ondesta-test` = `https://pub-f27a9d58a2db479ca2d5dc785e7962f3.r2.dev`. r2.dev is rate-limited, so a custom domain is advised before real traffic.

## Open points

- Specs are in English; app UI is pt-BR. Confirm whether specs should be translated.
- Before v2 sales: Vercel Hobby forbids commercial use → choose a commerce-allowed host.
- r2.dev URLs are rate-limited. That's fine while only one or two people browse the site.
  Before the marketing campaign: register a `.com.br` domain and connect it to the `ondesta` bucket
  (R2 → bucket → Settings → Custom Domains). Then set Vercel's `CATALOG_URL` to it and turn off the r2.dev URL.
- Fallback if task 0 fails: phone records audio, notebook transcribes with whisper.cpp.
