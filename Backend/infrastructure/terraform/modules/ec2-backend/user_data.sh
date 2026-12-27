#!/bin/bash
set -euxo pipefail

dnf -y update
# curl-minimal ya viene en AL2023 y provee el binario curl; instalar "curl" entra en conflicto.
dnf -y install docker tar gzip ca-certificates libcap xfsprogs

systemctl enable --now docker

mkdir -p /usr/local/lib/docker/cli-plugins
curl -fsSL "https://github.com/docker/compose/releases/latest/download/docker-compose-linux-x86_64" \
  -o /usr/local/lib/docker/cli-plugins/docker-compose
chmod 0755 /usr/local/lib/docker/cli-plugins/docker-compose

id -u caddy >/dev/null 2>&1 || useradd --system --home-dir /var/lib/caddy --create-home --shell /usr/sbin/nologin caddy
curl -fsSL "https://caddyserver.com/api/download?os=linux&arch=amd64" -o /usr/bin/caddy
chmod 0755 /usr/bin/caddy
setcap "cap_net_bind_service=+ep" /usr/bin/caddy
mkdir -p /etc/caddy /var/lib/caddy

cat >/etc/systemd/system/caddy.service <<'EOF'
[Unit]
Description=Caddy web server
After=network-online.target
Wants=network-online.target

[Service]
User=caddy
Group=caddy
ExecStart=/usr/bin/caddy run --environ --config /etc/caddy/Caddyfile
ExecReload=/usr/bin/caddy reload --config /etc/caddy/Caddyfile --force
TimeoutStopSec=5s
LimitNOFILE=1048576
PrivateTmp=true
ProtectSystem=full
AmbientCapabilities=CAP_NET_BIND_SERVICE
CapabilityBoundingSet=CAP_NET_BIND_SERVICE

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable caddy

mkdir -p /opt/levertools /mnt/levertools-data /mnt/levertools-data/postgres /mnt/levertools-data/backups

DEV="/dev/disk/by-id/nvme-Amazon_Elastic_Block_Store_${data_volume_id}"
for _ in $(seq 1 60); do
  [ -e "$DEV" ] && break
  sleep 2
done
if [ -e "$DEV" ]; then
  if ! blkid "$DEV" >/dev/null 2>&1; then
    mkfs.xfs -f "$DEV"
  fi
  UUID=$(blkid -s UUID -o value "$DEV")
  grep -q "$UUID" /etc/fstab || echo "UUID=$UUID /mnt/levertools-data xfs defaults,nofail 0 2" >> /etc/fstab
  mount -a
  mkdir -p /mnt/levertools-data/postgres /mnt/levertools-data/backups
fi
