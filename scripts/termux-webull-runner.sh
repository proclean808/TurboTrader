#!/usr/bin/env bash
# TurboTrader — Webull OpenAPI / MCP runner for Termux
#
# Provisions Webull OpenAPI prerequisites, drives the auth handshake
# (`uvx webull-openapi-mcp auth`), starts the MCP server, and runs the
# read-only ledger sync (`scripts/webull_engine.py`).
#
# Safety: this script NEVER places, modifies, or cancels live orders.
# Broker mutation tools remain denied via TurboTrader's MCP policy.

set -euo pipefail

REPO_ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$REPO_ROOT"

ENV_FILE="${WEBULL_ENV_FILE:-$REPO_ROOT/.env}"
PY_BIN="${PYTHON_BIN:-python3}"
WEBULL_PKG="${WEBULL_MCP_PACKAGE:-webull-openapi-mcp}"
WEBULL_REGION="${WEBULL_REGION:-us}"
LEDGER_SCRIPT="$REPO_ROOT/scripts/webull_engine.py"

log() { printf '\033[1;36m[webull-runner]\033[0m %s\n' "$*"; }
warn() { printf '\033[1;33m[webull-runner]\033[0m %s\n' "$*" >&2; }
die() { printf '\033[1;31m[webull-runner]\033[0m %s\n' "$*" >&2; exit 1; }

is_termux() {
  [[ -n "${PREFIX:-}" && "${PREFIX:-}" == *"com.termux"* ]] || command -v termux-info >/dev/null 2>&1
}

ensure_termux_packages() {
  if ! is_termux; then
    return 0
  fi

  if ! command -v pkg >/dev/null 2>&1; then
    warn "Termux 'pkg' not found; skipping package provisioning."
    return 0
  fi

  log "Termux detected — ensuring base packages (python, git, curl, openssh)."
  pkg update -y >/dev/null 2>&1 || warn "pkg update returned non-zero; continuing."
  pkg install -y python git curl openssh >/dev/null 2>&1 || warn "pkg install returned non-zero; continuing."
}

ensure_uv() {
  if command -v uvx >/dev/null 2>&1; then
    return 0
  fi
  log "uvx not found — installing the astral uv toolchain."
  if command -v pip >/dev/null 2>&1; then
    pip install --user --upgrade uv
  elif command -v "$PY_BIN" >/dev/null 2>&1; then
    "$PY_BIN" -m pip install --user --upgrade uv
  else
    die "Cannot install uv: neither pip nor $PY_BIN is available."
  fi

  local user_bin
  user_bin="$("$PY_BIN" -c 'import site,sys; print(site.getusersitepackages().replace("site-packages","bin"))' 2>/dev/null || true)"
  if [[ -n "$user_bin" && -d "$user_bin" ]]; then
    export PATH="$user_bin:$PATH"
  fi

  command -v uvx >/dev/null 2>&1 || die "uvx still not on PATH after install. Add ~/.local/bin to PATH and retry."
}

require_env_var() {
  local name="$1"
  if [[ -z "${!name:-}" ]]; then
    die "Missing required env var: $name. Set it in $ENV_FILE."
  fi
}

load_env_file() {
  if [[ -f "$ENV_FILE" ]]; then
    log "Loading env from $ENV_FILE"
    set -a
    # shellcheck disable=SC1090
    source "$ENV_FILE"
    set +a
  else
    warn "No env file at $ENV_FILE. Required vars must be exported in the shell."
  fi
}

check_required_env() {
  require_env_var WEBULL_APP_KEY
  require_env_var WEBULL_APP_SECRET
  require_env_var WEBULL_ACCOUNT_ID
}

cmd_auth() {
  log "Starting Webull OpenAPI auth handshake."
  cat <<'EOF'
A device-approval / phone-approval prompt is expected.
Open the Webull mobile app and approve the pending login request
when it appears. The auth tool will print the pending state until
the request is approved on-device, or until it times out.
EOF
  uvx "$WEBULL_PKG" auth --region "$WEBULL_REGION" --env-file "$ENV_FILE"
}

cmd_serve() {
  log "Starting Webull OpenAPI MCP server (read-only by TurboTrader policy)."
  warn "Broker mutation tools are denied by TurboTrader's MCP policy."
  exec uvx "$WEBULL_PKG" serve --env-file "$ENV_FILE"
}

cmd_sync() {
  log "Running read-only ledger sync via $LEDGER_SCRIPT"
  [[ -f "$LEDGER_SCRIPT" ]] || die "Ledger script not found: $LEDGER_SCRIPT"
  "$PY_BIN" "$LEDGER_SCRIPT"
}

cmd_all() {
  load_env_file
  ensure_termux_packages
  ensure_uv
  check_required_env
  cmd_auth
  cmd_sync
}

usage() {
  cat <<EOF
Usage: $0 <command>

Commands:
  provision   Install Termux prerequisites and uv/uvx.
  auth        Run \`uvx $WEBULL_PKG auth\` (expect a phone-approval prompt).
  serve       Run \`uvx $WEBULL_PKG serve --env-file $ENV_FILE\`.
  sync        Run the read-only Python ledger (scripts/webull_engine.py).
  all         provision → auth → sync (does NOT start the MCP server).
  help        Show this message.

Env vars (read from $ENV_FILE or shell):
  WEBULL_APP_KEY, WEBULL_APP_SECRET, WEBULL_ACCOUNT_ID (required)
  WEBULL_REGION (default: us)
  WEBULL_MCP_PACKAGE (default: webull-openapi-mcp)
  WEBULL_ENV_FILE (default: ./.env)

Safety:
  This runner never places, modifies, or cancels live orders.
  Broker mutations are denied via TurboTrader's MCP policy.
EOF
}

main() {
  local cmd="${1:-help}"
  shift || true
  case "$cmd" in
    provision)
      ensure_termux_packages
      ensure_uv
      log "Provisioning complete."
      ;;
    auth)
      load_env_file
      check_required_env
      ensure_uv
      cmd_auth
      ;;
    serve)
      load_env_file
      check_required_env
      ensure_uv
      cmd_serve
      ;;
    sync)
      load_env_file
      check_required_env
      cmd_sync
      ;;
    all)
      cmd_all
      ;;
    help|-h|--help)
      usage
      ;;
    *)
      warn "Unknown command: $cmd"
      usage
      exit 2
      ;;
  esac
}

main "$@"
