# OndEsta — notebook app

Next.js + MongoDB on the notebook. The phone sends items here over the notebook's hotspot; `npm run publish`
sends them to Cloudflare R2 for the website. Data: MongoDB database `ondesta` + photos in `~/OndEsta-data/photos/`.

```bash
npm run start      # (after npm run build) serves http://192.168.12.1:3000 to the phone
npm run dev        # same, with hot reload
npm run publish    # pending changes → R2 (needs .env.local, see the root README)
npm test           # unit tests
```

## Backup

`scripts/mongo-backup.sh` saves the database and the photos into `~/OndEsta-backup/<YYYY-MM-DD>/`, then copies
that whole folder to `BACKUP_OFFSITE` from `.env.local` (now `ttsoares@192.168.1.221:ondestaDB/`, rsync over ssh
with key login). There is no cron job: **every publish runs it** (`npm run publish` and the "Publicar" button),
also when there is nothing to publish, and the result line ends with the backup outcome.

- **When:** a later publish on the same day refreshes that day's folder.
- **Offsite copy:** keeps the hard links, and never deletes there, so the other machine keeps every dated folder.
  If that machine is off, the result says `Backup FALHOU … (local backup is fine)`.
- **Unchanged data:** when nothing changed since the newest backup, it writes no new folder.
- **New photos:** unchanged photos are hard links to the previous backup, so a new daily copy only costs disk
  space for the new photos.
- **Cleanup:** folders older than 30 days are deleted, but the newest one is always kept.
  Only folders named exactly `YYYY-MM-DD` are touched.
- **Log:** `backup.log` gets one line per run (saved / no change / deleted / copied), plus any error.
- **Backup right now:** click "Publicar", or run
  `BACKUP_OFFSITE=ttsoares@192.168.1.221:ondestaDB/ scripts/mongo-backup.sh ondesta ~/OndEsta-backup/ ~/OndEsta-data/photos`.

## Restore

Stop the app first (`Ctrl+C` on `npm run start`). Then, with `B` set to the backup folder you want:

```bash
B=~/OndEsta-backup/2026-11-29

# 1. optional: check it first in a scratch database
mongorestore --quiet --drop --nsFrom 'ondesta.*' --nsTo 'ondesta_restore.*' $B
mongosh --quiet ondesta_restore --eval 'db.items.countDocuments()'   # item count to expect
mongosh --quiet ondesta_restore --eval 'db.dropDatabase()'

# 2. the real restore: replaces the houses, items and meta collections in "ondesta"
mongorestore --quiet --drop --nsInclude 'ondesta.*' $B

# 3. photos: put back the photo files from the backup (files added after the backup stay)
rsync -a $B/photos/ ~/OndEsta-data/photos/
```

```bash
# 4. make the website match the restored data (else items published after the backup stay online)
mongosh --quiet ondesta --eval 'db.meta.updateOne({_id: "publish"}, {$set: {lastPublishedAt: null}})'
npm run publish     # rewrites the whole catalog on R2
```

Photos of items lost in the restore stay on R2. Nothing links to them, so they cost only storage.
