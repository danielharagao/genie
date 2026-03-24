# Brainstorm Draft: OpenClaw Alternative

## Context
- OpenClaw = autonomous AI agent triggered via WhatsApp/Telegram/etc, executes shell/browser/email
- Problems with OpenClaw: no sandboxing, goes rogue, attack surface too large
- Our stack: genie (orchestration) + omni (messaging bridge)

## Known so far
- User wants to build a safer alternative
- Interface: WhatsApp (via omni)
- Execution: genie agents
- Self-hosted

## Decisions
- Target user: pessoal (você mesmo, homelab)
- Ações: dev (código, git, deploys, genie agents) + produtividade (calendário, email, lembretes)
- Core diferencial: gestão de contexto/memória genie — WhatsApp → team-lead → sub-agentes
- Abordagem: configurar o que já existe — omni GenieAgentProvider + genie team "genie"
- Bridge: omni escreve em ~/.claude/teams/genie/inboxes/<agent>.json (nativo)
- Agente: Claude (eu mesmo) no diretório ~/genie

## Risks
- omni precisa de PostgreSQL + NATS rodando localmente
- WhatsApp requer QR scan via Baileys (sessão pode expirar)
- omni config precisa apontar para o team/agent correto
- genie agent precisa estar spawned e ativo para receber mensagens

## Criteria
- [ ] Enviar mensagem no WhatsApp e receber resposta do agente genie
- [ ] omni e genie rodando juntos sem intervenção manual após setup
