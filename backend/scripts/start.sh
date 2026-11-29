#!/bin/sh
set -e

echo "Running database migrations..."
# Workspaces hoist the prisma CLI to the repo-root node_modules.
../node_modules/.bin/prisma migrate deploy

echo "Starting application..."
exec node dist/index.js