# Genie 🧞

Genie is the main orchestration layer designed to bring Anthropic's **Claude** into messaging platforms like **WhatsApp** and **Telegram** securely and deterministically. 

It works in tandem with **Omni**, a secondary background service that bridges native messaging protocols into unified REST events. By sandboxing Claude behind Genie, we prevent rogue agent behavior, ensure strict access rules, and create a highly observable environment.

## 🏗️ Architecture

The message flow is designed to be fully isolated and observable:

1. **WhatsApp / Telegram** 📱: User sends a message.
2. **Omni Bridge** 🌉: Receives the native protocol packet, normalizes it, and posts it to the configured Inbox.
3. **Genie Agent** 🧞: The orchestrator. Parses headers, maintains memory/state, and delegates to Claude.
4. **Claude** 🤖: The reasoning engine reads the context and drafts a response.
5. **Omni Bridge** 🌉: Genie pushes the response back via the `Omni` REST API to deliver the text.

---

## 🚀 Local Installation & Execution

Genie requires **Bun** (v1.0+) and the Omni backend running in parallel on your local machine.

### 1. Clone & Install Dependencies
First, clone the repositories for both the bridging backend (`omni`) and the orchestrator (`genie`). Place them in your home directory or the same parent directory:

```bash
# Clone the bridge messaging service
git clone https://github.com/automagik-dev/omni.git ~/omni

# Clone this orchestration agent
git clone https://github.com/automagik-dev/genie.git ~/genie

# Install node dependencies for Genie (used by proxy & tests)
cd ~/genie
bun install # or npm install
```
*(Optionally, if the Genie package is a python wrapper, run `pip install -e .`)*

### 2. Configure Credentials
Create a `.env` file in `~/genie/.env` and ensure your `ANTHROPIC_API_KEY` is loaded in your environment for Claude Code.

```bash
# In ~/genie/.env
OMNI_API_URL="http://localhost:8882"
OMNI_API_KEY="your_api_key_from_omni"      # Generate in omni UI → Settings → API Keys
DEFAULT_INSTANCE_ID="your_whatsapp_instance_id"  # Set automatically by setup-omni.sh
```

### 3. Bootstrapping Omni & Genie
Run the start script to boot the Genie stack and spawn the main agent:
```bash
cd ~/genie
bash start.sh
```
*(This script conveniently starts `omni` in `~/omni` and runs `genie spawn main --team genie` to load the orchestrator).*

### 4. Provisioning the Integration
If this is your first local run, you must provision an Omni Agent and link it to a specific messaging platform (like WhatsApp):
```bash
# Creates the Agent Entity, WhatsApp Instance, and polls your QR to scan
bash setup-omni.sh
```

### 5. Running the Dev Console
To view the Genie Console and the Connect UI, run the proxy using Bun:
```bash
bun run proxy.ts
```
Then visit:
- **Admin Dashboard**: `http://localhost:3333/console`
- **QR Connection Page**: `http://localhost:3333/connect.html`

### Stopping the Stack
To gracefully shut down the Genie listener agent and Omni background process, run:
```bash
bash stop.sh
```

---

## 📁 Repository Structure

- `start.sh` & `stop.sh`: Idempotent shell scripts to safely boot and terminate the Genie and Omni stack.
- `setup-omni.sh`: Provisioning script configuring the `genie` provider and WhatsApp Baileys instance inside Omni.
- `proxy.ts`: A Bun server that proxies frontend API requests to Omni securely (injecting the API Key) and hosts the UI.
- `index.html`: Marketing landing page describing Genie's architecture.
- `console.html`: The Genie System Dashboard (Admin UI) visualizing agent limits, active channels, metrics, and access rules.
- `connect.html`: The user-facing QR Code pairing UI for WhatsApp.
- `qa-test.ts`: End-to-End Playwright testing suite ensuring UI rendering and Omni API health.
- `tsconfig.json`: TypeScript configuration for the proxy and QA test suite.
- `AGENTS.md`: Foundational specification document providing instructions to the AI itself on how to handle the message loop.

---

## 🛡️ Access Modes & Security

Through the **Genie Console** (`console.html`), each instance can be restricted:
1. **Allowlist**: Explicitly approve phone numbers or Telegram internal IDs.
2. **Blocklist**: Prevent specific numbers from communicating with the agent.
3. **Disabled**: No access filtering — all messages are forwarded to the agent. Not recommended for public-facing numbers.
