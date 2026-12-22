@echo off
docker compose --env-file backend\.env up -d
cd backend
call npm install
npm run start:dev
