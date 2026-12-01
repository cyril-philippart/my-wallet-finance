#!/bin/sh
# Sauvegarde quotidienne de PostgreSQL dans /backups (monté depuis l'hôte).
# Vérifie chaque heure si la sauvegarde du jour (UTC) existe et la crée sinon,
# ce qui rattrape automatiquement un redémarrage ou un échec ponctuel.
set -eu
umask 022

backup_dir=/backups
keep_days="${BACKUP_KEEP_DAYS:-30}"

while true; do
  day="$(date -u +%Y%m%d)"
  if ! ls "$backup_dir"/nightly-"$day"T*.dump >/dev/null 2>&1; then
    file="$backup_dir/nightly-$(date -u +%Y%m%dT%H%M%SZ).dump"
    if pg_dump --format=custom > "$file.partial" \
      && [ -s "$file.partial" ] \
      && pg_restore --list "$file.partial" > /dev/null; then
      mv "$file.partial" "$file"
      echo "Sauvegarde quotidienne créée : $file"
      find "$backup_dir" -type f -name 'nightly-*.dump' -mtime +"$keep_days" -delete
    else
      rm -f "$file.partial"
      echo "Échec de la sauvegarde quotidienne, nouvel essai dans une heure." >&2
    fi
  fi
  sleep 3600
done
