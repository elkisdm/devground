// Reglas de ciclos: propios de cada paquete, aislados, por nudo y por grupo conocido.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { adoptado, crearRepo, conDependencyCruiser } from './repo.mjs';

const CICLOS = 'arquitectura/ciclos/raiz.json';
const CONFIG = { limite: 1000, margen: 50 };

/** Un módulo que importa a los demás, cada uno por su ruta relativa. */
function modulo(nombre, ...usados) {
  const imports = usados.map((u, i) => `import { m as m${i} } from '${u}';\n`).join('');
  return `${imports}export const m = () => ['${nombre}', ${usados.map((_, i) => `m${i}`)}];\n`;
}

/** `grafo` como `{ a: 'b c' }`: el módulo `a` importa `b` y `c`. */
function escribir(repo, grafo) {
  for (const [nombre, usa] of Object.entries(grafo)) {
    const usados = usa.split(' ').filter(Boolean);
    repo.preparar(`${nombre}.ts`, modulo(nombre, ...usados.map((u) => `./${u}`)));
  }
}

/** Proyecto cuya línea base son los ciclos de `grafo`. */
function conLineaBase(grafo) {
  const repo = adoptado(CONFIG);
  conDependencyCruiser(repo);
  escribir(repo, grafo);
  assert.equal(repo.intentar().codigo, 0);
  return repo;
}

const archivos = (repo) =>
  repo
    .json(CICLOS)
    .map((entrada) => [...entrada.ciclo].sort().join(' '))
    .sort();

const nuevos = (error) => error.split('\n').filter((linea) => linea.startsWith('✖'));

function monorepo(paquetes) {
  const repo = crearRepo();
  conDependencyCruiser(repo);
  for (const paquete of paquetes) repo.escribir(`${paquete}/package.json`, '{}');
  return repo;
}

function cicloEn(repo, paquete) {
  repo.preparar(`${paquete}/src/x.ts`, modulo('x', './y'));
  repo.preparar(`${paquete}/src/y.ts`, modulo('y', './x'));
}

test('un ciclo se informa solo en su paquete y con la ruta desde la raíz', () => {
  const repo = monorepo(['apps/a', 'packages/b']);
  repo.escribir('apps/a/i.ts', modulo('i', '../../packages/b/src/x'));
  repo.escribir('packages/b/src/x.ts', modulo('x'));
  repo.correr('iniciar');
  repo.commit();
  cicloEn(repo, 'packages/b');
  repo.preparar('apps/a/i.ts', modulo('i2', '../../packages/b/src/x'));
  const { codigo, error } = repo.verificar();
  assert.equal(codigo, 1, error);
  assert.equal(nuevos(error).length, 1, error);
  assert.match(error, /packages\/b\/src\/\w\.ts → packages\/b\/src\/\w\.ts/);
  assert.doesNotMatch(error, /\.\.\/|apps\/a/);
});

test('las líneas base guardadas solo traen lo propio, con rutas desde la raíz', () => {
  const repo = monorepo(['apps/a', 'packages/b']);
  repo.escribir('apps/a/i.ts', modulo('i', '../../packages/b/src/x'));
  cicloEn(repo, 'packages/b');
  repo.correr('iniciar');
  assert.deepEqual(repo.json('arquitectura/ciclos/apps/a.json'), []);
  const [entrada, ...resto] = repo.json('arquitectura/ciclos/packages/b.json');
  assert.equal(resto.length, 0);
  assert.deepEqual([...entrada.ciclo].sort(), ['packages/b/src/x.ts', 'packages/b/src/y.ts']);
});

test('un paquete que contiene a otro no informa los módulos del de adentro', () => {
  const repo = monorepo(['apps/a', 'apps/a/interno']);
  cicloEn(repo, 'apps/a/interno');
  repo.escribir('apps/a/i.ts', modulo('i', './interno/src/x'));
  repo.correr('iniciar');
  assert.deepEqual(repo.json('arquitectura/ciclos/apps/a.json'), []);
  assert.equal(repo.json('arquitectura/ciclos/apps/a/interno.json').length, 1);
});

/** `apps/a` tiene un tsconfig que dependency-cruiser no puede usar (TS18003). */
function conPaqueteRoto() {
  const repo = monorepo(['apps/a', 'apps/b', 'apps/c']);
  repo.escribir('apps/a/tsconfig.json', '{ "include": ["no-existe/**/*"] }');
  repo.escribir('apps/a/i.ts', modulo('i'));
  repo.escribir('apps/b/i.ts', modulo('i'));
  repo.escribir('apps/c/i.ts', modulo('i'));
  return repo;
}

test('iniciar: un paquete que falla no deja sin línea base a los demás', () => {
  const repo = conPaqueteRoto();
  const { codigo, error } = repo.correr('iniciar');
  assert.equal(codigo, 0);
  assert.match(error, /apps\/a: .*TS18003/s);
  assert.ok(!repo.existe('arquitectura/ciclos/apps/a.json'));
  assert.ok(repo.existe('arquitectura/ciclos/apps/b.json'), error);
  assert.ok(repo.existe('arquitectura/ciclos/apps/c.json'), error);
});

test('verificar e informe: el fallo de un paquete no apaga la revisión de los otros', () => {
  const repo = conPaqueteRoto();
  repo.correr('iniciar');
  repo.commit();
  repo.preparar('apps/a/i.ts', modulo('i2'));
  cicloEn(repo, 'apps/c');
  const revision = repo.verificar();
  assert.equal(revision.codigo, 1, revision.error);
  assert.match(revision.error, /no pude revisar ciclos en apps\/a/);
  assert.match(revision.error, /Ciclo nuevo: apps\/c\//);
  const informe = repo.correr('informe');
  assert.match(informe.error, /apps\/a/);
  assert.match(informe.salida, /Ciclos y capas \(1\)\n {2}apps\/c\//);
});

test('los ciclos nuevos que comparten archivos salen como uno solo, el más corto', () => {
  const repo = conLineaBase({ z: '' });
  escribir(repo, { a: 'b', b: 'a c', c: 'd', d: 'b', e: 'f', f: 'e' });
  const { codigo, error } = repo.verificar();
  assert.equal(codigo, 1, error);
  const lineas = nuevos(error);
  assert.equal(lineas.length, 2, error);
  assert.match(error, /Ciclo nuevo: (a\.ts → b\.ts → a\.ts|b\.ts → a\.ts → b\.ts)\n/);
  assert.doesNotMatch(error, /d\.ts/);
});

test('un ciclo nuevo entre archivos de un mismo grupo conocido pasa y queda guardado', () => {
  const repo = conLineaBase({ a: 'b', b: 'a c', c: 'b' });
  escribir(repo, { c: 'b a' });
  const { codigo, error } = repo.intentar();
  assert.equal(codigo, 0, error);
  assert.ok(archivos(repo).includes('a.ts b.ts c.ts'), archivos(repo).join(' | '));
});

test('al arreglar un ciclo, otro que aflora entre los mismos archivos pasa y se guarda', () => {
  const repo = conLineaBase({ a: 'b', b: 'a c', c: 'b' });
  escribir(repo, { a: 'b', b: 'c', c: 'a' });
  const { codigo, error } = repo.intentar();
  assert.equal(codigo, 0, error);
  assert.deepEqual(archivos(repo), ['a.ts b.ts c.ts']);
  escribir(repo, { c: 'a b' });
  assert.equal(repo.intentar().codigo, 0);
});

test('un ciclo que suma un archivo ajeno al grupo se frena y no entra a la línea base', () => {
  const repo = conLineaBase({ a: 'b', b: 'a', d: '' });
  const antes = repo.leer(CICLOS);
  escribir(repo, { b: 'a d', d: 'a' });
  const { codigo, error } = repo.verificar();
  assert.equal(codigo, 1, error);
  assert.match(error, /d\.ts/);
  assert.equal(repo.leer(CICLOS), antes);
});

test('unir dos grupos conocidos es un ciclo nuevo', () => {
  const repo = conLineaBase({ a: 'b', b: 'a', c: 'd', d: 'c' });
  escribir(repo, { b: 'a c', d: 'c a' });
  assert.equal(repo.verificar().codigo, 1);
});

test('lo que se arregla sale de la línea base y deja de ser conocido', () => {
  const repo = conLineaBase({ a: 'b', b: 'a c', c: 'b' });
  escribir(repo, { b: 'a', c: '' });
  assert.equal(repo.intentar().codigo, 0);
  assert.deepEqual(archivos(repo), ['a.ts b.ts']);
  escribir(repo, { b: 'a c', c: 'b' });
  assert.equal(repo.verificar().codigo, 1);
});
