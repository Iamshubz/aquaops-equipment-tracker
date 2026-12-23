#!/bin/sh
set -e

echo "Applying AquaOps database migrations..."
npx prisma migrate deploy

if [ "$SEED_DEMO_DATA" = "true" ]; then
  echo "Seeding AquaOps development demo data..."
  node dist-seed/prisma/seed.js
fi

echo "Starting AquaOps API server..."
exec node dist/server.js
