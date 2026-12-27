import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const SECRET_RULES = [
  { name: 'Google / Gemini API key', pattern: /\bAIza[0-9A-Za-z_-]{35}\b/g },
  { name: 'ElevenLabs / OpenAI secret key', pattern: /\bsk_[0-9A-Za-z_-]{24,}\b/g },
  { name: 'OpenAI / Anthropic key', pattern: /\bsk-(?:proj-|ant-)?[0-9A-Za-z_-]{20,}\b/g },
  { name: 'GitHub personal access token', pattern: /\b(?:ghp|gho|ghu|ghs|ghr)_[0-9A-Za-z]{36}\b/g },
  { name: 'GitHub fine-grained PAT', pattern: /\bgithub_pat_[0-9A-Za-z_]{22,}\b/g },
  { name: 'AWS access key ID', pattern: /\bAKIA[0-9A-Z]{16}\b/g },
  { name: 'Private key block', pattern: /-----BEGIN (?:RSA |EC |OPENSSH |PGP )?PRIVATE KEY-----/g },
];

const IGNORED_EXTENSIONS = new Set([
  '.ico',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.gif',
  '.pdf',
  '.db',
  '.db-wal',
  '.db-shm',
]);

function getTrackedFiles() {
  const output = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' });
  return output.split('\0').filter(Boolean);
}

const files = getTrackedFiles();
const findings = [];

for (const relPath of files) {
  const base = path.basename(relPath);
  if (base.startsWith('.env') && base !== '.env.example') {
    findings.push({
      file: relPath,
      line: 1,
      rule: 'Tracked .env file (only .env.example is allowed)',
    });
    continue;
  }

  const ext = path.extname(relPath).toLowerCase();
  if (IGNORED_EXTENSIONS.has(ext) || relPath === 'scripts/check-secrets.mjs') {
    continue;
  }

  if (!fs.existsSync(relPath)) continue;

  const content = fs.readFileSync(relPath, 'utf8');
  const lines = content.split(/\r?\n/);

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    for (const rule of SECRET_RULES) {
      rule.pattern.lastIndex = 0;
      if (rule.pattern.test(line)) {
        findings.push({
          file: relPath,
          line: i + 1,
          rule: rule.name,
        });
      }
    }
  }
}

if (findings.length > 0) {
  console.error('\n[SECRET CHECK FAILED] Potential secrets detected in tracked files:\n');
  for (const f of findings) {
    console.error(`  - ${f.file}:${f.line} (${f.rule})`);
  }
  console.error('\nRemove the secret or untrack the file before pushing.\n');
  process.exit(1);
}

console.log(`Secret check passed (${files.length} tracked files scanned).`);
