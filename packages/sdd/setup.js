#!/usr/bin/env node

/**
 * Installs the spec-flow skill into a Claude Code skills directory.
 *
 *   npx @devground/sdd            -> <cwd>/.claude/skills/spec-flow  (this project)
 *   npx @devground/sdd --global   -> ~/.claude/skills/spec-flow      (all projects)
 *
 * Existing files are never overwritten — your local edits to the skill are
 * preserved, only missing files are added (re-run after upgrading to add new
 * reference files).
 */

const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

function log(msg) {
  console.log(`  \x1b[32m✓\x1b[0m ${msg}`);
}
function warn(msg) {
  console.log(`  \x1b[33m!\x1b[0m ${msg}`);
}
function info(msg) {
  console.log(`  \x1b[36m→\x1b[0m ${msg}`);
}

/** Copies a tree, skipping files that already exist at the destination. */
function copyDirGuarded(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  let written = 0;
  let skipped = 0;
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const dstPath = path.join(dst, entry.name);
    if (entry.isDirectory()) {
      const sub = copyDirGuarded(srcPath, dstPath);
      written += sub.written;
      skipped += sub.skipped;
    } else if (entry.isFile()) {
      if (fs.existsSync(dstPath)) {
        skipped++;
      } else {
        fs.copyFileSync(srcPath, dstPath);
        written++;
      }
    }
  }
  return { written, skipped };
}

const global = process.argv.includes('--global');
const baseDir = global ? os.homedir() : process.cwd();
const src = path.join(__dirname, 'skill');
const dst = path.join(baseDir, '.claude', 'skills', 'spec-flow');

if (!fs.existsSync(src)) {
  console.error('\x1b[31m✗\x1b[0m skill/ not found in package. Aborting.');
  process.exit(1);
}

const { written, skipped } = copyDirGuarded(src, dst);
const scope = global ? 'global (~/.claude/skills/spec-flow)' : 'project (.claude/skills/spec-flow)';
if (written > 0) log(`spec-flow installed — ${scope} — ${written} file(s)`);
if (skipped > 0) warn(`${skipped} file(s) already existed (kept your version)`);
if (written === 0 && skipped > 0) info('Already up to date.');

// The Tier 2-3 execution plan (spec-flow 0.8+, ADR-0040) dispatches these agents;
// their effort lives in the definition, so they ship with the skill. The validador runs
// only the tests a change needs (ADR-0051); its script is installed by devground-orchestration.
const agentsDst = path.join(baseDir, '.claude', 'agents');
fs.mkdirSync(agentsDst, { recursive: true });
let agentsWritten = 0;
for (const name of ['ejecutor.md', 'ejecutor-mecanico.md', 'ejecutor-critico.md', 'validador.md']) {
  const to = path.join(agentsDst, name);
  if (fs.existsSync(to)) continue;
  fs.copyFileSync(path.join(__dirname, 'orchestration', 'agents', name), to);
  agentsWritten++;
}
if (agentsWritten > 0) log(`${agentsWritten} agent(s) installed in ${agentsDst}`);

info('Describe a change and the skill takes over: it classifies, enriches and routes it.');
info('Impact is measured separately by @devground/dev-metrics (spec-flow-impact, orientation).');
