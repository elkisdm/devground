// Ciclos y capas con el dependency-cruiser real en repos temporales.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { adoptado, conDependencyCruiser } from './repo.mjs';

const require = createRequire(import.meta.url);
const usa = (modulo, nombre) => `import { ${nombre} } from './${modulo}';\n`;
const define = (nombre, ...usados) => `export const ${nombre} = () => [${usados.join(', ')}];\n`;
const CICLOS = 'arquitectura/ciclos/raiz.json';

function proyecto(archivos = {}, config = { limite: 1000, margen: 50 }) {
  const repo = adoptado(config, archivos);
  conDependencyCruiser(repo);
  repo.escribir(CICLOS, '[]');
  repo.commit();
  return repo;
}

function ciclo(repo, carpeta = '') {
  repo.preparar(`${carpeta}a.ts`, usa('b', 'b') + define('a', 'b'));
  repo.preparar(`${carpeta}b.ts`, usa('c', 'c') + define('b', 'c'));
  repo.preparar(`${carpeta}c.ts`, usa('a', 'a') + define('c', 'a'));
}

test('un ciclo nuevo no entra y se muestra completo, una sola vez y en pocas líneas', () => {
  const repo = proyecto();
  ciclo(repo);
  const { codigo, error } = repo.verificar();
  assert.equal(codigo, 1, error);
  const lineas = error.trim().split('\n');
  assert.equal(lineas.filter((l) => l.startsWith('✖')).length, 1, error);
  assert.ok(lineas.length < 6);
  assert.match(lineas[0], /Ciclo nuevo: (\w)\.ts → \w\.ts → \w\.ts → \1\.ts/);
  assert.match(error, /CWE-1047/);
  assert.match(error, /módulo aparte/);
});

test('los ciclos que ya existían no frenan nada, y al arreglarlos salen de la línea base', () => {
  const repo = adoptado({ limite: 1000, margen: 50 });
  conDependencyCruiser(repo);
  ciclo(repo);
  assert.equal(repo.intentar().codigo, 0);
  assert.equal(repo.json(CICLOS).length, 1);

  repo.preparar('a.ts', usa('b', 'b') + define('a', 'b') + 'export const x = 1;\n');
  assert.equal(repo.intentar().codigo, 0);
  assert.equal(repo.json(CICLOS).length, 1);

  repo.preparar('c.ts', define('c'));
  assert.equal(repo.intentar().codigo, 0);
  assert.deepEqual(JSON.parse(repo.git('show', `HEAD:${CICLOS}`)), []);

  repo.preparar('c.ts', usa('a', 'a') + define('c', 'a'));
  assert.equal(repo.verificar().codigo, 1);
});

test('borrar la línea base de ciclos no permite uno nuevo', () => {
  const repo = proyecto();
  repo.git('rm', '-q', CICLOS);
  ciclo(repo);
  assert.equal(repo.verificar().codigo, 1);
});

test('un ciclo que solo existe por tipos no cuenta', () => {
  const repo = proyecto();
  repo.preparar('a.ts', "import type { B } from './b';\nexport type A = { b?: B };\n");
  repo.preparar('b.ts', "import type { A } from './a';\nexport type B = { a?: A };\n");
  const { codigo, error } = repo.verificar();
  assert.equal(codigo, 0, error);
  assert.equal(error, '');
});

test('invariante 3: el ciclo se busca en lo preparado, no en lo que hay en disco', () => {
  const repo = proyecto({ 'a.ts': define('a'), 'b.ts': define('b') });
  repo.preparar('a.ts', usa('b', 'b') + define('a', 'b'));
  repo.preparar('b.ts', usa('a', 'a') + define('b', 'a'));
  repo.escribir('b.ts', define('b'));
  assert.equal(repo.verificar().codigo, 1);
  assert.ok(repo.existe('node_modules/dependency-cruiser/package.json'));

  repo.preparar('b.ts', define('b'));
  repo.escribir('b.ts', usa('a', 'a') + define('b', 'a'));
  assert.equal(repo.verificar().codigo, 0);
});

test('solo se revisan los paquetes tocados, y cada ciclo lleva su carpeta', () => {
  const repo = proyecto({}, { paquetes: ['apps/web', 'apps/api'] });
  for (const paquete of ['apps/web', 'apps/api']) {
    repo.preparar(`${paquete}/package.json`, '{}');
    repo.preparar(`arquitectura/ciclos/${paquete}.json`, '[]');
  }
  ciclo(repo, 'apps/api/');
  repo.commit();
  repo.preparar('apps/web/x.ts', define('x'));
  assert.equal(repo.verificar().codigo, 0);
  ciclo(repo, 'apps/web/');
  const { codigo, error } = repo.verificar();
  assert.equal(codigo, 1, error);
  assert.match(error, /apps\/web\/\w\.ts → apps\/web/);
  assert.doesNotMatch(error, /apps\/api/);
});

test('las capas que declara el proyecto también bloquean lo nuevo', () => {
  const repo = proyecto();
  repo.preparar(
    '.dependency-cruiser.cjs',
    "module.exports = { forbidden: [{ name: 'ui-sin-base', severity: 'error', from: { path: '^ui' }, to: { path: '^base' } }] };\n",
  );
  repo.commit();
  repo.preparar('base.ts', define('base'));
  repo.preparar('ui.ts', usa('base', 'base') + define('ui', 'base'));
  const { codigo, error } = repo.verificar();
  assert.equal(codigo, 1, error);
  assert.match(error, /Regla «ui-sin-base» rota: ui\.ts → base\.ts/);
  assert.match(error, /CWE-1054/);
});

test('invariante 2: un dependency-cruiser que falla avisa y deja pasar', () => {
  const repo = proyecto();
  repo.preparar('.dependency-cruiser.cjs', 'module.exports = {{{\n');
  repo.preparar('a.ts', define('a'));
  const { codigo, error } = repo.verificar();
  assert.equal(codigo, 0);
  assert.match(error, /no pude revisar ciclos en la raíz/);
});

test('si la búsqueda pasa del límite de tiempo, avisa y deja pasar', async () => {
  const { revisarCiclos } = require('../arquitectura/revisar-ciclos.js');
  const repo = proyecto();
  ciclo(repo);
  const avisos = [];
  const config = { paquetes: ['.'] };
  const resultado = await revisarCiclos(repo.dir, config, (m) => avisos.push(m), 1);
  assert.deepEqual(resultado.violaciones, []);
  assert.match(avisos.join(), /tardó demasiado/);
});

test('un paquete de 1.300 módulos se revisa en menos de 5 segundos', () => {
  const repo = proyecto();
  for (let i = 0; i < 1300; i++) {
    const siguiente =
      i < 1299 ? usa(`m${i + 1}`, `m${i + 1}`) + define(`m${i}`, `m${i + 1}`) : define(`m${i}`);
    repo.escribir(`src/m${i}.ts`, siguiente);
  }
  repo.commit();
  repo.preparar('src/m0.ts', usa('m1', 'm1') + define('m0', 'm1') + 'export const x = 1;\n');
  const inicio = performance.now();
  const { codigo, error } = repo.verificar();
  assert.equal(codigo, 0, error);
  assert.ok(performance.now() - inicio < 5000);
});

test('sin dependency-cruiser en el proyecto, usa el instalado junto al comando', () => {
  const repo = adoptado();
  repo.escribir('uno.ts', 'export const uno = 1;\n');
  repo.correr('iniciar');
  repo.commit();
  repo.preparar('a.ts', "import { b } from './b';\nexport const a = () => b;\n");
  repo.preparar('b.ts', "import { a } from './a';\nexport const b = () => a;\n");
  assert.equal(repo.existe('node_modules'), false);
  const { codigo: salida, error } = repo.verificar();
  assert.equal(salida, 1);
  assert.match(error, /Ciclo nuevo: (a|b)\.ts/);
});
