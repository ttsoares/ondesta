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
- Task 8 done: backup into `~/OndEsta-backup/<date>/`. Since 2026-12-12 `notebook/scripts/mongo-backup.sh` runs on every publish
  (no cron) and copies the folder to 192.168.1.221 `~/ondestaDB/`; it skips unchanged data and deletes local backups older than 30 days. Restore steps are in `notebook/README.md`.
- Task 9 done: standalone release APK on the phone (no Metro, no cable needed).
- Task 10 done (2026-11-30): end-to-end check passed with test items on the real bucket `ondesta`. **v1 is accepted.**
- v1.1 done (2026-11-30, tasks 11–16):
  - new website look: gallery with filters, slideshow item view, typo-tolerant search with AI related words;
  - AI categories at publish;
  - AI model `qwen/qwen3.7-flash` (`OPENROUTER_*` in `notebook/.env.local`, `web/.env.local` and on Vercel);
  - sample data kept in sample mode (see below).
- **Before Saturday:** start the notebook app in **normal** mode. Nothing is running now.
- **Next:** first real capture in the houses (Saturdays). On `http://localhost:3000`, create the real houses;
  on the phone, capture the items; back home with Internet, run `npm run publish`.

## Resume here

**Current data:**
- **Real database `ondesta`:** empty (test data removed on 2026-11-30). `meta.lastPublishedAt` is null.
- **Sample database `ondesta_sample`:** 12 items in 3 houses (sample mode, 2026-11-30); published to `ondesta-test`.
- **R2 bucket `ondesta-test`:** the sample catalog and photos. Its public URL
  `https://pub-f27a9d58a2db479ca2d5dc785e7962f3.r2.dev` is read by the local website (`web/.env.local`).
- **R2 bucket `ondesta`:** only `catalog/houses.json` = `[]`. Its public URL is `https://pub-60a3f4806409447f85b484b59b15b7e1.r2.dev`.
- **Live website:** reads `ondesta` and shows "Nenhum item publicado ainda". `R2_BUCKET=ondesta` is set in `notebook/.env.local`.

**Notebook: two modes.** The notebook app and `npm run publish` run in one of two modes, picked by the command
you type in `notebook/`. Settings typed before the command win over `notebook/.env.local`.

| | **Normal mode**: the real thing (Saturdays) | **Sample mode**: testing with throwaway items |
|---|---|---|
| Database | `ondesta` | `ondesta_sample` |
| Photos on the notebook | `~/OndEsta-data/photos` | `~/OndEsta-sample/photos` |
| `npm run publish` sends to | Cloudflare bucket **`ondesta`** | Cloudflare bucket **`ondesta-test`** |
| Who sees the published items | **everyone**, on https://ondesta.vercel.app | only the local website (http://localhost:3001) and anyone who knows the test bucket's long random address |
| Backed up on every publish | yes (`~/OndEsta-backup/`, copied to 192.168.1.221 `~/ondestaDB/`) | no |

```bash
cd notebook
# mongod starts at boot (systemd, enabled)

# normal mode
npm run build && npm run start        # app: http://192.168.12.1:3000 (phone), http://localhost:3000 (here)
npm run publish                       # needs Internet

# sample mode: the same two commands, with two settings in front
MONGODB_DB=ondesta_sample DATA_DIR=~/OndEsta-sample npm run start
MONGODB_DB=ondesta_sample DATA_DIR=~/OndEsta-sample npm run publish
```

- **Switching modes:** stop the running app (`Ctrl+C`), then start it with the other command. The phone needs
  no change: it talks to whichever app is running.
- **Which mode is running?** Open http://localhost:3000. The sample houses (Casa Vermelha, Casa da Praia, Casa da
  manequim) mean sample mode.
- **Publicar button** (top right of http://localhost:3000): it does the same as `npm run publish`, for the mode the
  app runs in. Without Internet it says "Sem Internet" and changes nothing.
- **Samples can't reach the public site:** any database other than `ondesta` publishes to `ondesta-test`, even if
  `R2_BUCKET=ondesta` is set.
- **But a plain `npm run publish` uses the real database,** even while the app runs in sample mode. In sample mode,
  use the button or the sample command.
- **Hotspot:** turn it on before using the phone, with `wihotspot` (SSID `Dell`). ufw allows port 3000 only on
  `ap0`.

**Everyday workflows.** The notebook is the master copy; Cloudflare is never edited directly. Every change
happens on http://localhost:3000, and a publish brings Cloudflare in line with it.

- **Add items:** capture them with the phone. They arrive as drafts. **Publicar** (or `npm run publish`) puts them
  on the website.
- **Correct an item** (description, price, category):
  1. On http://localhost:3000, open the house, change the field, then click **Salvar**.
  2. The top right shows "1 alteração pendente".
  3. Click **Publicar** at the top right, or run `npm run publish`. It shows "… 1 atualizado(s) …".
- **Delete an item:**
  1. On the same page, click **Excluir** and confirm.
  2. An item that was never published is gone at once, with its photos.
  3. A published item stays on the website until the next publish. **Publicar** then shows
     "… 1 removido(s); fotos: N apagada(s)": it deletes the photos from Cloudflare and the item from the notebook.
- **After a publish:** the website shows the change within about 5 minutes.
- **Several changes:** they pile up as "pendentes"; one publish sends them all. At the houses (no Internet), edit
  and delete freely, then publish at home.
- **A failed publish loses nothing:** the changes stay pending; run it again.
- **A house's last item deleted:** the house disappears from the website, and its old link answers "not found".
- **Photos can't be changed:** to replace one, delete the item and capture it again.
- **Categories:** the AI picks one at publish. Choosing one in the item's **Categoria** list makes it yours, and the
  AI never changes it.

**Removing the sample data** (when it's no longer needed):
1. Start the app in sample mode and delete every sample item on http://localhost:3000.
2. Run the sample publish command. That deletes their photos from `ondesta-test`.
3. Run `mongosh ondesta_sample --eval 'db.dropDatabase()'` and `rm -rf ~/OndEsta-sample`.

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

**Website:** `web/` on Vercel; every push to `main` redeploys it.
- Vercel variables: `CATALOG_URL`, `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`.
- Vercel reads only its dashboard, never `.env.local`, and a changed variable needs a redeploy.
- Local: `cd web && npm run dev` gives http://localhost:3001, reading `web/.env.local` (test bucket).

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
3. ~~Google offline speech pack on the phone~~: no longer used since 2026-12-08 (speech-to-text moved to the notebook, see 6).
4. Notebook secrets live in `notebook/.env.local` (git-ignored): `PHONE_TOKEN` (typed into the phone app settings);
   `R2_*` (account, key id, secret, bucket) for `npm run publish`.
   `OPENROUTER_API_KEY` and `OPENROUTER_MODEL` (v1.1: publish asks this free model for each item's category).
5. ✅ Cloudflare R2 (2026-11-29): buckets `ondesta-test` (tests) and `ondesta` (real), account API token
   `ondesta-publish` (Object Read & Write, only those two buckets, no expiry). `R2_BUCKET=ondesta` in `.env.local` since 2026-11-30.
   Public r2.dev URLs: `ondesta` = `https://pub-60a3f4806409447f85b484b59b15b7e1.r2.dev` (the website reads it);
   `ondesta-test` = `https://pub-f27a9d58a2db479ca2d5dc785e7962f3.r2.dev`. r2.dev is rate-limited, so a custom domain is advised before real traffic.
6. ✅ Voice (2026-12-08): the phone records, `/api/phone/transcribe` runs [whisper.cpp](https://github.com/ggml-org/whisper.cpp)
   on the notebook (~6 s per clip). Whisper is a tool installed outside this repo, not part of it:
   ```bash
   cd ~/ai_tools && git clone --depth 1 https://github.com/ggml-org/whisper.cpp && cd whisper.cpp
   cmake -B build -DCMAKE_BUILD_TYPE=Release && cmake --build build -j8
   bash models/download-ggml-model.sh small-q5_1
   ```
   Then in `notebook/.env.local`:
   `WHISPER_BIN=/home/ttsoares/ai_tools/whisper.cpp/build/bin/whisper-cli` and
   `WHISPER_MODEL=/home/ttsoares/ai_tools/whisper.cpp/models/ggml-small-q5_1.bin`.
   `ffmpeg` must be installed. Without these the mic buttons show "Voz não configurada no notebook"; typing still works.
   Test: `arecord -d 5 -r 16000 -f S16_LE /tmp/s.wav && ~/ai_tools/whisper.cpp/build/bin/whisper-cli -m ~/ai_tools/whisper.cpp/models/ggml-small-q5_1.bin -l pt -nt -f /tmp/s.wav`.

## Open points

- Specs are in English; app UI is pt-BR. Confirm whether specs should be translated.
- Before v2 sales: Vercel Hobby forbids commercial use → choose a commerce-allowed host.
- r2.dev URLs are rate-limited. That's fine while only one or two people browse the site.
  Before the marketing campaign: register a `.com.br` domain and connect it to the `ondesta` bucket
  (R2 → bucket → Settings → Custom Domains). Then set Vercel's `CATALOG_URL` to it and turn off the r2.dev URL.
- Fallback if task 0 fails: phone records audio, notebook transcribes with whisper.cpp.
