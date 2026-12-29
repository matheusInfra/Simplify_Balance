# Guia de Deploy em VPS — Simplify Balance (Docker + PostgreSQL)

Este guia descreve o deploy completo em produção usando **Docker Compose**, **PostgreSQL 16**, **autenticação via `.env`** e **proxy reverso externo** (Nginx, Traefik, Coolify ou EasyPanel).

---

## 1. Requisitos da VPS

- **SO:** Ubuntu 22.04 / 24.04 LTS ou Debian 12
- **Recursos mínimos:** 2 vCPUs, 2 GB RAM, 20 GB SSD
- **Softwares:** Docker Engine + Docker Compose v2 (`docker compose version`)
- **Firewall (UFW):** Somente portas `22`, `80` e `443` abertas. A porta `5432` do PostgreSQL fica isolada na rede interna Docker e **nunca** é exposta à internet.

---

## 2. Preparação na VPS

```bash
git clone https://github.com/matheusInfra/Simplify_Balance.git /opt/simplify-balance
cd /opt/simplify-balance
cp .env.example .env
```

Edite o `.env` com credenciais fortes (gere o segredo da sessão com `openssl rand -hex 32`):

```bash
openssl rand -hex 32
nano .env
```

Preencha obrigatoriamente:
- `POSTGRES_PASSWORD` — senha forte do banco (evite caracteres `@`, `/`, `?`, `#`, `%` que exigem URL-encoding na `DATABASE_URL`)
- `AUTH_USERNAME` e `AUTH_PASSWORD` — credenciais da tela `/login`
- `AUTH_SECRET` — saída de `openssl rand -hex 32`
- `COOKIE_SECURE=true` (mude para `false` apenas se testar temporariamente via HTTP sem SSL)

---

## 3. Primeiro Deploy

```bash
docker compose up -d --build
```

O Compose executará automaticamente na ordem:
1. Sobe o `db` (PostgreSQL 16) e aguarda o healthcheck (`pg_isready`).
2. Executa o serviço `migrate` (`npx prisma migrate deploy`) aplicando a migration baseline no PostgreSQL.
3. Sobe o `app` (Next.js standalone) escutando em `127.0.0.1:3000`.

Verifique a saúde da aplicação e do banco:

```bash
docker compose ps
curl -s http://127.0.0.1:3000/api/health
```

Resposta esperada (`200 OK`):
```json
{"status":"ok","database":"connected","dbLatencyMs":2,"uptimeSeconds":15,"timestamp":"..."}
```

---

## 4. Migração de Dados do SQLite Local (Opcional)

### Opção A — Migrar seus dados atuais do `prisma/dev.db`
1. Na sua máquina local (onde está o `prisma/dev.db`), gere o JSON:
   ```bash
   npm run db:export:sqlite
   ```
   Isso cria `backups/sqlite-export.json` sem alterar o `dev.db`.
2. Envie o arquivo para a VPS:
   ```bash
   mkdir -p /opt/simplify-balance/backups
   scp backups/sqlite-export.json usuario@IP_DA_VPS:/opt/simplify-balance/backups/
   ```
3. Importe para o PostgreSQL dentro do container `migrate`:
   ```bash
   cd /opt/simplify-balance
   docker compose run --rm migrate npx tsx scripts/import-postgres.ts /app/backups/sqlite-export.json
   ```

### Opção B — Começar banco limpo com categorias iniciais
```bash
docker compose run --rm migrate npx tsx prisma/seed.ts
```

---

## 5. Integração com seu Proxy Reverso Externo

O container `app` escuta em `http://127.0.0.1:3000`.

### Exemplo Nginx (com Certbot/SSL)

```nginx
server {
    listen 443 ssl http2;
    server_name inventario.seudominio.com.br;

    # Certificados gerenciados pelo Certbot / seu painel
    ssl_certificate     /etc/letsencrypt/live/inventario.seudominio.com.br/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/inventario.seudominio.com.br/privkey.pem;

    client_max_body_size 15M;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 60s;
    }
}
```

### Traefik / Coolify / EasyPanel
- **Porta interna do container:** `3000`
- **Healthcheck path:** `/api/health`
- Se o Coolify/EasyPanel gerenciar o build diretamente pelo `Dockerfile`, defina o target como `runner` e configure um comando pré-deploy (ou serviço `migrate`) rodando `npx prisma migrate deploy`.

---

## 6. Backup Diário Automático e Restauração

Dê permissão de execução ao script de backup:

```bash
chmod +x /opt/simplify-balance/scripts/backup-postgres.sh
/opt/simplify-balance/scripts/backup-postgres.sh
```

Agende no `crontab -e` para rodar diariamente às 03:00 (com retenção automática de 14 dias):

```cron
0 3 * * * cd /opt/simplify-balance && ./scripts/backup-postgres.sh >> /var/log/simplify-backup.log 2>&1
```

### Restaurar um backup

```bash
gunzip -c backups/postgres/simplify_balance_YYYYMMDD_HHMMSS.sql.gz \
  | docker compose exec -T db psql -U simplify -d simplify_balance
```

---

## 7. Atualização em Produção

```bash
cd /opt/simplify-balance
git pull origin main
docker compose up -d --build
```

O Compose recria a imagem, aplica novas migrations automaticamente via `migrate` e reinicia o `app` preservando o volume `pg_data`.
