# Le Chalet · Superdévoluy

Application web privée pour gérer les dépenses et revenus du chalet familial à
Superdévoluy. Soldes façon Tricount (qui doit quoi), remboursements, et suivi de
la rentabilité (revenus vs dépenses).

## Stack

- **Next.js 16** (App Router) + TypeScript + Server Actions
- **Tailwind v4** + **shadcn/ui** (Base UI) — thème « chalet chaleureux »
- **PostgreSQL** + **Drizzle ORM**
- **Better Auth** (e-mail/mot de passe + plugin admin), auto-hébergé
- Stockage des justificatifs : volume local (interface compatible S3, MinIO
  branchable plus tard)
- UI **100 % en français**

## Développement local

Prérequis : Node 22 (voir `.nvmrc`, géré par `fnm`) et Docker.

```bash
cp .env.example .env          # ajustez si besoin
docker compose up -d          # Postgres local sur :5432
npm install
npm run db:migrate            # crée les tables
npm run db:seed               # crée le compte admin (depuis ADMIN_* dans .env)
npm run dev                   # http://localhost:3000
```

Données de démonstration (optionnel) : `npm run db:seed-data`.

### Scripts utiles

| Script | Rôle |
| --- | --- |
| `npm run dev` / `build` / `start` | Next.js |
| `npm test` | Tests unitaires (moteur de soldes) |
| `npm run db:generate` | Génère une migration depuis le schéma Drizzle |
| `npm run db:migrate` | Applique les migrations |
| `npm run db:studio` | Explorateur Drizzle |
| `npm run db:seed` | Crée le compte admin |

## Variables d'environnement

| Variable | Description |
| --- | --- |
| `DATABASE_URL` | Chaîne de connexion PostgreSQL |
| `BETTER_AUTH_SECRET` | Secret long et aléatoire (`openssl rand -base64 32`) |
| `BETTER_AUTH_URL` | URL publique de l'app (ex. `https://chalet.exemple.fr`) |
| `UPLOADS_DIR` | Dossier des justificatifs (volume en prod) |
| `ADMIN_NAME` / `ADMIN_EMAIL` / `ADMIN_PASSWORD` | Compte admin initial (seed) |

## Déploiement (Dokploy + GitHub)

L'app est conçue pour un **déploiement automatique depuis GitHub vers Dokploy** :

1. **Base de données** : créez un service **PostgreSQL** dans Dokploy. Notez la
   chaîne de connexion interne.
2. **Application** : créez une application Dokploy de type **Dockerfile**, reliée
   à ce dépôt GitHub (branche `main`). Chaque `git push` redéploie.
3. **Variables d'environnement** (onglet Environment) :
   ```
   DATABASE_URL=postgres://<user>:<pwd>@<service-db>:5432/<db>
   BETTER_AUTH_SECRET=<openssl rand -base64 32>
   BETTER_AUTH_URL=https://<votre-domaine>
   UPLOADS_DIR=/app/uploads
   ```
4. **Volume persistant** : montez un volume sur `/app/uploads` pour conserver les
   justificatifs entre les redéploiements.
5. **Domaine** : ajoutez votre domaine dans Dokploy (TLS automatique).
6. **Premier admin** : définissez les variables `ADMIN_*` puis lancez
   `npm run db:seed` une fois (Dokploy → Terminal de l'app). Les migrations, elles,
   s'appliquent automatiquement au démarrage du conteneur.

Le conteneur applique automatiquement les migrations au démarrage
(`docker-entrypoint.sh` → `scripts/migrate.mjs`) avant de lancer le serveur.

### Tester l'image en local

```bash
docker build -t chalet:test .
docker run --rm --network superdev_default \
  -e DATABASE_URL=postgres://chalet:chalet@chalet-db:5432/chalet \
  -e BETTER_AUTH_SECRET=dev -e BETTER_AUTH_URL=http://localhost:3001 \
  -p 3001:3000 chalet:test
```

## Modèle financier

- Toute dépense est partagée à parts égales entre les membres.
- Un revenu est une « dépense négative » créditée au membre qui l'a reçu.
- Solde d'un membre = (dépenses payées − revenus reçus) − part équitable, ajusté
  des remboursements. Les soldes somment toujours à zéro.
- Les remboursements suggérés minimisent le nombre de virements (`lib/balances.ts`).
