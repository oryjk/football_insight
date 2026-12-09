#!/usr/bin/env bash

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
BACKEND_ENV_FILE="${ROOT_DIR}/football_insight_service_backend_rs/.env"
LOCAL_ENV_FILE="${SCRIPT_DIR}/.env.sync"

if [[ "${1:-}" == "--no-lock" ]]; then
  shift
elif [[ "${FI_TM_SYNC_USE_FLOCK:-1}" != "0" ]] && command -v flock >/dev/null 2>&1; then
  LOCK_FILE="${FI_TM_SYNC_LOCK_FILE:-${SCRIPT_DIR}/.transfermarkt_sync.lock}"
  exec flock -n -E 0 "${LOCK_FILE}" "$0" --no-lock "$@"
fi

if [[ -f "${BACKEND_ENV_FILE}" ]]; then
  set -a
  # shellcheck disable=SC1090
  source "${BACKEND_ENV_FILE}"
  set +a
fi

if [[ -f "${LOCAL_ENV_FILE}" ]]; then
  set -a
  # shellcheck disable=SC1090
  source "${LOCAL_ENV_FILE}"
  set +a
fi

export FI_DATABASE_URL="${FI_DATABASE_URL:-${DATABASE_URL:-}}"
export UV_DEFAULT_INDEX="${UV_DEFAULT_INDEX:-https://mirrors.ustc.edu.cn/pypi/web/simple}"

if [[ -z "${FI_DATABASE_URL}" ]]; then
  echo "FI_DATABASE_URL or DATABASE_URL is required." >&2
  exit 1
fi

LEAGUES="${FI_TM_SYNC_LEAGUES:-csl}"

cd "${SCRIPT_DIR}"

echo "[$(date '+%Y-%m-%d %H:%M:%S %Z')] starting Transfermarkt sync (leagues=${LEAGUES})"
exec uv run sina-csl-scraper sync-director-transfermarkt \
  --live \
  --leagues "${LEAGUES}" \
  --write-db \
  "$@"
