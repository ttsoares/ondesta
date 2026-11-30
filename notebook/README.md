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

`scripts/mongo-backup.sh` saves the database and the photos into `~/OndEsta-backup/<YYYY-MM-DD>/`.
Cron calls it every 15 minutes (installed with `crontab -e`):

```
*/15 * * * * /home/ttsoares/ondesta/notebook/scripts/mongo-backup.sh ondesta $HOME/OndEsta-backup/ $HOME/OndEsta-data/photos >> $HOME/OndEsta-backup/backup.log 2>&1
```

- **Once a day:** it does the backup the first time it runs on a day the notebook is on. A fixed 02:00 job never
  ran, because the notebook is off at night.
- **Unchanged data:** when nothing changed since the newest backup, it writes no new folder.
- **New photos:** unchanged photos are hard links to the previous backup, so a new daily copy only costs disk
  space for the new photos.
- **Cleanup:** folders older than 30 days are deleted, but the newest one is always kept.
  Only folders named exactly `YYYY-MM-DD` are touched.
- **Log:** `backup.log` gets one line a day (saved / no change / deleted), plus any error.
  After an error it tries again 15 minutes later.
- **Backup right now:** run `rm ~/.cache/mongo-backup/ondesta.last` and then the command from the cron line.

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
