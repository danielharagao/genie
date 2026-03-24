#!/usr/bin/env bash
# setup-omni.sh — Configure omni with a Genie provider and WhatsApp instance
#
# Prerequisites:
#   - omni is running at http://localhost:8882 (run `make dev` in ~/omni first)
#
# Usage:
#   bash ~/genie/setup-omni.sh
#
# What this does:
#   1. Creates a Genie agent provider (writes messages to Claude Code team inbox)
#   2. Creates an agent entity linked to that provider
#   3. Creates a WhatsApp (Baileys) instance linked to that agent
#   4. Polls for the QR code and prints it so you can scan with your phone

set -euo pipefail

API="http://localhost:8882/api/v2"

echo "==> Checking omni is reachable..."
if ! curl -sf "${API}/health" > /dev/null 2>&1; then
  echo "ERROR: omni is not running at ${API}"
  echo "Start it with: cd ~/omni && make dev"
  exit 1
fi
echo "    OK"

# ---------------------------------------------------------------------------
# Step 1: Create the Genie provider
# ---------------------------------------------------------------------------
echo ""
echo "==> Creating Genie provider..."

PROVIDER_RESPONSE=$(curl -sf -X POST "${API}/providers" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "genie",
    "schema": "genie",
    "baseUrl": "http://localhost:8882",
    "schemaConfig": {
      "teamName": "genie",
      "agentName": "main",
      "targetAgent": "main",
      "agentRole": "main"
    },
    "defaultStream": false,
    "supportsStreaming": false,
    "description": "Genie Claude Code team provider — delivers messages to the team inbox"
  }')

PROVIDER_ID=$(echo "$PROVIDER_RESPONSE" | grep -o '"id":"[^"]*"' | head -1 | cut -d'"' -f4)

if [ -z "$PROVIDER_ID" ]; then
  echo "ERROR: Failed to create provider. Response:"
  echo "$PROVIDER_RESPONSE"
  exit 1
fi

echo "    Provider created: ${PROVIDER_ID}"

# ---------------------------------------------------------------------------
# Step 2: Create the agent entity linked to that provider
# ---------------------------------------------------------------------------
echo ""
echo "==> Creating agent (linked to Genie provider)..."

AGENT_RESPONSE=$(curl -sf -X POST "${API}/agents" \
  -H "Content-Type: application/json" \
  -d "{
    \"name\": \"genie-main\",
    \"provider\": \"custom\",
    \"agentType\": \"team\",
    \"agentProviderId\": \"${PROVIDER_ID}\",
    \"capabilities\": [\"text\"],
    \"isActive\": true
  }")

AGENT_ID=$(echo "$AGENT_RESPONSE" | grep -o '"id":"[^"]*"' | head -1 | cut -d'"' -f4)

if [ -z "$AGENT_ID" ]; then
  echo "ERROR: Failed to create agent. Response:"
  echo "$AGENT_RESPONSE"
  exit 1
fi

echo "    Agent created: ${AGENT_ID}"

# ---------------------------------------------------------------------------
# Step 3: Create the WhatsApp (Baileys) instance
# ---------------------------------------------------------------------------
echo ""
echo "==> Creating WhatsApp instance..."

INSTANCE_RESPONSE=$(curl -sf -X POST "${API}/instances" \
  -H "Content-Type: application/json" \
  -d "{
    \"name\": \"whatsapp-genie\",
    \"channel\": \"whatsapp-baileys\",
    \"agentId\": \"${AGENT_ID}\",
    \"agentTimeout\": 120,
    \"agentStreamMode\": false,
    \"agentSessionStrategy\": \"per_chat\",
    \"agentPrefixSenderName\": true,
    \"agentReplyFilter\": {
      \"mode\": \"all\",
      \"conditions\": {
        \"onDm\": true,
        \"onMention\": true,
        \"onReply\": true,
        \"onNameMatch\": false
      }
    },
    \"enableAutoSplit\": true,
    \"messageFormatMode\": \"convert\",
    \"isDefault\": true
  }")

INSTANCE_ID=$(echo "$INSTANCE_RESPONSE" | grep -o '"id":"[^"]*"' | head -1 | cut -d'"' -f4)

if [ -z "$INSTANCE_ID" ]; then
  echo "ERROR: Failed to create instance. Response:"
  echo "$INSTANCE_RESPONSE"
  exit 1
fi

echo "    Instance created: ${INSTANCE_ID}"

# ---------------------------------------------------------------------------
# Step 4: Poll for QR code (WhatsApp Baileys generates it async)
# ---------------------------------------------------------------------------
echo ""
echo "==> Waiting for QR code (up to 30 seconds)..."

QR_CODE=""
for i in $(seq 1 15); do
  sleep 2
  QR_RESPONSE=$(curl -sf "${API}/instances/${INSTANCE_ID}/qr" 2>/dev/null || echo '{}')
  QR_CODE=$(echo "$QR_RESPONSE" | grep -o '"qr":"[^"]*"' | cut -d'"' -f4)
  if [ -n "$QR_CODE" ] && [ "$QR_CODE" != "null" ]; then
    break
  fi
  echo "    Attempt ${i}/15 — waiting..."
done

echo ""
echo "================================================================"
echo " Setup Complete"
echo "================================================================"
echo ""
echo " Provider ID : ${PROVIDER_ID}"
echo " Agent ID    : ${AGENT_ID}"
echo " Instance ID : ${INSTANCE_ID}"
echo ""

if [ -n "$QR_CODE" ] && [ "$QR_CODE" != "null" ]; then
  echo " QR Code data (paste into a QR renderer or use the web UI):"
  echo ""
  echo "   ${QR_CODE}"
  echo ""
  echo " --> Or fetch it fresh with:"
  echo "   curl ${API}/instances/${INSTANCE_ID}/qr"
else
  echo " QR code not ready yet. Fetch it with:"
  echo "   curl ${API}/instances/${INSTANCE_ID}/qr"
fi

echo ""
echo "================================================================"
echo " Manual Step Required: Scan the QR code with WhatsApp"
echo "================================================================"
echo ""
echo " 1. Open WhatsApp on your phone"
echo " 2. Go to Settings → Linked Devices → Link a Device"
echo " 3. Scan the QR code above"
echo ""
echo " Once scanned, the instance will connect automatically."
echo " Messages sent to your WhatsApp will be forwarded to the"
echo " 'main' agent in your Genie team."
echo ""
echo " Check connection status:"
echo "   curl ${API}/instances/${INSTANCE_ID}/status"
echo ""

# ---------------------------------------------------------------------------
# Step 5: Persist generated IDs to .env
# ---------------------------------------------------------------------------
GENIE_ENV="$HOME/genie/.env"
if [ -f "$GENIE_ENV" ]; then
  # Update or append DEFAULT_INSTANCE_ID
  if grep -q "^DEFAULT_INSTANCE_ID=" "$GENIE_ENV"; then
    sed -i '' "s|^DEFAULT_INSTANCE_ID=.*|DEFAULT_INSTANCE_ID=${INSTANCE_ID}|" "$GENIE_ENV"
  else
    echo "DEFAULT_INSTANCE_ID=${INSTANCE_ID}" >> "$GENIE_ENV"
  fi
  echo "==> Saved DEFAULT_INSTANCE_ID to ~/genie/.env"
fi
