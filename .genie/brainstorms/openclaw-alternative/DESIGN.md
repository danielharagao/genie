# Design: WhatsApp → Genie (OpenClaw Alternative)

| Field | Value |
|-------|-------|
| **Slug** | `whatsapp-genie` |
| **Date** | 2026-03-23 |
| **WRS** | 100/100 |

## Problem

O usuário quer controlar seu agente genie (Claude) via WhatsApp, como o OpenClaw faz — mas usando a infraestrutura já existente no omni + genie, sem construir um bridge do zero.

## Scope

### IN
- Instalar e configurar omni localmente (PostgreSQL + NATS + API)
- Criar um provider "genie" no omni apontando para o team `genie`
- Criar uma instância WhatsApp no omni (via Baileys) e conectar via QR scan
- Configurar o agente genie no team `genie` para receber mensagens do omni e responder de volta
- Documentar como religar tudo após reinicialização

### OUT
- Construir novo bridge (já existe GenieAgentProvider no omni)
- Multi-usuário / autenticação extra
- Deploy em VPS/cloud (tudo local por ora)
- Novas skills ou capacidades do agente (fase 2)

## Approach

Usar o `GenieAgentProvider` nativo do omni:

```
WhatsApp → omni (Baileys) → NATS → agent-dispatcher → GenieClient
  → ~/.claude/teams/genie/inboxes/main.json → genie agent (Claude)
  → omni send API → WhatsApp
```

O omni já tem todo o código necessário. Só precisa de configuração.

## Decisions

| Decision | Rationale |
|----------|-----------|
| Usar GenieAgentProvider existente | Evita duplicar bridge, já testado |
| Team name: `genie`, agent: `main` | Já registrado e configurado |
| Rodar omni localmente via `make dev` | Mais simples para uso pessoal |
| WhatsApp via Baileys (built-in omni) | Já integrado no omni |

## Risks & Assumptions

| Risk | Severity | Mitigation |
|------|----------|------------|
| Sessão WhatsApp expira | Medium | Re-scan QR; omni suporta reconnect |
| PostgreSQL/NATS não iniciados | Low | `make dev-services` sobe tudo |
| genie agent não está spawned | Low | `genie spawn main` antes de usar |
| omni não encontra genie binary | Low | Garantir `genie` no PATH |

## Success Criteria
- [ ] Enviar mensagem no WhatsApp e receber resposta do agente genie em < 30s
- [ ] omni + genie sobem juntos com um único comando após setup inicial
