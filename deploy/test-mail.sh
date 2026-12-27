#!/usr/bin/env bash
# Envoie un e-mail de test avec la configuration SMTP réellement chargée par l'API.
# Usage : bash deploy/test-mail.sh vous@exemple.fr
set -euo pipefail
cd "$(dirname "$0")/.."

docker compose -f deploy/docker-compose.prod.yml --env-file deploy/.env exec -T -e TEST_TO="${1:?adresse destinataire}" api node -e '
const e = process.env;
if (!e.SMTP_HOST) { console.error("SMTP_HOST absent de deploy/.env"); process.exit(1); }
const port = Number(e.SMTP_PORT || 587);
require("nodemailer")
  .createTransport({ host: e.SMTP_HOST, port, secure: port === 465, requireTLS: port !== 465, auth: { user: e.SMTP_USER, pass: e.SMTP_PASS } })
  .sendMail({ from: e.SMTP_FROM, to: e.TEST_TO, subject: "Test Ybuddy", text: "La configuration SMTP fonctionne." })
  .then((r) => console.log("Accepté par le serveur SMTP :", r.response))
  .catch((err) => { console.error("Échec :", err.message); process.exit(1); });
'
