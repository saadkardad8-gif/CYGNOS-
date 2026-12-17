#!/usr/bin/env bash
# Installation du site CYGNOS sur une machine Ubuntu (Oracle Cloud Always Free).
# Usage (en tant qu'utilisateur ubuntu) :   bash install.sh cygnos.duckdns.org git@github.com:saadkardad8-gif/CYGNOS-.git
# Relançable sans risque. Ne démarre pas le site : voir LISEZMOI.md, étape finale.
set -euo pipefail

DOMAINE="${1:-}"; DEPOT="${2:-}"
[ -n "$DOMAINE" ] && [ -n "$DEPOT" ] || { echo "Usage : bash install.sh <nom-de-domaine> <adresse-git-ssh>"; exit 1; }
[ "$(id -u)" -ne 0 ] || { echo "Lance ce script avec ton utilisateur normal (ubuntu), pas en root : il utilise sudo."; exit 1; }

echo "==> Paquets système"
sudo apt-get update -y
sudo apt-get install -y curl git build-essential python3 debian-keyring debian-archive-keyring apt-transport-https gpg iptables-persistent netfilter-persistent

echo "==> Mémoire d'appoint (2 Go) pour la compilation"
if ! swapon --show | grep -q swapfile; then
  sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile
  grep -q '/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab >/dev/null
fi

echo "==> Node.js 22"
if ! command -v node >/dev/null || [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 22 ]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
  sudo apt-get install -y nodejs
fi

echo "==> Caddy (HTTPS automatique)"
if ! command -v caddy >/dev/null; then
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | sudo gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | sudo tee /etc/apt/sources.list.d/caddy-stable.list >/dev/null
  sudo apt-get update -y && sudo apt-get install -y caddy
fi

echo "==> Pare-feu de la machine : ports 80 et 443"
for p in 80 443; do
  sudo iptables -C INPUT -p tcp --dport "$p" -j ACCEPT 2>/dev/null || sudo iptables -I INPUT 5 -p tcp --dport "$p" -j ACCEPT 2>/dev/null || sudo iptables -I INPUT -p tcp --dport "$p" -j ACCEPT
done
sudo netfilter-persistent save

echo "==> Utilisateur et dossiers"
id cygnos >/dev/null 2>&1 || sudo useradd --system --create-home --home-dir /opt/cygnos --shell /usr/sbin/nologin cygnos
sudo mkdir -p /opt/cygnos/.ssh /opt/cygnos/cygnos-sauvegardes
sudo chown -R cygnos:cygnos /opt/cygnos
sudo chmod 700 /opt/cygnos/.ssh

echo "==> Clé de lecture du dépôt privé (deploy key)"
if [ ! -f /opt/cygnos/.ssh/id_ed25519 ]; then
  sudo -H -u cygnos ssh-keygen -t ed25519 -N '' -C "cygnos-oracle" -f /opt/cygnos/.ssh/id_ed25519 >/dev/null
fi
sudo -H -u cygnos sh -c 'ssh-keyscan -t ed25519 github.com > /opt/cygnos/.ssh/known_hosts 2>/dev/null'
echo
echo "------------------------------------------------------------------"
echo "Ajoute cette clé sur GitHub : dépôt > Settings > Deploy keys > Add deploy key"
echo "(titre : oracle, NE PAS cocher « Allow write access »)."
echo
sudo cat /opt/cygnos/.ssh/id_ed25519.pub
echo "------------------------------------------------------------------"
read -r -p "Quand c'est fait, appuie sur Entrée pour continuer... " _

echo "==> Code du site"
if [ ! -d /opt/cygnos/site/.git ]; then
  sudo -H -u cygnos git clone "$DEPOT" /opt/cygnos/site
fi
sudo -H -u cygnos bash -c 'cd /opt/cygnos/site && git pull --ff-only && npm ci --no-audit --no-fund && npm run build'
sudo -H -u cygnos bash -c 'cd /opt/cygnos/site && git rev-parse HEAD | sed "s/^/RAILWAY_GIT_COMMIT_SHA=/" > /opt/cygnos/version.env'

echo "==> Clés du site (.env.local)"
if [ ! -f /opt/cygnos/site/.env.local ]; then
  sudo -H -u cygnos bash -c 'cd /opt/cygnos/site && npm run setup'
  sudo -H -u cygnos bash -c "echo 'SITE_URL=https://$DOMAINE' >> /opt/cygnos/site/.env.local"
else
  echo "(.env.local existe déjà : conservé)"
fi

echo "==> Service et HTTPS"
sudo cp /opt/cygnos/site/deploy/oracle/cygnos.service /etc/systemd/system/cygnos.service
sed "s/NOM_DE_DOMAINE/$DOMAINE/" /opt/cygnos/site/deploy/oracle/Caddyfile.modele | sudo tee /etc/caddy/Caddyfile >/dev/null
sudo systemctl daemon-reload
sudo systemctl enable cygnos >/dev/null 2>&1
sudo systemctl reload caddy || sudo systemctl restart caddy

echo "==> Sauvegarde automatique chaque nuit (3 h), 14 copies gardées"
sudo tee /etc/cron.d/cygnos-sauvegarde >/dev/null <<CRON
0 3 * * * cygnos cd /opt/cygnos/site && /usr/bin/node scripts/sauvegarder-base.mjs /opt/cygnos/cygnos-sauvegardes 14 >> /opt/cygnos/sauvegarde.log 2>&1
CRON

echo "==> Script de mise à jour"
sudo install -m 755 /opt/cygnos/site/deploy/oracle/mettre-a-jour.sh /usr/local/bin/cygnos-maj

echo
echo "Installation terminée. Le site n'est PAS encore démarré :"
echo "  1. (si tu viens de Railway) remplace les 3 clés de /opt/cygnos/site/.env.local et copie ta base, voir LISEZMOI.md"
echo "  2. sudo systemctl start cygnos"
