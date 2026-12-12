#!/bin/bash
# MongoDB + photos backup, run by every publish (lib/backup.ts); no cron, so a later publish the same day refreshes it:
#   1. dump <db> (+ copy <photos-dir>) to a temp folder
#   2. keep it as <prefix>YYYY-MM-DD only if it differs from the newest backup (unchanged DB → nothing new on disk)
#   3. delete dated backups older than KEEP_DAYS (default 30), always keeping the newest one
#   4. if BACKUP_OFFSITE is set (user@host:dir/), copy <prefix> there with rsync over ssh
# Usage: mongo-backup.sh <db> <folder-prefix> [photos-dir]
#   mongo-backup.sh ondesta   $HOME/OndEsta-backup/ $HOME/OndEsta-data/photos
# Only folders named exactly <prefix>YYYY-MM-DD are touched; hand-made ones (backup-…-before-repair) are never deleted.
set -euo pipefail
DB=$1 PREFIX=$2 PHOTOS=${3:-}
KEEP_DAYS=${KEEP_DAYS:-30}
TODAY=$(date +%F)
mkdir -p "$PREFIX"
log() { echo "$(date '+%F %T') $DB: $*" | tee -a "${PREFIX}backup.log"; }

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

if [ -n "${BACKUP_OFFSITE:-}" ]; then
  # -H keeps the photo hard links, so the copy is as small as the local one.
  # shortcut: no --delete, so the offsite box keeps every dated backup forever (a few MB each); prune there by hand if it grows
  if rsync -aH -e "ssh -o BatchMode=yes -o ConnectTimeout=10" "$PREFIX" "$BACKUP_OFFSITE"; then
    log "copied to $BACKUP_OFFSITE"
  else
    log "offsite copy to $BACKUP_OFFSITE FAILED (local backup is fine)"
    exit 2
  fi
fi
