.DEFAULT_GOAL := help

export NPM_CONFIG_MANAGE_PACKAGE_MANAGER_VERSIONS := false

PNPM ?= pnpm

.PHONY: help install dev build start typecheck lint test check env clean

help: ## Show available Make targets
	@node -e "const fs = require('fs'); const lines = fs.readFileSync('Makefile', 'utf8').split(/\r?\n/); console.log('Available targets:\n'); for (const line of lines) { const m = line.match(/^([a-zA-Z0-9_-]+):.*?##\s*(.+)$$/); if (m) console.log('  make ' + m[1].padEnd(12) + m[2]); }"

install: ## Install dependencies with pnpm
	$(PNPM) install

dev: ## Start local Next.js development server (http://localhost:3000)
	$(PNPM) dev

build: ## Build production bundle
	$(PNPM) build

start: ## Run built production server
	$(PNPM) start

typecheck: ## Run TypeScript type check (tsc --noEmit)
	$(PNPM) exec tsc --noEmit

lint: ## Run ESLint
	$(PNPM) lint

test: ## Run unit tests with node:test
	$(PNPM) test

check: typecheck lint test build ## Run full verification (typecheck, lint, test, build)

env: ## Create .env.local from .env.example if missing
	@node -e "const fs = require('fs'); if (fs.existsSync('.env.local')) { console.log('.env.local already exists.'); } else { fs.copyFileSync('.env.example', '.env.local'); console.log('Created .env.local from .env.example.'); }"

clean: ## Remove .next build output and TypeScript build cache
	@node -e "const fs = require('fs'); for (const p of ['.next', 'tsconfig.tsbuildinfo']) fs.rmSync(p, { recursive: true, force: true }); console.log('Cleaned build artifacts.');"
