# Journal des versions

Format [Keep a Changelog](https://keepachangelog.com/fr/), versionnement [SemVer](https://semver.org/lang/fr/).

## [1.3.1] - Décembre 2026

### Corrigé
- Le client qui s'inscrit depuis le lien d'un coach arrive sur son formulaire après la confirmation, même si l'e-mail est ouvert sur un autre appareil ou navigateur
- Le nom donné à l'inscription est repris dans le formulaire de demande

## [1.3.0] - Décembre 2026

### Ajouté
- Le client demande une modification de son programme par formulaire (motif, jour, message), le coach est prévenu par e-mail
- Le coach modifie un programme envoyé en créant une nouvelle version ; le client garde l'ancienne jusqu'à l'envoi
- Séries et répétitions modifiables exercice par exercice, titre libre pour chaque jour
- Fiche du client affichée pendant la composition du programme
- Champ de précision quand le client choisit « Autre » (blessure, problème de santé)

### Corrigé
- E-mails : connexion SMTP testée au démarrage, configuration incomplète refusée, panne signalée à l'administrateur
- `deploy/test-mail.sh` vérifie l'envoi réel depuis le serveur

### Sécurité
- Demandes de modification : réservées au client destinataire et à son coach, absentes de l'e-mail et des réponses administrateur
- Le retrait du consentement efface aussi le texte de ces demandes

## [1.2.1] - Décembre 2026

### Sécurité
- Journal de sécurité Winston (OWASP A09) : connexions, refus, force brute, violations de propriété
- Réponse strictement identique pour un jour ou un exercice inexistant et pour celui d'un tiers

## [1.2.0] - Décembre 2026

### Sécurité
- SEC-01 : `GET /coaches/slug/:slug` et `GET /coaches` ne renvoient plus le hash bcrypt ni l'e-mail
- SEC-02 : contrôle de propriété sur les fiches clients, demandes, programmes, jours et exercices
- SEC-03 : inscription avec le rôle ADMIN interdite
- SEC-04 : clé d'API retirée du code, secrets vérifiés au démarrage
- SEC-05 : DTO validés sur toutes les routes, identifiants et filtres typés
- SEC-06 : mots de passe de 12 caractères et 4 types, bcrypt coût 12, jeton de 24 h
- SEC-07 : `synchronize` désactivé en production, migrations versionnées, Swagger fermé
- SEC-08 : audit npm réellement bloquant, Node.js 22 (Node.js 20 n'est plus maintenu)
- SEC-09 : lien de confirmation d'e-mail à usage unique, expirant après 24 h et stocké haché

### Ajouté
- E-mail de réponse du coach au client
- Consentement explicite aux données de santé, retrait et effacement par le client
- Verrouillage du programme envoyé, choix des séries et répétitions
- Journal des requêtes, sonde `/api/health`
- Déploiement continu avec Docker, Caddy, sauvegarde et retour arrière
- 88 tests supplémentaires (121 au total), dont 63 scénarios HTTP

### Corrigé
- BUG-09 : le lien d'évitement pointait vers une cible absente
- BUG-10 : retour à la page du coach après inscription
- BUG-11 : la modification d'un exercice envoyait des champs refusés par l'API

### Modifié
- Interface entièrement en français, conforme à `lang="fr"`
- Polices Google retirées (aucun appel à un tiers)

## [1.1.0] - Juillet et août 2026

### Ajouté
- Vérification de l'adresse e-mail à l'inscription
- Notifications : nouvelle demande au coach, programme prêt au client
- Suppression d'un compte par l'administrateur
- Images Docker et déploiement sur VPS

### Corrigé
- BUG-07 : redirection et message quand la session expire
- BUG-08 : l'erreur « identifiants invalides » disparaissait au rechargement
- Messages d'erreur du serveur affichés dans l'interface

### Sécurité (novembre 2026, avant la 1.2.0)
- Premiers correctifs : hash masqué, rôle ADMIN fermé à l'inscription, contrôle partiel de propriété

## [1.0.0] - Juillet 2026
- Authentification JWT, trois rôles, création de programmes, catalogue d'exercices
- Intégration continue GitHub Actions, 33 tests unitaires
