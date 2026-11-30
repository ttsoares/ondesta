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
  `CATALOG_URL` = public r2.dev URL of `ondesta-test` for now; switch to the `ondesta` bucket's URL in task 10.
- Task 8 done: daily backup into `~/OndEsta-backup/<date>/`. `notebook/scripts/mongo-backup.sh` runs from cron every 15 min, works once a day,
  skips unchanged data and deletes backups older than 30 days. Restore steps are in `notebook/README.md`.
- Task 9 done: standalone release APK on the phone (no Metro, no cable needed).
- **Next: task 10** in `specs/tasks.md`: end-to-end check, starting with the switch to the real `ondesta` bucket.

## Resume here

**Current data:**
- **Real database `ondesta`:** house "Casa Teste" with two draft items, "bobina vortex" (R$ 200) and "bolas de gude" (R$ 20), never published.
- **R2 bucket `ondesta-test`:** a one-item test catalog ("Sofá de couro, 3 lugares"), plus a few unreferenced test photos.
- **R2 bucket `ondesta`:** empty.
- **Live website:** reads `ondesta-test`, so it shows only the Sofá.

**Notebook** (in `notebook/`):
```bash
# mongod starts at boot (systemd, enabled)
npm run build && npm run start       # http://192.168.12.1:3000 for the phone, http://localhost:3000 here
npm run publish                      # needs Internet; R2_BUCKET in .env.local picks the bucket
```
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
5. ✅ Cloudflare R2 (2026-11-29): buckets `ondesta-test` (tests) and `ondesta` (real), account API token
   `ondesta-publish` (Object Read & Write, only those two buckets, no expiry). `R2_BUCKET` in `.env.local` is
   `ondesta-test` until the first real publish. Public r2.dev URL enabled on `ondesta-test` only (`https://pub-f27a9d58a2db479ca2d5dc785e7962f3.r2.dev`);
   r2.dev is rate-limited, a custom domain is advised before real traffic.

## Open points

- Specs are in English; app UI is pt-BR. Confirm whether specs should be translated.
- Before v2 sales: Vercel Hobby forbids commercial use → choose a commerce-allowed host.
- Fallback if task 0 fails: phone records audio, notebook transcribes with whisper.cpp.
