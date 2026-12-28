// El paso del hook `pre-commit`, con `sh -e` (como lo corre husky) y commits reales.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, chmodSync, mkdirSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { adoptado, crearRepo, codigo, entorno, paquete, CLI } from './repo.mjs';

const HOOK = join(paquete, 'hooks', 'pre-commit.sh');

/** `lint-staged` falso en `node_modules/.bin`; el medidor, el real si `conBinario`. */
function instalar(repo, { conBinario = true } = {}) {
  repo.escribir('.gitignore', 'node_modules\n');
  repo.escribir('package.json', '{}');
  repo.escribir('node_modules/.bin/lint-staged', '#!/bin/sh\nexit 0\n');
  chmodSync(repo.ruta('node_modules/.bin/lint-staged'), 0o755);
  if (conBinario) symlinkSync(CLI, repo.ruta('node_modules/.bin/devground-arquitectura'));
  mkdirSync(repo.ruta('.git/hooks-prueba'), { recursive: true });
  copyFileSync(HOOK, repo.ruta('.git/hooks-prueba/real.sh'));
  repo.escribir(
    '.git/hooks-prueba/pre-commit',
    '#!/bin/sh\nexec sh -e "$(dirname "$0")/real.sh"\n',
  );
  chmodSync(repo.ruta('.git/hooks-prueba/pre-commit'), 0o755);
  repo.git('config', 'core.hooksPath', '.git/hooks-prueba');
}

function commit(repo, ...args) {
  const r = spawnSync('git', ['commit', '-q', '-m', 'x', ...args], {
    cwd: repo.dir,
    env: { ...entorno, npm_config_offline: 'true' },
    encoding: 'utf8',
  });
  return { codigo: r.status, texto: `${r.stdout}${r.stderr}` };
}

test('un commit real con un archivo enorme se detiene con una línea de ayuda', () => {
  const repo = adoptado();
  instalar(repo);
  repo.preparar('g.ts', codigo(11));
  const { codigo: salida, texto } = commit(repo);
  assert.equal(salida, 1);
  assert.match(texto, /g\.ts mide 11/);
  assert.match(texto, /Commit detenido: arriba dice qué rompe la arquitectura/);
});

test('un commit real que achica guarda la marca nueva, también con commit -a', () => {
  const repo = adoptado(undefined, { 'g.ts': codigo(40) }, { 'g.ts': 40 });
  instalar(repo);
  repo.commit('herramientas');
  repo.escribir('g.ts', codigo(20));
  const { codigo: salida, texto } = commit(repo, '-a');
  assert.equal(salida, 0, texto);
  assert.match(repo.git('show', 'HEAD:arquitectura/linea-base.json'), /"g\.ts": 20/);
  assert.equal(repo.git('status', '--porcelain'), '');
});

test('si falta el binario, avisa y deja pasar', () => {
  const repo = adoptado();
  instalar(repo, { conBinario: false });
  repo.preparar('g.ts', codigo(11));
  const { codigo: salida, texto } = commit(repo);
  assert.equal(salida, 0, texto);
  assert.match(texto, /devground-arquitectura no pudo correr/);
});

test('si el medidor muere con otra salida, avisa y deja pasar', () => {
  const repo = adoptado();
  instalar(repo, { conBinario: false });
  repo.escribir(
    'node_modules/.bin/devground-arquitectura',
    '#!/bin/sh\n[ "$1" = "--version" ] && exit 0\nexit 134\n',
  );
  chmodSync(repo.ruta('node_modules/.bin/devground-arquitectura'), 0o755);
  repo.preparar('g.ts', codigo(11));
  const { codigo: salida, texto } = commit(repo);
  assert.equal(salida, 0, texto);
  assert.match(texto, /no pudo correr/);
});

test('sin node en el PATH, avisa y deja pasar', () => {
  const repo = adoptado();
  repo.escribir('bin/npx', '#!/bin/sh\nexit 0\n');
  chmodSync(repo.ruta('bin/npx'), 0o755);
  const r = spawnSync('/bin/sh', ['-e', HOOK], {
    cwd: repo.dir,
    env: { PATH: `${repo.ruta('bin')}:/usr/bin:/bin` },
    encoding: 'utf8',
  });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /no pudo correr/);
});

test('un proyecto que no adoptó esto no ve ningún mensaje de arquitectura', () => {
  const repo = crearRepo();
  instalar(repo);
  repo.preparar('g.ts', codigo(5000));
  const { codigo: salida, texto } = commit(repo);
  assert.equal(salida, 0, texto);
  assert.doesNotMatch(texto, /arquitectura/);
});
