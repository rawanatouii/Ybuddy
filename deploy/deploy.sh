#!/usr/bin/env bash
# Déploie un commit précis, vérifie la santé, et revient en arrière si l'API ne répond pas.
# Usage : bash deploy/deploy.sh <commit>
set -euo pipefail
cd "$(dirname "$0")/.."

TARGET="${1:?commit à déployer}"
PREVIOUS="$(git rev-parse HEAD)"
COMPOSE="docker compose -f deploy/docker-compose.prod.yml --env-file deploy/.env"

release() {
  git checkout --quiet --detach "$1" &&
    $COMPOSE up -d --build --wait --wait-timeout 180
}

# 1. Sauvegarde avant toute migration (sauf premier déploiement)
if $COMPOSE ps --status running --services 2>/dev/null | grep -qx db; then
  bash deploy/backup.sh
fi

# 2. Nouvelle version
git fetch --quiet origin
if release "$TARGET"; then
  echo "Déploiement réussi : $TARGET"
  exit 0
fi

# 3. Retour arrière automatique
echo "Échec du contrôle de santé, retour à $PREVIOUS" >&2
$COMPOSE logs --tail 50 api >&2 || true
release "$PREVIOUS"
exit 1
