# Tabletop Chronicles (Kroniki Stołu)

<p align="left">
  <a href="https://buymeacoffee.com/MrMT">
    <img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me a Coffee" height="36" />
  </a>
</p>

<p align="left">
  <a href="https://github.com/MrMT-95/dnd-ai-game-supporter/actions/workflows/ci.yml">
    <img src="https://img.shields.io/github/actions/workflow/status/MrMT-95/dnd-ai-game-supporter/ci.yml?branch=main&style=flat-square&label=CI%20%26%20Secrets" alt="CI & Secret Scan" />
  </a>
  <a href="./LICENSE">
    <img src="https://img.shields.io/badge/License-MIT-d4a351?style=flat-square" alt="MIT License" />
  </a>
  <img src="https://img.shields.io/badge/Node.js-24%2B-3fb984?style=flat-square&logo=node.js&logoColor=white" alt="Node.js 24+" />
</p>

A free, open-source **hybrid AI Game Master (GM-less)** web app built for real-life tabletop RPG sessions. Pair **real d20 dice, physical board tiles, and miniatures** on your table with a deterministic Mythic-style Oracle, structured Gemini AI narration, voice reading (ElevenLabs or browser TTS), and mobile phone controllers over Wi-Fi / LAN.

> **Po polsku:** *Kroniki Stołu* to darmowy, lokalny silnik hybrydowego Mistrza Gry (GM-less) — prawdziwe kości k20, kafelki i figurki na stole, połączone z deterministyczną Wyrocznią losu, narratorem AI (Gemini), lektorem głosowym (ElevenLabs / Web Speech), kreatorem własnych scenariuszy oraz kontrolerami na telefonach w lokalnej sieci Wi-Fi. Domyślny język aplikacji to **polski** (z przełącznikiem `PL | EN`).

---

## Why This Exists

Running a tabletop RPG night usually requires hours of prep and one person giving up playing a character to be the Game Master. **Tabletop Chronicles** lets everyone sit on the same side of the table as players: you keep the tactile fun of rolling real d20s and moving miniatures on physical tiles, while a deterministic Oracle + AI GM handles pacing, twists, board setup hints, and voiced narration.

## How a Tabletop Session Works

1. **Set up the shared Table Screen (`/table/[code]`)** on a TV, laptop, or tablet in the middle of the table. It displays the current narration, physical tile & miniature placement instructions (`table_setup`), Act progress (`1–3`), Chaos Factor (`1–9`), party HP bars, and a Read Aloud voice button.
2. **Players join on their phones (`/play/[code]`)** using a 6-character room code — no accounts or sign-ups required. Everyone picks a character, tracks HP, rolls real d20 dice on the table, and sends actions from their phone.
3. **Deterministic Oracle + AI GM** — Before calling the AI, the built-in Mythic-style Oracle resolves Yes/No fate questions (`d100` vs. Chaos Factor with Exceptional outcomes and double-digit Random Events) and Scene Checks (`NORMAL` / `ALTERED` / `INTERRUPT`). Gemini weaves those outcomes into atmospheric narration and tells you which physical tiles and minis to place or remove.

---

## Key Features

- **Physical Table Director** — Structured JSON outputs validated against your scenario's exact tile and miniature IDs (the AI never hallucinates props you don't own).
- **Act Pacing Guard** — Prevents the AI from rushing through a 3-act one-shot too quickly (Act 2 unlocks at turn 4+, Act 3 at turn 8+).
- **Visual Scenario Creator & JSON Import/Export** — Built-in 5-tab editor in the Lobby to create, edit, duplicate, import, export, or delete custom worlds (starting scene, characters, physical tiles, miniatures, and Oracle tables).
- **PL / EN Language Switcher** — Switches the entire UI, AI GM narration language, Oracle scene-transition detection, and TTS voice language (`PL` by default).
- **Voice Narration (TTS)** — Supports ElevenLabs (`eleven_flash_v2_5`) with automatic zero-config fallback to the browser's Web Speech API.
- **Safe Undo & Turn Locking** — Atomic room locking prevents double-submissions from multiple phones, and two-step Undo restores messages, Chaos Factor, Act, and board state.
- **Zero External Database** — Stores rooms and turns locally in SQLite via Node.js built-in `node:sqlite` (`data/game.db`) with real-time Server-Sent Events (SSE) sync.

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| Framework | Next.js 16 (App Router), React 19, TypeScript 5 |
| Styling | Tailwind CSS v4, Lucide icons |
| Database & Realtime | Node.js built-in `node:sqlite` (WAL mode) + SSE (`/api/rooms/[code]/events`) |
| AI & Voice | Google Gemini (`@google/genai`, Structured Outputs) + ElevenLabs / Web Speech API |
| Testing & CI | `node:test`, ESLint, TypeScript (`tsc --noEmit`), Gitleaks, Dependabot |

---

## Requirements

- **Node.js 24+** (for built-in `node:sqlite`)
- **pnpm** (`pnpm@12`)
- **Google Gemini API key** (`AI_API_KEY`) — create one in [Google AI Studio](https://aistudio.google.com/apikey)
- *(Optional)* **ElevenLabs API key** (`ELEVENLABS_API_KEY`) — falls back to free browser speech synthesis if omitted.

---

## Quick Start (Run Locally)

```bash
# 1. Clone the repository
git clone https://github.com/MrMT-95/dnd-ai-game-supporter.git
cd dnd-ai-game-supporter

# 2. Install dependencies
pnpm install

# 3. Create .env.local from template and paste your AI_API_KEY
cp .env.example .env.local
# (or: make env)

# 4. Start the local server
pnpm dev
```

Open `http://localhost:3000` in your browser.

### Playing with Friends on Phones (LAN / Wi-Fi / Tailscale)

Bind the server to all network interfaces so phones on your Wi-Fi or Tailscale network can connect:

```bash
pnpm dev:lan
# or production build:
pnpm build && pnpm start:lan
```

Find your computer's local IP (`ipconfig` on Windows, `ip a` / `ifconfig` on Linux/macOS, or your Tailscale IP) and open `http://<YOUR_IP>:3000` on your TV/laptop and players' phones (allow port `3000` in your local firewall if prompted).

### Deploy on Proxmox / Docker (Auto-Updates via GHCR + Watchtower)

Every push to `main` automatically builds and publishes a Docker image to `ghcr.io/mrmt-95/dnd-ai-game-supporter:latest`. On your Proxmox VM/LXC with Docker:

```bash
mkdir -p ~/kroniki-stolu/data/worlds
cd ~/kroniki-stolu
curl -O https://raw.githubusercontent.com/MrMT-95/dnd-ai-game-supporter/main/docker-compose.yml
curl -o .env https://raw.githubusercontent.com/MrMT-95/dnd-ai-game-supporter/main/.env.example
nano .env # set AI_API_KEY (and optional ELEVENLABS_API_KEY)
docker compose up -d
```

- SQLite (`./data/game.db`) and custom scenarios (`./data/worlds/*.json`) persist across restarts and updates.
- **Watchtower** checks GHCR every 5 minutes and automatically restarts `kroniki-stolu` whenever a new commit is pushed to `main` — with zero open inbound ports and no SSH keys required.

---

## Creating Custom Scenarios

Click **Create custom scenario** (*Stwórz własny scenariusz*) in the Lobby to build your own world in 5 tabs (**World & Start**, **Characters**, **Tiles**, **Minis**, **Oracle**), or click **Upload .json** (*Wgraj plik .json*) to import a shared scenario file.

- Built-in default scenario (`data/worlds/ashen_academy_1895.json`) is protected from deletion/overwrite and can be duplicated as a template in one click.
- Any custom scenario can be exported as `.json` to share with friends.

---

## Scripts & Local Secret Guard

| Command | Description |
| :--- | :--- |
| `pnpm dev` | Local dev server (`localhost:3000`) |
| `pnpm dev:lan` | Dev server accessible on LAN / Tailscale (`0.0.0.0:3000`) |
| `pnpm build` | Build production bundle |
| `pnpm start:lan` | Run production server on LAN / Tailscale (`0.0.0.0:3000`) |
| `pnpm test` | Run unit tests (`node:test`) |
| `pnpm lint` | Run ESLint |
| `pnpm exec tsc --noEmit` | Run TypeScript type check |
| `pnpm check:secrets` | Scan tracked files for accidental API keys / `.env` files |

Optional: enable the included `pre-push` secret guard hook locally:

```bash
git config core.hooksPath .githooks
```

---

## Support the Project

If **Tabletop Chronicles** made your game night easier or more fun, consider buying me a coffee to support future features and scenario packs:

<a href="https://buymeacoffee.com/MrMT" target="_blank">
  <img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me a Coffee" height="44" />
</a>

---

## License

MIT — see [LICENSE](./LICENSE).
