// `iniciar`, `informe` y `hook-agente`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { adoptado, crearRepo, conDependencyCruiser, codigo } from './repo.mjs';

const usa = (m) => `import { ${m} } from './${m}';\n`;

test('iniciar crea la configuración y las líneas base con lo de hoy, sin pisar nada', () => {
  const repo = crearRepo();
  conDependencyCruiser(repo);
  repo.escribir('grande.ts', codigo(1001));
  repo.escribir('a.ts', usa('b') + 'export const a = () => b;\n');
  repo.escribir('b.ts', usa('a') + 'export const b = () => a;\n');
  const primero = repo.correr('iniciar');
  assert.equal(primero.codigo, 0, primero.error);
  const config = repo.json('arquitectura/config.json');
  assert.equal(config.limite, 1000);
  assert.equal(config.margen, 50);
  assert.deepEqual(config.paquetes, ['.']);
  assert.deepEqual(repo.json('arquitectura/linea-base.json'), { 'grande.ts': 1001 });
  assert.deepEqual(repo.json('arquitectura/excepciones.json'), {});
  assert.equal(repo.json('arquitectura/ciclos/raiz.json').length, 1);

  repo.git('add', '-A');
  assert.equal(repo.intentar().codigo, 0);

  repo.escribir('grande.ts', codigo(2000));
  assert.equal(repo.correr('iniciar').salida, '');
  assert.deepEqual(repo.json('arquitectura/linea-base.json'), { 'grande.ts': 1001 });
});

test('iniciar en un monorepo toma como paquetes las carpetas con package.json y código', () => {
  const repo = crearRepo();
  for (const ruta of ['package.json', 'apps/web/package.json', 'packages/vacio/package.json']) {
    repo.escribir(ruta, '{}');
  }
  repo.escribir('apps/web/a.ts', 'export const a = 1;\n');
  repo.correr('iniciar');
  assert.deepEqual(repo.json('arquitectura/config.json').paquetes, ['apps/web']);
});

test('informe lista archivos sobre el límite, ciclos y excepciones vencidas', () => {
  const repo = adoptado(undefined, {
    'g.ts': codigo(20),
    'a.ts': usa('b') + 'export const a = () => b;\n',
    'b.ts': usa('a') + 'export const b = () => a;\n',
    'arquitectura/excepciones.json': JSON.stringify({
      'g.ts': { hasta: 30, motivo: 'tabla', revisar: '2020-01-01' },
    }),
  });
  conDependencyCruiser(repo);
  const { codigo: salida, salida: texto, error } = repo.correr('informe');
  assert.equal(salida, 0, error);
  assert.match(texto, /Archivos sobre 10 líneas \(1\)\n {2}20 {2}g\.ts/);
  assert.match(texto, /Ciclos y capas \(1\)\n {2}a\.ts → b\.ts → a\.ts/);
  assert.match(texto, /Excepciones vencidas \(1\)\n {2}g\.ts: revisar desde 2020-01-01 \(tabla\)/);
});

const evento = (repo, ruta) =>
  JSON.stringify({ cwd: repo.dir, tool_input: { file_path: repo.ruta(ruta) } });

test('hook-agente: al guardar, el agente recibe el mismo mensaje que en el commit', () => {
  const repo = adoptado();
  repo.escribir('g.ts', codigo(11));
  const alGuardar = repo.correr('hook-agente', evento(repo, 'g.ts'));
  repo.git('add', 'g.ts');
  assert.equal(alGuardar.codigo, 2);
  const sinAvisos = repo.verificar().error.replace(/^ {2}! .*\n/gm, '');
  assert.equal(alGuardar.error, sinAvisos);
});

test('hook-agente: respeta la marca, el renombre preparado y lo que no creció', () => {
  const repo = adoptado(undefined, { 'g.ts': codigo(40) }, { 'g.ts': 40 });
  repo.escribir('g.ts', codigo(43));
  assert.equal(repo.correr('hook-agente', evento(repo, 'g.ts')).codigo, 0);
  repo.git('mv', '-f', 'g.ts', 'h.ts');
  assert.equal(repo.correr('hook-agente', evento(repo, 'h.ts')).codigo, 0);
  repo.escribir('h.ts', codigo(44));
  assert.equal(repo.correr('hook-agente', evento(repo, 'h.ts')).codigo, 2);
});

test('hook-agente: en silencio si está permitido, excluido, fuera del repo o algo falla', () => {
  const repo = adoptado();
  repo.escribir('corto.ts', codigo(10));
  repo.escribir('largo.test.ts', codigo(40));
  repo.escribir('.gitignore', 'ignorado.ts\n');
  repo.escribir('ignorado.ts', codigo(40));
  const fuera = crearRepo({ git: false });
  fuera.escribir('g.ts', codigo(40));
  const silencio = { codigo: 0, salida: '', error: '' };
  for (const entrada of [
    evento(repo, 'corto.ts'),
    evento(repo, 'largo.test.ts'),
    evento(repo, 'ignorado.ts'),
    evento(repo, 'no-existe.ts'),
    evento(fuera, 'g.ts'),
    'esto no es JSON',
    '{}',
  ]) {
    assert.deepEqual(repo.correr('hook-agente', entrada), silencio, entrada);
  }
  repo.escribir('arquitectura/config.json', '{ roto');
  repo.escribir('g.ts', codigo(40));
  assert.deepEqual(repo.correr('hook-agente', evento(repo, 'g.ts')), silencio);
});

test('un comando desconocido muestra el uso y no falla', () => {
  const repo = crearRepo();
  const { codigo: salida, salida: texto } = repo.correr('nada');
  assert.equal(salida, 0);
  assert.match(texto, /iniciar\|verificar\|informe\|hook-agente/);
});
