# Despliegue de producción single EC2 (backend + PostgreSQL)

Requisito de referencia: `docs/requirements/12-ec2-single-instance-deployment.md`.

> **Alcance**: solo backend + PostgreSQL + Caddy en una única EC2 (`us-east-2`). El frontend React/Vite **no forma parte de este stack** (no se conteneriza ni se sirve desde la EC2); se despliega manualmente por separado.

## Estado actual (2026-12-27)

- Terraform aplicado: 9 recursos creados (EC2 `i-081c6c9bb1271be78` `t3.medium`, EIP `3.136.206.242`, SG `sg-01f1f82690fd839a9`, EBS datos `vol-0703fa0949cbc0744` montado en `/mnt/levertools-data`, key pair `levertools-prod-backend`, rol/instance profile `levertools-backend-role`).
- Contenedores `levertools-prod-postgres-1` (healthy) y `levertools-prod-api-1` (healthy, solo `127.0.0.1:3000`).
- Migraciones `001_schema`…`016_brand_levertools` aplicadas y skills sincronizadas (10 skills).
- Caddy v2.11.9 activo en el host con `/etc/caddy/Caddyfile` (TLS Let's Encrypt propio); `api.levertools.com` está **proxied en Cloudflare** y responde `200` en `https://api.levertools.com/api/health` (requiere SSL/TLS de Cloudflare en **Full (strict)**).
- **IP real detrás de Cloudflare**: el `Caddyfile` incluye un bloque global `servers { trusted_proxies static <rangos Cloudflare IPv4/IPv6>; client_ip_headers CF-Connecting-IP }`, `reverse_proxy 127.0.0.1:3000 { header_up X-Forwarded-For {client_ip} }` y `log` en el site. Caddy solo confía en `CF-Connecting-IP` cuando el peer es de Cloudflare y reenvía a Express un `X-Forwarded-For` con la IP real (`header_up` es obligatorio: sin él Caddy añade la IP del edge de Cloudflare al final del header y Express con `TRUST_PROXY=1` toma esa IP de EE. UU.). Express obtiene la IP real del visitante (`req.ip`), que es la que se envía a Adcombo. Si Cloudflare publica rangos nuevos (`cloudflare.com/ips-v4`, `/ips-v6`), actualizar la lista en el `Caddyfile`, copiarlo a `/etc/caddy/Caddyfile`, validar con `sudo caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile` y `sudo systemctl reload caddy`.
- **Cómo verificar la IP real**: tras una petición vía Cloudflare, en `sudo docker compose logs api` el campo `x-forwarded-for` del request debe ser un único valor con la IP del visitante (no `"<ip>, <ip edge>"`).

Acceso: `ssh -i ~/.ssh/levertools-prod ec2-user@3.136.206.242` (el SG solo permite el puerto 22 desde `admin_cidr` en `terraform.tfvars`).

## Layout en la EC2 (`/opt/levertools`)

```text
/opt/levertools/
├── docker-compose.yml       # copia de deploy/docker-compose.prod.yml
├── backend.env              # chmod 600 (desde backend.env.example)
├── postgres.env             # chmod 600 (desde postgres.env.example)
└── backend/                 # código de Backend/ (sin .env, node_modules, dist, tests, docs)
```

Datos persistentes en EBS:

```text
/mnt/levertools-data/postgres
/mnt/levertools-data/backups
```

## Servicios

- `postgres`: `postgres:19.0-alpine`, sin puertos publicados, volumen en `/mnt/levertools-data/postgres`.
- `api`: imagen `levertools-api:<tag>`, publicada solo en `127.0.0.1:3000`.
- Caddy: instalado en el host (systemd), `/etc/caddy/Caddyfile` con reverse proxy TLS a `127.0.0.1:3000`.

## Build de la imagen

`docker compose build api` requiere buildx ≥ 0.17.0 y AL2023 trae 0.12.2. Construir con BuildKit directamente y luego levantar con Compose usando la imagen ya creada:

```bash
cd /opt/levertools
sudo docker build -t levertools-api:prod /opt/levertools/backend
sudo docker compose up -d api
```

## Comandos base

```bash
cd /opt/levertools
sudo docker compose up -d postgres
sudo docker compose run --rm api node dist/db/migrate-cli.js
sudo docker compose up -d api
sudo systemctl reload caddy
```

Verificar:

```bash
sudo docker compose ps
curl -fsS http://127.0.0.1:3000/api/health
curl -fsS http://127.0.0.1:3000/api/ready
curl -fsS https://api.levertools.com/api/health
# IP real resuelta por Caddy en el access log (journald):
sudo journalctl -u caddy --since '5 minutes ago' --no-pager | grep client_ip | tail -3
```

## Notas

- `admin_cidr` en `terraform.tfvars` debe reflejar la IP pública del operador; si cambia, actualizar y aplicar Terraform.
- `backend.env` en producción exige `NODE_ENV=production`, `DB_DRIVER=postgres`, `PUBLISH_DRIVER=aws`, secretos (`SESSION_SECRET`, `CSRF_SECRET`, `ENCRYPTION_KEY_B64`), `MAIL_TRANSPORT=resend` + `RESEND_API_KEY`, `AI_PROVIDER=deepseek` + `BUILDER_IA_DEEPSEEK` y los IDs de CloudFront. Sin claves AWS estáticas: la EC2 usa el instance profile `levertools-backend-role`.
- `PUBLIC_APP_URL` y `CORS_ORIGINS` apuntan a `https://app.levertools.com` (origen previsto del frontend manual); si el frontend usa otro origen, actualizar y reiniciar `api`.
- El frontend se despliega aparte, de forma manual; no se copia a la EC2.
