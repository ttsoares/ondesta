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

Every night at 02:00 cron saves the database and the photos into `~/OndEsta-backup/<YYYY-MM-DD>/`
(installed with `crontab -e`):

```
0 2 * * * { /usr/bin/mongodump --quiet --db ondesta --out $HOME/OndEsta-backup/$(date +\%F) && /usr/bin/rsync -a $HOME/OndEsta-data/photos/ $HOME/OndEsta-backup/$(date +\%F)/photos/; } >> $HOME/OndEsta-backup/backup.log 2>&1
```

- If the notebook is off or asleep at 02:00, that night is skipped.
- `backup.log` stays empty while everything works. Any error ends up there.
- Old folders are never deleted. Remove them by hand when the disk fills.
- To make one right now, run the same commands with `%` instead of `\%`.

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
