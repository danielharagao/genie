#!/usr/bin/env bash
# stop.sh — Shut down the full WhatsApp-Genie stack
#
# What this does:
#   1. Stops the genie "main" agent
#   2. Stops omni (all PM2 processes)

set -euo pipefail

OMNI_DIR="$HOME/omni"

# ---------------------------------------------------------------------------
# Step 1: Stop genie main agent
# ---------------------------------------------------------------------------
echo "==> Stopping genie main agent..."
genie stop main 2>/dev/null && echo "    Stopped" || echo "    Not running (or already stopped)"

# ---------------------------------------------------------------------------
# Step 2: Stop omni
# ---------------------------------------------------------------------------
echo ""
echo "==> Stopping omni services..."
cd "$OMNI_DIR"
make stop
echo "    Done"

echo ""
echo "================================================================"
echo " Stack stopped"
echo "================================================================"
