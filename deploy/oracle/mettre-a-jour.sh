#!/usr/bin/env bash
# Met le site à jour depuis GitHub :   cygnos-maj
set -euo pipefail
sudo -H -u cygnos bash -c 'cd /opt/cygnos/site && node scripts/sauvegarder-base.mjs /opt/cygnos/cygnos-sauvegardes 14 || true'
sudo -H -u cygnos bash -c 'cd /opt/cygnos/site && git pull --ff-only && npm ci --no-audit --no-fund && npm run build && git rev-parse HEAD | sed "s/^/RAILWAY_GIT_COMMIT_SHA=/" > /opt/cygnos/version.env'
sudo systemctl restart cygnos
sleep 3
systemctl is-active cygnos && echo "Site mis à jour."
