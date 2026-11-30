#!/bin/bash
# Daily MongoDB backup for a notebook that is usually off at night (a fixed 02:00 cron never ran).
# Cron calls it every 15 min; it does real work once a day:
#   1. dump <db> (+ copy <photos-dir>) to a temp folder
#   2. keep it as <prefix>YYYY-MM-DD only if it differs from the newest backup (unchanged DB → nothing new on disk)
#   3. delete dated backups older than KEEP_DAYS (default 30), always keeping the newest one
# Usage: mongo-backup.sh <db> <folder-prefix> [photos-dir]
#   mongo-backup.sh ondesta   $HOME/OndEsta-backup/ $HOME/OndEsta-data/photos
# Only folders named exactly <prefix>YYYY-MM-DD are touched; hand-made ones (backup-…-before-repair) are never deleted.
set -euo pipefail
DB=$1 PREFIX=$2 PHOTOS=${3:-}
KEEP_DAYS=${KEEP_DAYS:-30}
TODAY=$(date +%F)
STAMP=$HOME/.cache/mongo-backup/$DB.last
log() { echo "$(date '+%F %T') $DB: $*"; }

mkdir -p "$(dirname "$STAMP")"
[ "$(cat "$STAMP" 2>/dev/null)" = "$TODAY" ] && exit 0 # already done today

dated() { compgen -G "$PREFIX[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]" | sort || true; }
LATEST=$(dated | tail -n1)

TMP=${PREFIX}tmp-$$
trap 'rm -rf "$TMP"' EXIT
mongodump --quiet --db "$DB" --out "$TMP"
# --link-dest: unchanged photos become hard links to the previous backup, so they take no extra space
[ -n "$PHOTOS" ] && rsync -a ${LATEST:+--link-dest="$LATEST/photos"} "$PHOTOS/" "$TMP/photos/"

if [ -n "$LATEST" ] && diff -rq "$LATEST" "$TMP" >/dev/null; then
  log "no change since $(basename "$LATEST")"
else
  rm -rf "$PREFIX$TODAY"
  mv "$TMP" "$PREFIX$TODAY"
  log "saved $(basename "$PREFIX$TODAY")"
fi

CUTOFF=$(date -d "-$KEEP_DAYS days" +%F)
NEWEST=$(dated | tail -n1)
dated | while read -r d; do
  if [ "$d" != "$NEWEST" ] && [[ ${d#"$PREFIX"} < $CUTOFF ]]; then
    rm -rf "$d"
    log "deleted $(basename "$d") (older than $KEEP_DAYS days)"
  fi
done

echo "$TODAY" >"$STAMP"
