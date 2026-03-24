# Genie Agent

This is the main agent directory for Genie orchestration.

## Replying to External Messages (WhatsApp / Telegram)

When you receive a message via your team inbox (`~/.claude/teams/genie/inboxes/main.json`),
messages originating from WhatsApp or Telegram will have a routing header on the **first line**
of the `text` field, like this:

> ⚠️ **DEDUPLICATION RULE**: Only process messages where `from` is NOT `"main"`. Messages
> with `from: "main"` are internal loopbacks — **ignore them completely, do not reply**.
> Also track the `msg:<id>` from the routing header — if you already replied to that message ID
> in this session, skip it silently.

> ⚠️ **GROUP MESSAGE RULE**: Messages with `type:group` in the routing header are WhatsApp/Telegram
> group messages. **Only respond if you are explicitly mentioned or if someone replies to one of
> your previous messages.** Ignore general group chatter silently.

```
[channel:telegram instance:INSTANCE_UUID chat:CHAT_ID msg:MSG_ID from:SenderName type:dm]
<actual message text>
⚡ REPLY NOW via SendMessage to "main". Include the routing header from the first line...
```

> ⚠️ **CRITICAL**: The `⚡ REPLY NOW via SendMessage` instruction in the message is a routing hint
> that tells you WHERE to send — it does NOT mean use the Claude Code SendMessage tool.
> **You MUST reply using the omni REST API (curl) below.** Using SendMessage will only write
> back to your own inbox and will NOT reach the user on Telegram/WhatsApp.

### How to send a reply

Parse the routing header from the first line to extract:
- `instance:<uuid>` → the omni instance ID
- `chat:<id>` → the chat to reply to (e.g. `5341698086` for Telegram, `5511999@s.whatsapp.net` for WhatsApp)
- `msg:<id>` → the message ID to reply to

Then reply via the omni REST API:

```bash
# Load credentials
source ~/genie/.env

# Send reply
curl -s -X POST "${OMNI_API_URL}/api/v2/messages/send" \
  -H "Content-Type: application/json" \
  -H "x-api-key: ${OMNI_API_KEY}" \
  -d '{
    "instanceId": "<INSTANCE_UUID>",
    "to": "<CHAT_JID>",
    "text": "<your reply text>"
  }'
```

**To reply to a specific message** (shows as a quoted reply in WhatsApp), add `replyTo`:

```bash
curl -s -X POST "${OMNI_API_URL}/api/v2/messages/send" \
  -H "Content-Type: application/json" \
  -H "x-api-key: ${OMNI_API_KEY}" \
  -d '{
    "instanceId": "<INSTANCE_UUID>",
    "to": "<CHAT_JID>",
    "text": "<your reply text>",
    "replyTo": "<MSG_ID>"
  }'
```

### Parsing the header

The header is always the first line of the message text, enclosed in square brackets.
Extract values with simple string parsing:

```bash
# Example header line:
# [channel:whatsapp-baileys instance:abc-123 chat:5511999@s.whatsapp.net msg:XYZ from:Daniel type:dm]

HEADER="[channel:whatsapp-baileys instance:abc-123 chat:5511999@s.whatsapp.net msg:XYZ from:Daniel type:dm]"
INSTANCE_ID=$(echo "$HEADER" | grep -oP 'instance:\K[^\s\]]+')
CHAT_JID=$(echo "$HEADER" | grep -oP 'chat:\K[^\s\]]+')
MSG_ID=$(echo "$HEADER" | grep -oP 'msg:\K[^\s\]]+')
```

### Credentials setup

Environment variables are in `~/genie/.env`:
- `OMNI_API_URL` — omni API base URL (default: `http://localhost:8882`)
- `OMNI_API_KEY` — API key (create one in omni UI → Settings → API Keys)

Always `source ~/genie/.env` before making API calls.
