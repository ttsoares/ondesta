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
- Task 8 done: nightly backup at 02:00 into `~/OndEsta-backup/<date>/` (cron); restore steps in `notebook/README.md`.
- **Next: task 9** in `specs/tasks.md` — standalone release APK.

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
