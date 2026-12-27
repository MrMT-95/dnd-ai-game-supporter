<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

# AGENTS.md — dnd-ai-game-supporter

Guidelines for AI coding agents working in this repository. Keep the `nextjs-agent-rules` and `nextjs-agent-upgrade` blocks above intact — `next dev` automatically manages them.

## Tech Stack & Commands

- **Framework**: Next.js `16.5.1` (App Router), React `19.3`, TypeScript `5` (`strict: true`, path alias `@/*` → `./*`). Always check `node_modules/next/dist/docs/` when working with Next.js 16 configuration, caching, or routing APIs.
- **Package Manager**: `pnpm` (`packageManager` in `package.json`). Do not generate additional lockfiles (`package-lock.json`, `yarn.lock`, or `bun.lock`).
- **Styling**: Tailwind CSS v4 (`@tailwindcss/turbopack`).
- **Core Commands**:
  - `pnpm dev` — Start local development server (`http://localhost:3000`).
  - `pnpm build` — Build production bundle and verify static/dynamic routes.
  - `pnpm start` — Run built production server.
  - `pnpm lint` — Run ESLint.
  - `pnpm exec tsc --noEmit` — Run TypeScript typecheck.

## Architecture & Coding Conventions

1. **Code Language**:
   - Write all code in **English**: file/component/symbol names, TypeScript types, union/enum values, CSS classes, and code comments.
2. **Server vs. Client Components**:
   - Default to React Server Components in `app/` and `components/`.
   - Add `'use client'` only to interactive leaf components that require hooks or browser APIs (menus, accordions, modals, clipboard actions).
3. **React State & DOM Safety**:
   - Never mutate React-managed DOM elements directly (avoid `.remove()` or manual `classList` toggling on rendered JSX nodes). Always drive visibility and UI transitions through React state.
   - Wrap browser-only APIs (`navigator.clipboard`, `window`, `localStorage`) in event handlers or effects with graceful error handling (`try/catch`).
4. **Styling & Accessibility**:
   - Prefer accessible relative font sizes (`rem`), semantic HTML landmarks, keyboard navigation (`Escape` to close modals/menus, visible `:focus-visible` states), and `prefers-reduced-motion` support.
5. **Formatting & Maintainability**:
   - Write readable, multi-line JSX and CSS rather than minified single-line blocks.
   - Keep TypeScript types explicit; do not rely on `ignoreBuildErrors` to mask type issues. Always run `pnpm exec tsc --noEmit` after code changes.

