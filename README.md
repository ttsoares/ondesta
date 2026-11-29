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
- **Next: task 3** in `specs/tasks.md` — notebook phone API.

## Facts checked on the notebook

- Hotspot: `create_ap` (GUI `wihotspot`), config `/etc/create_ap.conf`, SSID `Dell`, 2.4 GHz,
  interface `ap0` = **192.168.12.1/24**. The K51S got 192.168.12.172.
- The hotspot works without Internet (DHCP is local; `eth0` is only for Internet sharing, `-n` disables it).
- Phone must be in airplane mode with Wi-Fi on (or "keep Wi-Fi connection" accepted), or Android may send app
  traffic to mobile data.

## Before starting task 0

1. Offline reachability test (not yet done): unplug the notebook from the Internet, run
   `python3 -m http.server 8000 --bind 0.0.0.0`, open `http://192.168.12.1:8000` on the phone (airplane mode + Wi-Fi).
   If it fails, check `sudo ufw status` (ports 8000 and 3000 on `ap0`).
2. Change the hotspot password to a long one (the review pages rely on it; see design.md, Notebook app).
3. On the phone: install the Google offline speech pack for Português (Brasil).

## Open points

- Specs are in English; app UI is pt-BR. Confirm whether specs should be translated.
- Before v2 sales: Vercel Hobby forbids commercial use → choose a commerce-allowed host.
- Fallback if task 0 fails: phone records audio, notebook transcribes with whisper.cpp.
