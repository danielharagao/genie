# Wish: WhatsApp → Genie (Personal AI via WhatsApp)

| Field | Value |
|-------|-------|
| **Status** | DRAFT |
| **Slug** | `whatsapp-genie` |
| **Date** | 2026-03-23 |
| **Design** | [DESIGN.md](../../brainstorms/openclaw-alternative/DESIGN.md) |

## Summary

Configure omni + genie so that WhatsApp messages are routed to the local Claude (genie) agent and responses flow back to WhatsApp. Uses omni's native `GenieAgentProvider` — no new bridge code needed. End result: Daniel messages himself on WhatsApp, Claude responds.

## Scope

### IN
- Install omni dependencies and configure `.env` (embedded PostgreSQL + NATS)
- Start omni services via `make dev`
- Create a **genie provider** in omni pointing to team `genie`, agent `main`
- Create a **WhatsApp instance** in omni (via Baileys), link to genie provider, scan QR
- Ensure genie `main` agent is spawned and can receive inbox messages
- Configure `OMNI_API_URL` + `OMNI_API_KEY` in genie's environment so agent can reply back via omni send API
- Write a startup script (`start.sh`) that boots both omni and genie agent together

### OUT
- No new TypeScript/bridge code (existing GenieAgentProvider is sufficient)
- No VPS/cloud deploy
- No multi-user auth
- No Telegram/Slack/Discord channels (WhatsApp only for now)
- No custom agent skills (phase 2)

## Decisions

| Decision | Rationale |
|----------|-----------|
| `PGSERVE_EMBEDDED=true` | No separate PostgreSQL process — omni manages its own DB |
| `NATS_MANAGED=true` | PM2 manages NATS — simpler local dev |
| Team `genie`, agent `main` | Already registered and configured in `~/genie` |
| omni runs on port 8882 | Default from `.env.example` |
| Reply via `omni send` CLI or HTTP API | GenieClient expects agent to call omni API to send responses |

## Success Criteria

- [ ] `make dev` in `~/omni` starts all services without errors
- [ ] WhatsApp instance shows "connected" status in omni UI
- [ ] Sending a WhatsApp message to the connected number triggers the genie agent inbox
- [ ] Genie agent receives the message and sends a reply back to WhatsApp in < 30s
- [ ] `start.sh` boots the full stack (omni + genie agent) with a single command

## Execution Strategy

### Wave 1 (sequential — each step depends on the previous)
| Group | Agent | Description |
|-------|-------|-------------|
| 1 | engineer | Setup omni: install deps, configure .env, verify services start |
| 2 | engineer | Configure genie provider + WhatsApp instance in omni |
| 3 | engineer | Wire genie agent reply path (OMNI_API_URL + OMNI_API_KEY in env) |
| 4 | engineer | Write `start.sh` startup script |

### Wave 2 (after Wave 1)
| Group | Agent | Description |
|-------|-------|-------------|
| 5 | engineer | Create HTML presentation page for the project |
| review | reviewer | Review full setup end-to-end |

---

## Execution Groups

### Group 1: Setup omni

**Goal:** Get omni running locally with all services healthy.

**Deliverables:**
1. `~/omni/.env` configured from `.env.example` with `PGSERVE_EMBEDDED=true` and `NATS_MANAGED=true`
2. `bun install` completed in `~/omni`
3. `make dev` starts without errors and API is reachable at `http://localhost:8882`

**Acceptance Criteria:**
- [ ] `curl http://localhost:8882/health` returns 200
- [ ] No crash logs in omni output after 10 seconds

**Validation:**
```bash
curl -s http://localhost:8882/health | grep -q "ok"
```

**depends-on:** none

---

### Group 2: Configure genie provider + WhatsApp instance

**Goal:** Create a genie provider in omni pointing to the local genie team, and connect a WhatsApp instance.

**Deliverables:**
1. Genie provider created via omni API/UI with `teamName=genie`, `agentName=main`, `targetAgent=main`
2. WhatsApp instance created and linked to the genie provider
3. QR code scanned and WhatsApp session connected

**Acceptance Criteria:**
- [ ] omni UI shows WhatsApp instance as "connected"
- [ ] `~/.claude/teams/genie/inboxes/main.json` receives a test message when WhatsApp message is sent

**Validation:**
```bash
# After sending a test WhatsApp message:
cat ~/.claude/teams/genie/inboxes/main.json | jq '.[0].text'
```

**depends-on:** Group 1

---

### Group 3: Wire genie agent reply path

**Goal:** Ensure the genie `main` agent has credentials to reply back to WhatsApp via omni API.

**Deliverables:**
1. `OMNI_API_URL` and `OMNI_API_KEY` set in `~/genie/.env` (or equivalent)
2. genie `main` agent spawned and actively receiving inbox messages
3. Test reply sent from agent back to WhatsApp successfully

**Acceptance Criteria:**
- [ ] Agent receives a test message from inbox
- [ ] Agent's reply appears in WhatsApp

**Validation:**
```bash
genie ls | grep -q "main.*running"
```

**depends-on:** Group 2

---

### Group 4: Startup script

**Goal:** Single command to start the full stack.

**Deliverables:**
1. `~/genie/start.sh` that starts omni (`make dev` in `~/omni`) and spawns genie agent

**Acceptance Criteria:**
- [ ] `bash ~/genie/start.sh` boots both omni and genie agent without manual steps
- [ ] Script is idempotent (safe to run if already running)

**Validation:**
```bash
bash ~/genie/start.sh && sleep 5 && curl -s http://localhost:8882/health | grep -q "ok"
```

**depends-on:** Group 3

---

### Group 5: HTML Presentation Page

**Goal:** Create a single-file HTML page presenting the project.

**Deliverables:**
1. `~/genie/index.html` — standalone HTML page (no build tools, no dependencies) presenting the project: what it is, how it works, the stack (genie + omni + WhatsApp), and setup instructions

**Acceptance Criteria:**
- [ ] Page opens in browser without errors
- [ ] Explains the project clearly to a non-technical person
- [ ] Shows the flow: WhatsApp → omni → genie → Claude → response
- [ ] Includes setup/usage instructions

**Validation:**
```bash
open ~/genie/index.html
```

**depends-on:** none

---

## QA Criteria

- [ ] Send "oi" from WhatsApp → receive a reply from Claude in < 30s
- [ ] Send a dev command (e.g. "git status no projeto X") → agent executes and replies
- [ ] Restart omni + re-run `start.sh` → everything reconnects without manual intervention

---

## Assumptions / Risks

| Risk | Severity | Mitigation |
|------|----------|------------|
| WhatsApp Baileys session expires | Medium | Re-scan QR; omni handles reconnect automatically |
| `genie` binary not in PATH for omni | Low | Set PATH explicitly in omni env or use full path |
| omni port 8882 already in use | Low | Check with `lsof -i :8882` before starting |
| API key auth required for omni send | Low | Create scoped API key via omni UI during Group 2 |

---

## Files to Create/Modify

```
~/omni/.env                          (create from .env.example)
~/genie/.env                         (create — OMNI_API_URL + OMNI_API_KEY)
~/genie/start.sh                     (create — startup script)
~/genie/index.html                   (create — project presentation page)
```
