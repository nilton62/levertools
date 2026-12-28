# Despliegue de backend y PostgreSQL en una sola EC2 (AWS)

- **Estado**: **backend + PostgreSQL desplegados el 2026-12-27** en la EC2 `lt-prod-backend` (`us-east-2`, IP pública `3.136.206.242`, `api` y `postgres` healthy, migraciones aplicadas). `https://api.levertools.com` responde vía **proxy de Cloudflare** (Caddy con Let's Encrypt en el origen); IP real del visitante resuelta en Caddy con `trusted_proxies` + `CF-Connecting-IP` (Opción 2, ver §4.1).
- **Alcance**: **solo backend + PostgreSQL + Caddy en una única EC2** (Terraform/EC2). **El frontend React/Vite queda fuera de alcance**: no forma parte del stack Docker/EC2 y se despliega manualmente por separado en Cloudflare (ver §8).
- **Relacionado**: `10-docker-runtime.md`, `02-api-contract.md`, `04-security.md`, `../architecture/02-system.md`, `../decisions/0007-backend-single-ec2-docker.md`, `../infrastructure/02-architecture.md`, `../infrastructure/06-domains-ssl.md`, `../infrastructure/09-iam-and-credentials.md`, `../infrastructure/12-validation-and-runbooks.md`.

> Este documento es la fuente de verdad del despliegue de producción. Sustituye cualquier lectura anterior que asumiera tres contenedores (`api` + `postgres` + `caddy`) o frontend en EC2. El compose local de `Backend/` sigue siendo solo API + PostgreSQL externo (`../DB`).

## 1. Objetivo

Desplegar de forma profesional, reproducible, segura y operable **solo el stack de backend y base de datos** (el frontend se despliega manualmente por separado y no forma parte de este stack):

- **Backend Node/Express** y **PostgreSQL 19** en **una única instancia EC2** en `us-east-2`, con **exactamente 2 contenedores/imágenes Docker**:
  1. `api` (imagen construida desde `Backend/Dockerfile`).
  2. `postgres` (imagen oficial `postgres:19.0-alpine`).
- **Caddy instalado en el host** (systemd) como reverse proxy TLS para `api.levertools.com`, fuera de Docker para no añadir una tercera imagen/contenedor.
- Sin segunda instancia EC2, sin ALB, ECS, RDS, NAT Gateway ni ECR en esta fase (ADR 0007).

## 2. Arquitectura objetivo

```text
FUERA DE ALCANCE (despliegue manual y separado): Front React/Vite → Cloudflare (app.levertools.com)

DNS (registro manual, no bloquea el apply)
└── api.levertools.com ──> A proxied (Cloudflare) ──> Elastic IP EC2 us-east-2
    (Caddy confia en CF-Connecting-IP solo desde rangos de Cloudflare → Express ve la IP real)

EC2 única (Amazon Linux 2023 o Ubuntu 24.04 LTS)
├── Caddy en host (systemd, 80/443, Let's Encrypt)
│     └── reverse_proxy 127.0.0.1:3000
├── Docker red interna lever-net
│   ├── api       (imagen levertools-api:<tag>, Node/Express :3000)
│   └── postgres  (postgres:19.0-alpine, :5432, volumen en EBS)
└── EBS datos /mnt/levertools-data (PostgreSQL + backups locales)
```

### Decisiones obligatorias

- **Frontend**: fuera de alcance de este despliegue; no se conteneriza ni se ejecuta en la EC2. Se despliega manualmente por separado (ver §8).
- **Backend y BD**: una sola EC2; `api` y `postgres` en el mismo host y en la misma red Docker interna.
- **Dos imágenes Docker en producción**:
  - `levertools-api:<version>` (o tag inmutable equivalente) construida desde `Backend/Dockerfile`.
  - `postgres:19.0-alpine`.
- **Caddy fuera de Docker**: binario/servicio del sistema con TLS automático. No se usa `caddy` como imagen Docker en producción.
- **No construir una imagen `migrate` adicional**: las migraciones se ejecutan con la misma imagen `api` en un contenedor efímero:
  ```bash
  docker compose run --rm api node dist/db/migrate-cli.js
  ```
  (El stage `migrate` del Dockerfile actual no se usa en producción; ver §10).
- **PostgreSQL no se publica a internet** y no se expone en `0.0.0.0`.
- **API solo escucha en loopback del host** (`127.0.0.1:3000:3000`); el único puerto público de aplicación es Caddy (80/443).
- **Sin claves AWS estáticas en la EC2**: se usa el instance profile `levertools-backend-role`.
- **Secretos fuera de Git/imagen**: archivos de entorno `chmod 600` en `/opt/levertools/` o gestor de secretos del host.

## 3. Recursos AWS y Terraform

Se añadirá el módulo Terraform `modules/ec2-backend` y se integrará en `environments/production` (el estado remoto ya está en S3 `levertools-tfstate-024902988681-us-east-2`, `us-east-2`).

| Recurso | Nombre lógico | Especificación |
| --- | --- | --- |
| EC2 | `lt-prod-backend` | `t3.medium` (2 vCPU, 4 GB) recomendado; `t3.small` solo si hay restricción de coste y la imagen se compila fuera. AMI Amazon Linux 2023 o Ubuntu 24.04 LTS. |
| Subred | Default VPC / subred pública `us-east-2` | Asociar Elastic IP. SCP regional permite recursos regionales solo en `us-east-2`. |
| Elastic IP | `lt-prod-backend-eip` | Asociada a la EC2; DNS `api.levertools.com` tipo `A` **proxied en Cloudflare** (nube naranja); la IP real del cliente se resuelve en Caddy con `trusted_proxies` + `CF-Connecting-IP`. |
| Security Group | `lt-prod-backend-sg` | Entrada 80/443 desde `0.0.0.0/0` y `::/0`; 22 solo desde IP de administrador (o sin 22 si se usa SSM); salida HTTPS/DNS necesaria. Nunca abrir 3000, 5432 ni 5433 a internet. |
| Disco raíz | gp3 cifrado | 20–30 GB; SO, Docker y logs con rotación. |
| Disco de datos | gp3 cifrado | 30–40 GB mínimo, montado en `/mnt/levertools-data`; contiene `postgres/` y `backups/`. |
| Instance profile | `levertools-backend-role` | S3 `GetObject`/`PutObject`/`DeleteObject`/`ListBucket` limitado a `sites/*` de ambos buckets; CloudFront Distribution Tenants, certificados gestionados e invalidaciones por tenant; sin IAM/EC2/ACM directo. |
| Backups | Snapshots EBS + `pg_dump` | Política de retención; copia cifrada fuera del volumen primario cuando sea posible. |
| Etiquetas | `Project=levertools`, `Environment=production`, `ManagedBy=terraform` | Aplicadas a todos los recursos. |

### 3.1 IAM necesario para aplicar Terraform

El usuario `levertools-agent` necesita, además de lo ya adjunto (`ReadOnlyAccess`, `AmazonS3FullAccess`, `CloudFrontFullAccess`, `AWSCertificateManagerFullAccess`, `AmazonEC2FullAccess`):

- `BackendInstanceRole`: crear/etiquetar rol e instance profile `levertools-backend-role`, y `PutRolePolicy`/`GetRolePolicy`/`DeleteRolePolicy` sobre ese rol.
- `PassBackendRoleToEC2`: `iam:PassRole` limitado a `levertools-backend-role` con condición `iam:PassedToService=ec2.amazonaws.com`.
- Si se usa SSM en lugar de SSH: `AmazonSSMManagedInstanceCore` en el rol y `ssm:StartSession`/`ssm:SendCommand` en la identidad que opera.

No usar `AdministratorAccess` ni claves estáticas en la instancia.

### 3.2 Estado verificado de permisos (2026-12-27)

Comprobación real con AWS CLI (simulación IAM) y estado tras el apply:

- Identidad: cuenta `024902988681`, usuario `levertools-agent`, perfil CLI `levertools`.
- **Políticas adjuntas**: `ReadOnlyAccess`, `AmazonS3FullAccess`, `CloudFrontFullAccess`, `AWSCertificateManagerFullAccess`, `AmazonEC2FullAccess`, **`IAMFullAccess`** (adjuntada el 2026-12-27; sin políticas inline). `IAMFullAccess` cubre de sobra el bloque IAM necesario; se recomienda sustituirla más adelante por la política acotada de [`16-iam-levertools-agent-policy.md`](../infrastructure/16-iam-levertools-agent-policy.md).
- **Permitido**: EC2 en `us-east-2` (`RunInstances`, `CreateKeyPair`, `CreateSecurityGroup`, `CreateVolume`, `AttachVolume`, `AllocateAddress`, `AssociateAddress`, `CreateTags`, etc.); IAM (`CreateRole`, `TagRole`, `PutRolePolicy`, `CreateInstanceProfile`, `TagInstanceProfile`, `AddRoleToInstanceProfile`, `PassRole`, y ciclo de vida); S3/CloudFront/ACM.
- **Denegado**: `ssm:StartSession`/`ssm:SendCommand` (`implicitDeny`). No bloquea: el acceso es por SSH con `admin_cidr`.
- El perfil CLI tiene región por defecto `us-east-1`; los comandos regionales deben usar `--region us-east-2`. El backend de Terraform no lee `aws_profile` del tfvars: exportar `AWS_PROFILE=levertools`.
- No se usan claves AWS estáticas en `backend.env`; la EC2 usa el instance profile `levertools-backend-role`.

## 4. DNS, TLS y rutas

### 4.1 Hostnames de producción

| Hostname | Destino | DNS | TLS |
| --- | --- | --- | --- |
| `app.levertools.com` | **Fuera de alcance** (frontend manual, no incluido en este despliegue) | — | — |
| `api.levertools.com` | Elastic IP EC2 `3.136.206.242` (Caddy) | `A`, **proxied en Cloudflare** (nube naranja, registro manual) | Cloudflare → Caddy + Let's Encrypt (modo SSL **Full (strict)**) |

- **Decisión (2026-12-27)**: `api.levertools.com` se mantiene **proxied en Cloudflare** para tener WAF/rate limiting de edge, mitigación DDoS y ocultar la IP del origen. El registro `A api` → `3.136.206.242` es manual; Cloudflare termina el TLS del cliente y reenvía al origen (Caddy tiene su propio certificado Let's Encrypt válido, por lo que el modo SSL debe ser **Full (strict)**).
- **IP real del visitante**: Caddy configura `trusted_proxies` con los rangos oficiales de Cloudflare (`cloudflare.com/ips-v4` e `/ips-v6`) y `client_ip_headers CF-Connecting-IP`. Solo si el peer TCP es Cloudflare se acepta `CF-Connecting-IP`; Caddy reescribe `X-Forwarded-For` con esa IP y Express (`TRUST_PROXY=1`, confía en Caddy) obtiene la IP real en `req.ip`. Así Adcombo recibe la IP del visitante (no la del edge de Cloudflare/EE. UU.), y rate limiting, `ip_hash` y logs usan la IP real.
- **Anti-spoofing**: un cliente que conecte directo a `3.136.206.242` no está en `trusted_proxies`; su cabecera `CF-Connecting-IP` se ignora y se usa su IP real. No subir `TRUST_PROXY` a 2 ni confiar en `X-Forwarded-For` sin validar el peer.
- **Mantenimiento**: si Cloudflare publica rangos nuevos, actualizar la lista de `trusted_proxies` en `Backend/deploy/Caddyfile` y en `/etc/caddy/Caddyfile` de la EC2 y recargar Caddy (`sudo systemctl reload caddy`). Cambian rara vez.
- **Hardening pendiente (requiere aprobación)**: restringir el SG de la EC2 (80/443) a los rangos de Cloudflare y/o activar Authenticated Origin Pulls (mTLS Cloudflare → Caddy) para que el origen no sea accesible saltándose Cloudflare. Mientras tanto, el origen sigue escuchando en 80/443 para cualquier IP.
- Cuando el frontend manual esté publicado en `app.levertools.com`, ambos hostnames comparten el dominio registrable `levertools.com`; la cookie de sesión `SameSite=Lax` funciona entre ambos.
- `PUBLIC_APP_URL` y `CORS_ORIGINS` quedan con `https://app.levertools.com` como valor previsto; si el frontend manual usa otro origen, actualizar esas variables en `/opt/levertools/backend.env` y reiniciar `api`.
- No crear ni modificar el wildcard de `levertools-sand.website` ni los tenants de CloudFront existentes.
- **Sobre usar una dirección por defecto de AWS para el API**: la EC2 expone IP pública y DNS público, pero no proporciona un certificado TLS gestionado para ese nombre. Usar `http://<ip>:3000` o el DNS público de EC2 solo sirve para pruebas internas sin cookies/OTP; no es aceptable para producción porque el frontend HTTPS en Workers bloquearía mixed content y la cookie sería cross-site. Para producción se exige un hostname HTTPS del dominio `levertools.com` (recomendado `api.levertools.com`).
- No usar `app.levertools.com` para el API: ese hostname pertenece al frontend.

### 4.2 Caddy en el host

- Instalar Caddy desde el repositorio oficial y gestionarlo con `systemd`.
- Configuración en `/etc/caddy/Caddyfile`:

```caddyfile
# Opciones globales: confiar solo en los rangos oficiales de Cloudflare y tomar
# la IP del cliente de CF-Connecting-IP (ver Backend/deploy/Caddyfile para la lista completa).
{
    servers {
        trusted_proxies static <rangos IPv4/IPv6 de Cloudflare>
        client_ip_headers CF-Connecting-IP
    }
}

api.levertools.com {
    reverse_proxy 127.0.0.1:3000 {
        header_up X-Forwarded-For {client_ip}
    }
    log
}
```

- La lista completa y actualizada de rangos está en `Backend/deploy/Caddyfile` (fuente: `https://www.cloudflare.com/ips-v4` y `/ips-v6`).
- **`header_up X-Forwarded-For {client_ip}` es imprescindible**: sin él, el `reverse_proxy` de Caddy añade la IP del peer (edge de Cloudflare) al final del `X-Forwarded-For` (`<visitante>, <edge>`) y Express con `TRUST_PROXY=1` toma esa IP de EE. UU. como `req.ip` (bug confirmado en logs de la API y corregido el 2026-12-27). Con `header_up`, Express recibe un único valor: la IP real resuelta por Caddy.
- Caddy escucha 80/443, obtiene y renueva certificados Let's Encrypt automáticamente y redirige HTTP a HTTPS. Con Cloudflare proxied, la validación ACME puede llegar a través del proxy; el certificado del origen es el que usa Cloudflare en modo Full (strict).
- Certificados y estado en `/var/lib/caddy`; el puerto 80 debe estar accesible para el challenge ACME.
- El acceso `log` escribe logs de acceso JSON en journald (`journalctl -u caddy`); el campo `client_ip` es la IP real resuelta y `remote_ip` el peer inmediato (edge de Cloudflare o cliente directo).
- Si Caddy no puede obtener certificado, revisar DNS `A` (debe resolver a la Elastic IP), puertos 80/443 y logs de Caddy; no exponer el puerto 3000 como alternativa.
- El contenedor `api` no publica TLS ni 443.

## 5. Docker Compose de producción

Ubicación recomendada en la EC2: `/opt/levertools/docker-compose.yml` (fuera del compose local de desarrollo). Mantener `Backend/docker-compose.yml` para desarrollo local con PostgreSQL externo.

Requisitos del compose:

- Servicios: únicamente `api` y `postgres`.
- Red interna `lever-net` (bridge) para la comunicación `api → postgres:5432`.
- `postgres`:
  - imagen `postgres:19.0-alpine`;
  - sin sección `ports`;
  - volumen bind al EBS: `/mnt/levertools-data/postgres:/var/lib/postgresql`;
  - variables `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD` desde `postgres.env` (`chmod 600`);
  - `restart: unless-stopped`, `stop_grace_period: 30s`, `shm_size: 256mb`, healthcheck `pg_isready`;
  - logs rotados (`json-file`, `max-size: 10m`, `max-file: 3`).
- `api`:
  - `build` del repositorio `Backend/` o imagen `levertools-api:<version>` ya construida/cargada;
  - `ports: ["127.0.0.1:3000:3000"]` (nunca `0.0.0.0:3000`);
  - `env_file: /opt/levertools/backend.env` (`chmod 600`);
  - `depends_on: postgres: condition: service_healthy`;
  - `restart: unless-stopped`, `read_only: true`, `tmpfs: /tmp:size=64m,noexec,nosuid,nodev`, `cap_drop: ALL`, `security_opt: no-new-privileges:true`;
  - healthcheck contra `http://127.0.0.1:3000/api/health`;
  - logs rotados equivalentes.
- Sin servicio `caddy` en Docker.
- Sin servicio `dev` en producción.
- Sin Redis ni Postgres adicional; Redis sigue siendo opcional/futuro.
- `DATABASE_URL` del API apunta a `postgresql://lever:<password>@postgres:5432/lever`; no usar `host.docker.internal` en Linux/EC2.

### 5.1 Imágenes y contenedores esperados

En la EC2 de producción deben existir exactamente estas dos imágenes de aplicación:

```text
levertools-api:<version>
postgres:19.0-alpine
```

No se construye `lever-tools-backend:dev` ni la imagen del target `migrate`. Los builds de desarrollo no se copian a producción.

## 6. Variables de entorno y secretos

Archivos en la EC2 (no en Git):

- `/opt/levertools/backend.env` (`chmod 600`, propietario root o usuario de despliegue restringido).
- `/opt/levertools/postgres.env` (`chmod 600`).

### 6.1 `backend.env` mínimo

| Variable | Valor / regla |
| --- | --- |
| `NODE_ENV` | `production` |
| `PORT` | `3000` |
| `DB_DRIVER` | `postgres` |
| `DATABASE_URL` | `postgresql://lever:<password>@postgres:5432/lever` |
| `SESSION_SECRET` | Secreto aleatorio ≥ 32 bytes, único de producción |
| `CSRF_SECRET` | Secreto aleatorio ≥ 32 bytes, distinto de `SESSION_SECRET` |
| `ENCRYPTION_KEY_B64` | Clave base64 de 32 bytes; obligatoria en producción; conservar si hay credenciales cifradas |
| `PUBLIC_APP_URL` | `https://app.levertools.com` |
| `PUBLIC_API_URL` | `https://api.levertools.com` |
| `CORS_ORIGINS` | `https://app.levertools.com` |
| `TRUST_PROXY` | `1` (Caddy es el único salto de confianza; Caddy ya resuelve la IP real del cliente tras Cloudflare y reescribe `X-Forwarded-For`; es numérico en `src/config.ts`) |
| `MAIL_TRANSPORT` | `resend` |
| `RESEND_API_KEY` | API key de Resend (secreto) |
| `MAIL_FROM` | `no-reply@levertools.com` o remitente de dominio verificado |
| `MAIL_REPLY_TO` | Opcional |
| `PUBLISH_DRIVER` | `aws` |
| `AWS_REGION` | `us-east-2` |
| `S3_FUNNELS_BUCKET` | `levertools-prod-funnels-024902988681` |
| `S3_ASSETS_BUCKET` | `levertools-prod-assets-024902988681` |
| `CLOUDFRONT_MULTI_TENANT_DISTRIBUTION_ID` | Salida de Terraform |
| `CLOUDFRONT_CONNECTION_GROUP_ID` | Salida de Terraform |
| `CLOUDFRONT_ROUTING_ENDPOINT` | Salida de Terraform |
| `CLOUDFRONT_PLATFORM_DOMAIN` | `levertools-sand.website` |
| `AI_PROVIDER` | `deepseek` |
| `BUILDER_IA_DEEPSEEK` | API key (secreto) |
| `AI_MODEL` | `deepseek-flash` |
| `SEED_DEMO` | `false` |
| `LOG_LEVEL` | `info` |
| `DOMAIN_VERIFICATION_MODE` | `dns` |
| `INTEGRATION_MODE` | `mock` (Adcombo no depende de este flag) |

Reglas:

- No copiar `.env.docker` local tal cual: contiene `NODE_ENV=development`, `PUBLIC_API_URL=http://localhost:3000`, `TRUST_PROXY=0`, `DATABASE_URL` local y posiblemente claves AWS de desarrollo.
- No incluir `AWS_ACCESS_KEY_ID`/`AWS_SECRET_ACCESS_KEY`/`ACCES_KEY`/`KEY_SECRET` en la EC2; usar el instance profile.
- `src/config.ts` valida al arranque: en producción falla si no hay `postgres`, secretos, `PUBLISH_DRIVER=aws`, buckets/CloudFront o transporte de correo `resend` configurado.
- Rotación de secretos documentada; si se rota `ENCRYPTION_KEY_B64` hay que migrar/re-cifrar credenciales de integraciones.

## 7. Base de datos: migraciones y datos iniciales

### 7.1 Ciclo de migraciones

1. Antes de cada despliegue con cambios de esquema: backup `pg_dump -Fc`.
2. Ejecutar migraciones con la imagen `api` en contenedor efímero:
   ```bash
   docker compose run --rm api node dist/db/migrate-cli.js
   ```
3. Verificar `schema_migrations` y logs.
4. Solo entonces actualizar/levantar `api`.
5. Migraciones deben ser compatibles hacia atrás dentro de la ventana de despliegue; evitar cambios destructivos en el mismo release que el código que los usa.

`SEED_DEMO=false` en producción. No se crea el usuario demo si la base es nueva.

### 7.2 Migración de datos locales (opcional, si se conservan funnels/dominios/integraciones)

1. En local, backup:
   ```bash
   pg_dump -Fc -h localhost -p 5433 -U lever -d lever -f levertools-before-prod.dump
   ```
2. Transferir el dump por canal seguro (SCP/SSM/almacenamiento cifrado temporal) y restaurarlo en el PostgreSQL de la EC2 con `pg_restore`.
3. Ejecutar `node dist/db/migrate-cli.js` y `npm run db:sync-skills` (o el runner compilado equivalente) para sincronizar skills.
4. Verificar funnels, dominios, publicaciones e integraciones existentes.
5. La credencial de Adcombo está cifrada con la clave de desarrollo local; con la `ENCRYPTION_KEY_B64` nueva hay que **volver a guardar la API key de Adcombo** en `/integrations` o re-cifrar la credencial antes de usar pedidos.
6. Los recursos S3/CloudFront/ACM existentes no se recrean; el nuevo instance profile debe tener permisos para gestionarlos. Tras el despliegue, **republicar** los funnels existentes para que su HTML use `PUBLIC_API_URL=https://api.levertools.com`.

Si se elige base limpia, documentar que no se migran los funnels/dominios existentes.

## 8. Frontend (fuera de alcance: despliegue manual)

El frontend React/Vite **no forma parte de este despliegue ni del stack Docker/EC2**; se despliega manualmente por separado. Este documento no cubre su build, publicación ni dominio.

- El backend solo necesita conocer su origen para `CORS_ORIGINS`/`PUBLIC_APP_URL` (por defecto `https://app.levertools.com`) y su URL pública `PUBLIC_API_URL=https://api.levertools.com`.
- **Ningún secreto debe ir en el frontend**: todo lo que entra en el bundle es público. `RESEND_API_KEY`, `SESSION_SECRET`, `ENCRYPTION_KEY_B64`, `BUILDER_IA_DEEPSEEK`, etc. viven solo en la EC2 (`/opt/levertools/backend.env`).
- El frontend no se sirve desde Caddy/EC2; la EC2 solo expone la API (Caddy 80/443 → `127.0.0.1:3000`).

## 9. Seguridad y hardening

- IAM:
  - `levertools-backend-role` con permisos mínimos (S3 `sites/*`, CloudFront tenants/invalidaciones).
  - Sin `AdministratorAccess`, sin claves estáticas en la EC2.
  - `levertools-agent` solo con política acotada de despliegue; rotar claves de arranque cuando se migre a SSO/roles.
- Red:
  - SG solo 80/443 públicos y 22 restringido a IP de administrador (o SSM sin 22 público).
  - **Cloudflare delante del API (proxied)**: WAF/reglas gestionadas, rate limiting de edge, Bot Fight Mode y mitigación DDoS; oculta la IP del origen. SSL/TLS de Cloudflare en modo **Full (strict)** (Caddy tiene Let's Encrypt válido). Caddy solo confía en `CF-Connecting-IP` desde los rangos oficiales de Cloudflare (`trusted_proxies`); el resto de clientes usa su IP real de TCP.
  - **Endurecimiento pendiente (requiere aprobación)**: restringir el SG 80/443 a los rangos de Cloudflare y/o activar Authenticated Origin Pulls (mTLS) para que nadie pueda saltarse el proxy conectando directo a `3.136.206.242`.
  - PostgreSQL sin puerto público; API solo en `127.0.0.1:3000`.
  - Host firewall opcional (UFW/nftables) alineado con SG; no duplicar reglas contradictorias.
- Host:
  - Actualizaciones de seguridad automáticas del SO.
  - Docker Engine y Compose actualizados; unattended upgrades; hora sincronizada.
  - Usuario de despliegue no root; `docker` solo para grupo restringido.
  - SSH por clave, sin password; deshabilitar login root.
- Contenedores:
  - `api` non-root, read-only rootfs, cap_drop ALL, no-new-privileges, tmpfs `/tmp`.
  - `postgres` sin puertos publicados, volumen dedicado.
  - Imágenes con tag inmutable; no usar solo `latest`; limpiar imágenes viejas tras validar.
- Aplicación:
  - `TRUST_PROXY=1` detrás de Caddy (Caddy es el único salto de confianza; él resuelve la IP real tras Cloudflare y reescribe `X-Forwarded-For`). No subir a `TRUST_PROXY=2` ni confiar en `X-Forwarded-For` de internet directa.
  - La IP que se envía a Adcombo, el rate limiting, `ip_hash` y los logs usan `req.ip`; todos dependen de que `trusted_proxies`/`CF-Connecting-IP` estén bien configurados en Caddy. Verificar tras cambios de proxy con un pedido de prueba (Adcombo debe ver la IP del visitante, no la de Cloudflare/EE. UU.).
  - HTTPS obligatorio en producción; cookies `Secure`/`HttpOnly`/`SameSite`.
  - `CORS_ORIGINS` exacto al frontend; `/api/public/*` mantiene su política abierta sin credenciales.
  - Rate limiting: con una sola instancia el store en memoria funciona, pero se pierde al reiniciar; Redis sigue siendo opcional/futuro para límites distribuidos y multi-instancia.
- Secretos:
  - `backend.env`/`postgres.env` con `chmod 600`; nunca en Git, imagen, logs ni `docker inspect` compartido.
  - Rotar cualquier credencial que haya estado expuesta en el chat o en logs.
- Logs:
  - Pino JSON a stdout/stderr; Docker json-file con rotación; Caddy logs rotados.
  - Redacción de `authorization`, `cookie`, `set-cookie`, passwords, tokens, códigos OTP, API keys y prompts.
- SSH/SSM:
  - Preferir AWS Systems Manager Session Manager cuando se concedan permisos; si se usa SSH, restringir a IP pública actual y rotar/eliminar claves al terminar.

## 10. Ajuste pendiente del Dockerfile

El stage `migrate` actual ejecuta `npm run db:migrate` (`tsx`), pero el stage `build` hace `npm prune --omit=dev`, por lo que `tsx` no está en la imagen resultante. Antes de usar el target `migrate`:

- Opción A (recomendada): no usar ese target y ejecutar `node dist/db/migrate-cli.js` con la imagen runtime `api` (el archivo compilado existe).
- Opción B: corregir el `CMD` del stage `migrate` a `["node", "dist/db/migrate-cli.js"]` y verificar que `dist/db/migrate-cli.js` esté copiado; no crear una tercera imagen en producción si se usa Opción A.

## 11. Proceso de release, actualización y rollback

### 11.1 Release inicial

1. Backup local de PostgreSQL si se migran datos.
2. Aprobar/aplicar Terraform `ec2-backend` (EC2, EBS, EIP, SG, rol/instance profile).
3. Preparar `/opt/levertools`: compose, `backend.env`, `postgres.env`, directorios de datos y backups con permisos correctos.
4. Instalar Caddy en host y configurar `/etc/caddy/Caddyfile`.
5. Construir/transferir imagen `levertools-api:<version>`; no subir secretos en el build.
6. Levantar `postgres`, esperar healthy; restaurar dump si aplica; ejecutar migraciones y sync-skills.
7. Levantar `api`; verificar health/ready.
8. Crear el registro DNS `A api` proxied en Cloudflare → Elastic IP (manual), poner SSL/TLS en Full (strict) y verificar Caddy/TLS con `https://api.levertools.com`. Mientras no exista el DNS, validar en la instancia por `http://127.0.0.1:3000/api/health` y `/api/ready`. Verificar que el `client_ip` de los logs de Caddy sea la IP real del visitante (ver §15).
9. Republicar funnels existentes y validar flujo de lead/Adcombo/OTP.

El frontend no es un paso de este release: se despliega manualmente por separado.

### 11.2 Actualización normal

1. Backup `pg_dump` antes de migraciones.
2. Construir imagen nueva con tag inmutable (por ejemplo fecha/commit) y transferirla.
3. Si hay migraciones: `docker compose run --rm api node dist/db/migrate-cli.js`.
4. `docker compose up -d api` (y `postgres` solo si cambia configuración/imagen).
5. Verificar `/api/health`, `/api/ready`, TLS y logs.
6. El frontend (fuera de alcance) se actualiza por separado y de forma manual.

### 11.3 Rollback

- Backend: cambiar tag anterior en compose (`levertools-api:<version-anterior>`) y `docker compose up -d api`; conservar la imagen anterior al menos hasta validar.
- Base de datos: migraciones deben ser compatibles hacia atrás; si hay cambio destructivo, restaurar dump previo verificado.
- Frontend: fuera de alcance de este runbook (rollback manual por el propietario).
- Caddy/DNS no suelen cambiar entre releases.

## 12. Backups, restauración y continuidad

- **EBS**: snapshots automáticos diarios del volumen de datos/raíz con retención definida (por ejemplo 7 diarios + 4 semanales); cifrado; etiquetado.
- **Lógico**: `pg_dump -Fc` diario programado (cron/systemd timer) a `/mnt/levertools-data/backups/` y copia opcional cifrada a S3/almacenamiento externo con lifecycle.
- **Configuración**: backup cifrado de `backend.env`, `postgres.env`, `docker-compose.yml`, `/etc/caddy/Caddyfile` en gestor de secretos/almacenamiento seguro; nunca en Git.
- **Restauración**: probar al menos una vez antes de considerar producción: restaurar dump en una base temporal/entorno de prueba y verificar login/dashboard/funnels.
- **RPO/RTO inicial**: definir con producto; objetivo orientativo MVP RPO ≤ 24 h con dump diario + snapshot, RTO ≤ 4 h; mejorar si el negocio lo exige.
- **Monitoreo de disco**: alertar > 70–80 % de uso en `/mnt/levertools-data` y raíz; limpiar imágenes viejas y retención de backups.

## 13. Observabilidad y operación

- Healthchecks de Docker (`api` `/api/health`; `postgres` `pg_isready`) y reintentos con `restart: unless-stopped`.
- Logs JSON de Pino recolectados por Docker; rotación configurada; no escribir archivos de log dentro del contenedor.
- Caddy logs de acceso/error a journald/archivo rotado.
- Alertas mínimas recomendadas:
  - instancia/API caída (`/api/health` externo desde uptime monitor);
  - disco > 80 %;
  - memoria/CPU sostenida;
  - fallos de backup;
  - errores 5xx o tasa de 429 anómala (opcional CloudWatch Agent);
  - certificado TLS próximo a expirar (Caddy renueva; comprobar métricas/logs).
- Runbook de incidentes: reiniciar contenedor, revisar logs, verificar disco, restaurar backup, revisar estado de CloudFront/tenants. Ver `docs/infrastructure/12-validation-and-runbooks.md`.
- Reboot de la instancia debe levantar Docker, `api`, `postgres` y Caddy automáticamente (`restart: unless-stopped` + `systemctl enable docker caddy`).

## 14. Capacidad y costes

- `t3.medium` (2 vCPU, 4 GB) recomendado para compilar imágenes, ejecutar API + PostgreSQL + Caddy y tener margen de memoria.
- `t3.small` (2 GB) solo como opción de coste si se compila fuera y se monitoriza memoria/swap; PostgreSQL y Node pueden competir por memoria.
- EBS gp3 30–40 GB; Elastic IP sin coste mientras esté asociada; tráfico de salida y backups según uso.
- El frontend (fuera de alcance, manual) no requiere instancia adicional aunque use Cloudflare.
- Disparadores para evolucionar: alta disponibilidad, multi-instancia, crecimiento de tráfico o backups con RPO menor → ECS Fargate/RDS Multi-AZ/ALB o servicio gestionado equivalente (ADR 0007).

## 15. Entregables de implementación

- [x] `Backend/infrastructure/terraform/modules/ec2-backend/` (EC2, EBS, EIP, SG, IAM role/instance profile, user_data, outputs).
- [x] Integración del módulo en `environments/production` y `terraform apply` ejecutado el 2026-12-27 (9 recursos creados; ver estado verificado).
- [x] `Backend/deploy/docker-compose.prod.yml` con `api` + `postgres` y red interna `lever-net`.
- [x] `Backend/deploy/Caddyfile` y `Backend/deploy/README.md` con instrucciones de Caddy en host y layout en `/opt/levertools`.
- [x] `Backend/deploy/backend.env.example` y `postgres.env.example` con placeholders.
- [x] Bootstrap base en `modules/ec2-backend/user_data.sh` (Docker, Compose plugin, Caddy binario + systemd, montaje de volumen EBS). Corregido el 2026-12-27: se quitó `curl` de `dnf install` porque `curl-minimal` de AL2023 ya lo provee y entraba en conflicto.
- [x] Dockerfile/stage `migrate` corregido a `node dist/db/migrate-cli.js`.
- [ ] Frontend: **fuera de alcance**, despliegue manual y separado (no se incluye en este stack).
- [x] Aplicar Terraform y desplegar EC2/API/PostgreSQL/Caddy (apply 2026-12-27: 9 recursos creados; `api` + `postgres` healthy; Caddy activo).
- [x] Registro DNS `A api.levertools.com` → `3.136.206.242` proxied en Cloudflare (manual) y TLS de Caddy (Let's Encrypt emitido el 2026-12-27; `https://api.levertools.com/api/health` responde 200 a través del proxy).
- [x] Opción 2 de IP real: `Caddyfile` con `trusted_proxies` (rangos oficiales de Cloudflare) + `client_ip_headers CF-Connecting-IP` + acceso `log`; validado en la EC2 (ver estado verificado).
- [ ] Endurecimiento de origen (requiere aprobación): SG 80/443 solo rangos de Cloudflare y/o Authenticated Origin Pulls; activar WAF/reglas gestionadas, rate limiting y Bot Fight Mode en Cloudflare; confirmar SSL/TLS Full (strict) en el dashboard.
- [ ] Backups automáticos (`pg_dump` + snapshots EBS) y prueba de restauración.
- [x] Documentación de variables/secretos y actualización de `docs/infrastructure/02-architecture.md`, `06-domains-ssl.md`, `09-iam-and-credentials.md`, ADR 0007 y `requirements/10-docker-runtime.md`.
- [ ] Validación end-to-end con TLS/DNS y flujos de negocio (ver §16).

### Estado verificado de la implementación (2026-12-27)

- **Permisos**: `levertools-agent` tiene adjunta `IAMFullAccess` (además de las 5 políticas previas); simulación IAM `allowed` para todo el bloque de rol/instance profile/`PassRole`. `ssm:StartSession`/`SendCommand` siguen denegados (no se usan: acceso por SSH).
- **Terraform apply**: `Apply complete! Resources: 9 added, 0 changed, 0 destroyed.` Recursos: `i-081c6c9bb1271be78` (`lt-prod-backend`, `t3.medium`), EIP `3.136.206.242`, SG `sg-01f1f82690fd839a9` (80/443 público, 22 desde `admin_cidr`), volumen EBS de datos `vol-0703fa0949cbc0744` (40 GB gp3 cifrado, montado en `/mnt/levertools-data` con xfs vía `/etc/fstab`), key pair `levertools-prod-backend`, rol e instance profile `levertools-backend-role`.
- **`terraform.tfvars`**: `admin_cidr` actualizado a la IP pública del operador (`179.6.35.155/32`). Si cambia la IP, actualizar antes de aplicar.
- **Acceso**: `ssh -i ~/.ssh/levertools-prod ec2-user@3.136.206.242`; `ec2-user` añadido al grupo `docker`.
- **Bootstrap**: el `user_data` falló en el primer arranque por el conflicto `curl`/`curl-minimal`; se corrigió el script y se ejecutó el resto en la instancia. Docker 25.0.14, Compose v5.8.1, Caddy v2.11.9 y volumen montado.
- **Imagen**: `docker compose build api` exige buildx ≥ 0.17.0 y AL2023 trae 0.12.2; se construyó con `sudo docker build -t levertools-api:prod /opt/levertools/backend` (BuildKit). Imagen `levertools-api:prod` (337 MB).
- **Base de datos**: `postgres:19.0-alpine` healthy, sin puertos publicados, datos en `/mnt/levertools-data/postgres`. Migraciones `001_schema` … `016_brand_levertools` aplicadas y `Skills synchronized: 10 skills, 10 new versions, 4 bundles`.
- **API**: `levertools-api:prod` healthy, publicada solo en `127.0.0.1:3000`; `GET /api/health` → `{"status":"ok"}` y `GET /api/ready` → `{"status":"ready","database":"ok","redis":"not_configured"}`. Aviso esperado en logs: `Redis missing for rate limiting` (store en memoria; Redis es opcional).
- **Rol de instancia**: `aws sts get-caller-identity` en la EC2 devuelve `assumed-role/levertools-backend-role/i-081c6c9bb1271be78`; lectura S3 `sites/*` verificada.
- **Secretos**: `/opt/levertools/backend.env` y `/opt/levertools/postgres.env` creados en la EC2 con `chmod 600` y secretos nuevos (`SESSION_SECRET`, `CSRF_SECRET`, `ENCRYPTION_KEY_B64`, password de PostgreSQL); `RESEND_API_KEY` y `BUILDER_IA_DEEPSEEK` tomados del `.env` local. No están en Git.
- **Caddy + Cloudflare (2026-12-27)**: `api.levertools.com` resuelve a IPs de Cloudflare (proxied). Caddy v2.11.9 activo con `/etc/caddy/Caddyfile` actualizado: bloque global `servers { trusted_proxies static <15 rangos IPv4 + 7 IPv6 de Cloudflare>; client_ip_headers CF-Connecting-IP }`, `reverse_proxy 127.0.0.1:3000 { header_up X-Forwarded-For {client_ip} }` y `log` (access log JSON en journald). Certificado Let's Encrypt del origen emitido (`certificate obtained successfully`).
- **Verificación de IP real (Opción 2)**: con `TRUST_PROXY=1` y la config anterior:
  - Primera iteración (sin `header_up`): los logs de la API mostraron `x-forwarded-for = 179.6.35.155, 104.22.86.181` (visitante + edge de Cloudflare); Express tomaba la IP del edge (EE. UU.) → el bug persistía. Se añadió `header_up X-Forwarded-For {client_ip}`.
  - Petición vía Cloudflare (`/api/health?via=fix1`, IP del operador `179.6.35.155`): logs de la API → `x-forwarded-for = 179.6.35.155` (un único valor) → `req.ip` = IP real del visitante. Logs de Caddy: `remote_ip=172.68.12.233` (edge), `client_ip=179.6.35.155`.
  - Petición directa al origen (`--resolve api.levertools.com:443:3.136.206.242`) con `CF-Connecting-IP: 1.2.3.4` y `X-Forwarded-For: 1.2.3.4` falseados (`/api/health?via=fix2`): logs de la API → `x-forwarded-for = 179.6.35.155` (IP TCP real del peer); cabeceras falseadas ignoradas porque el peer no está en `trusted_proxies`.
  - Causa raíz del bug de Adcombo: con Cloudflare proxied y `TRUST_PROXY=1`, `req.ip` era la IP del edge de Cloudflare (EE. UU., p. ej. `…-MIA`); Adcombo recibía esa IP en el campo `ip`. Corregido sin cambios de código del backend. Los pedidos ya creados conservan la IP anterior; los nuevos usan la IP real.
- **Cloudflare (manual en dashboard)**: confirmar SSL/TLS **Full (strict)**, activar WAF/reglas gestionadas, rate limiting y Bot Fight Mode. No hay token Cloudflare en el entorno.
- **Pendiente**: endurecer origen (SG a rangos Cloudflare / Authenticated Origin Pulls), backups automáticos + prueba de restauración, rollback y validación end-to-end con un pedido de prueba.
- **`user_data` corregido**: el script corregido se aplicó también en Terraform (update in-place de `aws_instance` con stop/start, 45 s). Segundo `terraform plan` tras el cambio: **`No changes. Your infrastructure matches the configuration.`**
- **Reinicio validado**: tras el stop/start de la instancia, Docker, Caddy, la EIP (`3.136.206.242`), el montaje de `/mnt/levertools-data` y ambos contenedores (`api` y `postgres` healthy) volvieron automáticamente; `schema_migrations` conserva las 16 migraciones.
- **Pendiente**: registro DNS + TLS, backups automáticos + prueba de restauración, rollback y validación end-to-end.

## 16. Validación y criterios de aceptación

- [x] `terraform apply` crea una sola EC2 `us-east-2`, EIP, EBS cifrado, SG e instance profile (9 recursos). Segundo `terraform plan` sin drift: `No changes.`
- [x] Solo hay 2 imágenes/contenedores de aplicación en la EC2: `levertools-api:prod` y `postgres:19.0-alpine`; Caddy corre como servicio del host.
- [x] `docker compose ps` muestra `api` y `postgres` healthy; API solo en `127.0.0.1:3000` y PostgreSQL sin puertos publicados.
- [x] `https://api.levertools.com/api/health` y `/api/ready` responden 200 (vía Cloudflare proxied; Caddy con certificado Let's Encrypt en el origen).
- [x] El backend ve la IP real del cliente con Cloudflare proxied: Caddy `trusted_proxies` + `CF-Connecting-IP` resuelven `client_ip=179.6.35.155` en peticiones proxied y descartan cabeceras falseadas en conexiones directas al origen; `TRUST_PROXY=1` sigue siendo un solo salto (Caddy).
- [ ] Endurecimiento de origen: SG 80/443 restringido a rangos de Cloudflare / Authenticated Origin Pulls, y reglas WAF/rate limiting/Bot Fight Mode activas en Cloudflare.
- [ ] Pedido de prueba real en Adcombo registra la IP del visitante (no una IP de EE. UU. de Cloudflare).
- [ ] Frontend `app.levertools.com` sirve la SPA y llama a `https://api.levertools.com` (**fuera de alcance: despliegue manual**).
- [ ] Registro con OTP real por Resend, verificación y reset con código funcionan (el usuario demo no se siembra: `SEED_DEMO=false`).
- [ ] Un funnel publicado actualizado usa `https://api.levertools.com` y un pedido de prueba/lead funciona desde el dominio publicado.
- [x] La base de datos sobrevive a reinicio de instancia (`api` y `postgres` volvieron healthy solos; `schema_migrations` = 16). Reinicio de contenedor individual pendiente de la prueba de rollback/backup.
- [ ] Backup `pg_dump` y snapshot EBS ejecutados; restauración probada al menos una vez.
- [ ] Rollback de `api` a la imagen anterior probado sin perder datos.
- [ ] Logs sin secretos, códigos OTP, cookies ni contraseñas.
- [ ] Documentación y changelog actualizados; `npm run typecheck`, `npm run lint`, `npm test` en verde antes de desplegar.
