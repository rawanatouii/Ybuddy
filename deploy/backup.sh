#!/usr/bin/env bash
# Sauvegarde MariaDB, conservée 14 jours. À planifier chaque nuit :
#   0 3 * * * bash /opt/ybuddy/deploy/backup.sh
set -euo pipefail
cd "$(dirname "$0")/.."

mkdir -p backups && chmod 700 backups
FILE="backups/ybuddy-$(date +%F-%H%M%S).sql.gz"

docker compose -f deploy/docker-compose.prod.yml --env-file deploy/.env exec -T db \
  sh -c 'exec mariadb-dump --single-transaction -u"$MARIADB_USER" -p"$MARIADB_PASSWORD" "$MARIADB_DATABASE"' | gzip > "$FILE"
chmod 600 "$FILE"

find backups -name 'ybuddy-*.sql.gz' -mtime +14 -delete
echo "Sauvegarde créée : $FILE"
