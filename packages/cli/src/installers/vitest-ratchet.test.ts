import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { CRITICAL_GLOBS, CRITICAL_THRESHOLDS } from '@devground/vitest-config';
import { beforeEach, describe, expect, it } from 'vitest';
import { makeRecordingOps } from './test-helpers.js';
import { install } from './vitest.js';

const cliDir = join(__dirname, '../..');
const runTimeout = 30_000;
const capped = { lines: 90, functions: 90, statements: 90, branches: 90 };
let project: string;
let config: string;

beforeEach(({ onTestFinished }) => {
  project = mkdtempSync(join(cliDir, '.vitest-ratchet-'));
  onTestFinished(() => rmSync(project, { recursive: true, force: true }));

  for (const name of ['vitest', '@vitest/coverage-v8', '@devground/vitest-config']) {
    const link = join(project, 'node_modules', name);
    mkdirSync(dirname(link), { recursive: true });
    symlinkSync(join(cliDir, 'node_modules', name), link, 'dir');
  }

  const { ops, writes } = makeRecordingOps({ name: 'app' });
  install({
    targetDir: project,
    stack: { framework: 'node', hasTypeScript: true, packageManager: 'pnpm' },
    ops,
  });
  config = writes[0].path;
  writeFileSync(config, writes[0].content);
});

async function thresholds() {
  const { default: generated } = await import(/* @vite-ignore */ pathToFileURL(config).href);
  return generated.test.coverage.thresholds;
}

function writeSource(dir: string, source: string, test: string) {
  const root = join(project, 'src', dir);
  mkdirSync(root, { recursive: true });
  writeFileSync(join(root, 'check.ts'), source);
  writeFileSync(
    join(root, 'check.test.ts'),
    `import { it, expect } from 'vitest';
     import * as checks from './check';
     it('checks', () => { ${test} });`,
  );
}

// 19 de 20 funciones, cada una con ambas ramas cubiertas.
function write95Percent() {
  const functions = Array.from(
    { length: 20 },
    (_, i) => `export function check${i}(value: boolean) { return value ? 1 : 0; }`,
  );
  writeSource(
    'utils',
    functions.join('\n'),
    `for (const check of Object.values(checks).slice(0, 19)) {
       expect(check(true)).toBe(1);
       expect(check(false)).toBe(0);
     }`,
  );
}

function coverage() {
  const env: NodeJS.ProcessEnv = { ...process.env, NO_COLOR: '1' };
  for (const key of Object.keys(env)) {
    if (/^(VITEST($|_)|NODE_ENV$|NODE_V8_COVERAGE$|FORCE_COLOR$)/.test(key)) delete env[key];
  }
  const result = spawnSync(
    process.execPath,
    [
      join(project, 'node_modules/vitest/vitest.mjs'),
      'run',
      '--coverage',
      // El formato de texto cambia según el entorno (agente, CI); el JSON no.
      '--coverage.reporter=json-summary',
      '--maxWorkers=1',
    ],
    { cwd: project, env, encoding: 'utf8', timeout: runTimeout },
  );
  if (result.error) throw result.error;
  return { status: result.status, output: result.stdout + result.stderr };
}

const critical = 'export function allowed(user: boolean) { return user ? 1 : 0; }';

describe('Vitest coverage ratchet', { concurrent: false, timeout: 3 * runTimeout }, () => {
  it('writes the literal glob and starting thresholds from the preset', async () => {
    expect(readFileSync(config, 'utf8')).toContain(`'${CRITICAL_GLOBS}':`);
    expect(await thresholds()).toEqual({
      ...CRITICAL_THRESHOLDS,
      autoUpdate: expect.any(Function),
      lines: 0,
      functions: 0,
      statements: 0,
      branches: 0,
    });
  });

  it('E1 saves global and critical floors at full coverage', async () => {
    writeSource(
      'auth',
      critical,
      'expect(checks.allowed(true)).toBe(1); expect(checks.allowed(false)).toBe(0);',
    );
    const { status, output } = coverage();
    expect(status, output).toBe(0);
    expect(await thresholds()).toMatchObject({ ...capped, [CRITICAL_GLOBS]: capped });
  });

  it('E2 caps 95% at 90 and leaves the second run byte-identical', async () => {
    write95Percent();
    const first = coverage();
    expect(first.status, first.output).toBe(0);
    const summary = JSON.parse(
      readFileSync(join(project, 'coverage/coverage-summary.json'), 'utf8'),
    );
    expect(summary.total.functions.pct).toBe(95);
    expect(await thresholds()).toMatchObject(capped);
    const saved = readFileSync(config);
    const second = coverage();
    expect(second.status, second.output).toBe(0);
    expect(readFileSync(config)).toEqual(saved);
  });

  it('E3 preserves manually set floors above the cap', async () => {
    write95Percent();
    writeFileSync(config, readFileSync(config, 'utf8').replace(/: 0,/g, ': 94,'));
    const { status, output } = coverage();
    expect(status, output).toBe(0);
    expect(await thresholds()).toMatchObject({
      lines: 94,
      functions: 94,
      statements: 94,
      branches: 94,
    });
  });

  it('E4 rejects 50% critical branches with a threshold error', () => {
    writeSource('auth', critical, 'expect(checks.allowed(true)).toBe(1);');
    const { status, output } = coverage();
    expect(status, output).toBeGreaterThan(0);
    expect(output).toMatch(/branches.*50%.*threshold.*85%/i);
    expect(output).not.toContain('TypeError');
  });
});
