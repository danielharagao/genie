#!/usr/bin/env bash
# start.sh — Boot the full WhatsApp-Genie stack (idempotent)
#
# What this does:
#   1. Starts omni (pgserve + NATS + API) via PM2, if not already running
#   2. Waits for omni API to be healthy
#   3. Spawns the genie "main" agent, if not already running
#   4. Prints a status summary

set -euo pipefail

API="http://localhost:8882/api/v2"
OMNI_DIR="$HOME/omni"
GENIE_DIR="$HOME/genie"

# ---------------------------------------------------------------------------
# Step 1: Start omni if not already running
# ---------------------------------------------------------------------------
echo "==> Checking omni (port 8882)..."

if lsof -i :8882 -sTCP:LISTEN -t > /dev/null 2>&1; then
  echo "    Already running — skipping start"
else
  echo "    Not running — starting via PM2..."
  cd "$OMNI_DIR"
  make start
  cd "$GENIE_DIR"
fi

# ---------------------------------------------------------------------------
# Step 2: Wait for omni API to be healthy
# ---------------------------------------------------------------------------
echo ""
echo "==> Waiting for omni API to be healthy (max 30s)..."

HEALTHY=0
for i in $(seq 1 30); do
  if curl -sf "${API}/health" > /dev/null 2>&1; then
    HEALTHY=1
    echo "    Healthy after ${i}s"
    break
  fi
  sleep 1
done

if [ "$HEALTHY" -eq 0 ]; then
  echo "ERROR: omni API did not become healthy within 30s"
  echo "Check logs: cd ~/omni && make logs"
  exit 1
fi

# ---------------------------------------------------------------------------
# Step 3: Spawn genie "main" agent if not already running
# ---------------------------------------------------------------------------
echo ""
echo "==> Spawning genie main agent..."

# genie spawn is idempotent — if the agent is already running it will
# attach or notify rather than creating a duplicate session
genie spawn main --team genie || true

# ---------------------------------------------------------------------------
# Step 4: Status summary
# ---------------------------------------------------------------------------
echo ""
echo "================================================================"
echo " Stack is up"
echo "================================================================"
echo ""
echo " omni API  : ${API}/health"
echo " PM2 status: cd ~/omni && make status"
echo " omni logs : cd ~/omni && make logs"
echo ""
echo " Genie team : genie team list genie"
echo " Inbox      : genie inbox main"
echo ""
echo " Next steps (first run only):"
echo "   1. Run ~/genie/setup-omni.sh to create provider + WhatsApp instance"
echo "   2. Scan the QR code with WhatsApp (Settings → Linked Devices)"
echo "   3. Fill in OMNI_API_KEY in ~/genie/.env"
echo ""
