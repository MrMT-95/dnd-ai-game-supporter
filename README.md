# Tabletop Chronicles (Kroniki Stołu)

A free, open-source **hybrid AI Game Master (GM-less)** web app built for real-life tabletop RPG sessions. Pair physical d20 dice, board tiles, and miniatures on your table with a deterministic Mythic-style Oracle, structured Gemini AI narration, voice narration (ElevenLabs or browser TTS), and mobile phone controllers over Wi-Fi / LAN.

> **Po polsku:** *Kroniki Stołu* to darmowy, lokalny silnik hybrydowego Mistrza Gry (GM-less) — prawdziwe kości k20, kafelki i figurki na stole, połączone z deterministyczną Wyrocznią losu, narratorem AI (Gemini), lektorem głosowym (ElevenLabs / Web Speech) i telefonami graczy w lokalnej sieci Wi-Fi. Domyślny język aplikacji to **polski** (z przełącznikiem `PL | EN`).

---

## Features

- **Table / TV Director View (`/table/[code]`)** — Big-screen view for the center of the table showing narration, physical tile & miniature setup instructions (`table_setup`), Act progress (1–3), Chaos Factor meter (1–9), party HP bars, active story threads, and voice narration.
- **Mobile-First Player Controller (`/play/[code]`)** — Players join on their phones with a 6-character room code (no accounts required), track HP, submit actions + physical d20 rolls, ask the Fate Oracle (Yes/No), request new scenes, or safely undo the last turn.
- **Deterministic Oracle Engine** — Mythic GME-inspired Fate Chart (d100 vs. Chaos Factor with Exceptional outcomes and double-digit Random Events), Scene Checks (`NORMAL` / `ALTERED` / `INTERRUPT`), and Action/Theme inspiration tables.
- **Visual Scenario Creator & JSON Import/Export** — Built-in 5-tab editor in the Lobby to create, edit, import, export, or delete custom scenarios (starting scene, characters, physical tiles, minis, and Oracle tables).
- **PL / EN Language Switcher** — Switches the entire UI, AI GM narration language, Oracle scene detection, and TTS voice language (`PL` default).
- **Zero External Database** — Uses Node.js built-in `node:sqlite` (`data/game.db`) and Server-Sent Events (SSE) for live sync across all devices.

---

## Requirements

- **Node.js 24+** (uses built-in `node:sqlite`)
- **pnpm** (`pnpm@12` recommended)
- **Google Gemini API key** (`AI_API_KEY`)
- *(Optional)* **ElevenLabs API key** (`ELEVENLABS_API_KEY`) — without it, the app automatically falls back to browser Web Speech TTS.

---

## Quick Start

```bash
# 1. Install dependencies
pnpm install

# 2. Create .env.local from template and add your AI_API_KEY
make env
# or: cp .env.example .env.local

# 3. Run locally
pnpm dev
```

Open `http://localhost:3000`.

### Playing with friends on phones (LAN / Wi-Fi / Tailscale)

Start the server bound to all network interfaces:

```bash
pnpm dev:lan
# or for production build:
pnpm build && pnpm start:lan
```

Then open `http://<YOUR_LOCAL_IP>:3000` on your TV/laptop and on players' phones (make sure port `3000` is allowed through your local firewall).

---

## Scripts & Verification

| Command | Description |
| :--- | :--- |
| `pnpm dev` | Local dev server (`localhost:3000`) |
| `pnpm dev:lan` | Dev server accessible on LAN / Tailscale (`0.0.0.0:3000`) |
| `pnpm build` | Production build |
| `pnpm start:lan` | Run production server on LAN (`0.0.0.0:3000`) |
| `pnpm test` | Run unit tests (`node:test`) |
| `pnpm lint` | Run ESLint |
| `pnpm exec tsc --noEmit` | Run TypeScript type check |

---

## Support the Project

If **Tabletop Chronicles** made your game night easier or more fun, consider supporting development:

[![Buy Me A Coffee](https://img.shields.io/badge/Buy%20Me%20a%20Coffee-ffdd00?style=for-the-badge&logo=buy-me-a-coffee&logoColor=black)](https://buymeacoffee.com/YOUR_HANDLE)

---

## License

MIT — see [LICENSE](./LICENSE).
