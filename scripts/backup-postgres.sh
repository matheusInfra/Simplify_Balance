#!/usr/bin/env bash
# Backup diário comprimido do PostgreSQL rodando via Docker Compose
# Uso manual: ./scripts/backup-postgres.sh
# Cron (todo dia às 03:00):
#   0 3 * * * cd /opt/simplify-balance && ./scripts/backup-postgres.sh >> /var/log/simplify-backup.log 2>&1

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
cd "${PROJECT_DIR}"

if [ -f ".env" ]; then
  set -a
  # shellcheck disable=SC1091
  source ".env"
  set +a
fi

POSTGRES_USER="${POSTGRES_USER:-simplify}"
POSTGRES_DB="${POSTGRES_DB:-simplify_balance}"
BACKUP_DIR="${BACKUP_DIR:-${PROJECT_DIR}/backups/postgres}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"

mkdir -p "${BACKUP_DIR}"
TIMESTAMP="$(date +%Y%m%d_%H%M%S)"
TARGET_FILE="${BACKUP_DIR}/${POSTGRES_DB}_${TIMESTAMP}.sql.gz"

echo "[$(date -Iseconds)] Iniciando backup de ${POSTGRES_DB}..."

docker compose exec -T db pg_dump \
  -U "${POSTGRES_USER}" \
  -d "${POSTGRES_DB}" \
  --clean \
  --if-exists \
  --no-owner \
  --no-privileges \
  | gzip -9 > "${TARGET_FILE}"

if [ ! -s "${TARGET_FILE}" ]; then
  echo "[$(date -Iseconds)] ERRO: arquivo de backup vazio (${TARGET_FILE})" >&2
  rm -f "${TARGET_FILE}"
  exit 1
fi

SIZE="$(du -h "${TARGET_FILE}" | cut -f1)"
echo "[$(date -Iseconds)] Backup concluído: ${TARGET_FILE} (${SIZE})"

find "${BACKUP_DIR}" -type f -name "*.sql.gz" -mtime "+${RETENTION_DAYS}" -delete
echo "[$(date -Iseconds)] Retenção aplicada (>${RETENTION_DAYS} dias removidos)."
