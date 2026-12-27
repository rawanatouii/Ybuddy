# Ybuddy

Plateforme web qui relie coachs sportifs indépendants et clients : le client remplit une demande depuis le lien public du coach, le coach l'accepte, compose un programme et l'envoie.

**Technologies** : NestJS 10, React 18, TypeScript, MariaDB 10.11, Docker, Caddy, GitHub Actions.

## Installation locale

Prérequis : Node.js 22, Docker.

```bash
git clone https://github.com/rawanatouii/Ybuddy.git && cd Ybuddy
cp backend/.env.example backend/.env      # puis remplacer les valeurs CHANGE_ME et ADMIN_*
docker compose --env-file backend/.env up -d

cd backend  && npm ci && npm run start:dev    # http://localhost:3000/api/docs
cd frontend && npm ci && npm run dev          # http://localhost:5173
```

Catalogue d'exercices (facultatif, demande une clé RapidAPI dans `.env`) : `npm run seed` dans `backend`.

## Tests

```bash
cd backend && npm run test:cov                 # tests unitaires et tests d'attaque HTTP
node scripts/smoke-security.mjs                # contrôle d'une API démarrée (base jetable uniquement)
```

## Déploiement

```bash
cd /opt/ybuddy
cp deploy/.env.example deploy/.env             # domaine, secrets, SMTP
bash deploy/deploy.sh "$(git rev-parse origin/main)"
bash deploy/test-mail.sh vous@exemple.fr       # vérifie l'envoi réel des e-mails
```

Le job `deploy` fait la même chose à chaque push sur `main` si la variable de dépôt `DEPLOY_ENABLED` vaut `true` et si les secrets `VPS_HOST`, `VPS_USER`, `VPS_SSH_KEY` et `VPS_KNOWN_HOSTS` existent.

## Droits d'accès

| Ressource | Anonyme | Client | Coach | Admin |
|---|---|---|---|---|
| Profil public d'un coach | nom, accroche, lien | idem | idem | idem |
| Fiche santé d'un client | non | la sienne | clients qui l'ont sollicité | nom seulement |
| Demandes | non | les siennes | celles reçues | sans donnée de santé |
| Programmes | non | reçus | les siens ; après envoi, par une nouvelle version | lecture |
| Demandes de modification | non | les siennes | celles de ses clients | non |
| Catalogue d'exercices | non | lecture | lecture | gestion |
| Utilisateurs et statistiques | non | non | non | lecture, suppression d'un compte |

Une ressource appartenant à un tiers répond 404, comme une ressource inexistante.

Historique : [CHANGELOG.md](CHANGELOG.md)
