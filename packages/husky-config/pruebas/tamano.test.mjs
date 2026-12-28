// Criterios de aceptación y escenarios de tamaño (docs/specs/trinquete-arquitectura.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { adoptado, crearRepo, codigo } from './repo.mjs';

const BASE = 'arquitectura/linea-base.json';

test('un archivo nuevo de 1.001 líneas no entra; uno de 1.000, sí', () => {
  const repo = adoptado({});
  repo.preparar('a.ts', codigo(1000));
  assert.equal(repo.verificar().codigo, 0);
  repo.preparar('a.ts', codigo(1001));
  const { codigo: salida, error } = repo.verificar();
  assert.equal(salida, 1);
  assert.match(error, /a\.ts mide 1001 líneas de código y se permiten 1000/);
});

test('el mensaje dice qué pasó, el límite, la fuente y qué hacer en menos de seis líneas', () => {
  const repo = adoptado();
  repo.preparar('a.ts', codigo(11));
  const lineas = repo.verificar().error.trim().split('\n');
  assert.ok(lineas.length < 6, lineas.join('\n'));
  const texto = lineas.join('\n');
  assert.match(texto, /a\.ts mide 11 .* permiten 10/);
  assert.match(texto, /CWE-1080.*ISO\/IEC 5055/);
  assert.match(texto, /otro archivo, por responsabilidad; no partas solo por el número/);
  assert.match(texto, /persona.*arquitectura\/excepciones\.json/);
});

test('comentarios y líneas en blanco no suman para el límite', () => {
  const repo = adoptado();
  repo.preparar('a.ts', codigo(10) + '\n// nota\n\n/* bloque\n */\n');
  assert.equal(repo.verificar().codigo, 0);
});

test('con marca 5.798 acepta 5.848 y rechaza 5.849', () => {
  const repo = adoptado({}, { 'g.ts': codigo(5798) }, { 'g.ts': 5798 });
  repo.preparar('g.ts', codigo(5849));
  const rechazo = repo.verificar();
  assert.equal(rechazo.codigo, 1);
  assert.match(rechazo.error, /5849 .* se permiten 5848 \(marca 5798 más el margen\)/);
  repo.preparar('g.ts', codigo(5848));
  assert.equal(repo.verificar().codigo, 0);
  assert.deepEqual(repo.enIndice(BASE), { 'g.ts': 5798 });
});

test('al bajar a 3.000 la marca baja, va en el commit y no vuelve a subir', () => {
  const repo = adoptado({}, { 'g.ts': codigo(5798) }, { 'g.ts': 5798 });
  repo.preparar('g.ts', codigo(3000));
  assert.equal(repo.intentar().codigo, 0);
  assert.deepEqual(JSON.parse(repo.git('show', `HEAD:${BASE}`)), { 'g.ts': 3000 });
  assert.equal(repo.git('status', '--porcelain'), '');
  repo.preparar('g.ts', codigo(3051));
  assert.equal(repo.verificar().codigo, 1);
});

test('la marca desaparece al llegar al límite, y desde ahí rige el límite', () => {
  const repo = adoptado(undefined, { 'g.ts': codigo(20) }, { 'g.ts': 20 });
  repo.preparar('g.ts', codigo(10));
  repo.intentar();
  assert.deepEqual(repo.json(BASE), {});
  repo.preparar('g.ts', codigo(11));
  assert.equal(repo.verificar().codigo, 1);
});

test('sobre el límite y sin marca, se permite lo de HEAD más el margen y queda anotado', () => {
  const repo = adoptado(undefined, { 'g.ts': codigo(20) });
  repo.preparar('g.ts', codigo(23));
  assert.equal(repo.intentar().codigo, 0);
  assert.deepEqual(repo.json(BASE), { 'g.ts': 20 });
});

test('achicar o tocar sin agrandar siempre pasa, aunque esté sobre lo permitido', () => {
  const repo = adoptado(undefined, { 'g.ts': codigo(40) }, { 'g.ts': 20 });
  repo.preparar('g.ts', codigo(40, 'otro'));
  assert.equal(repo.verificar().codigo, 0);
  repo.preparar('g.ts', codigo(30));
  assert.equal(repo.verificar().codigo, 0);
  assert.deepEqual(repo.enIndice(BASE), { 'g.ts': 20 });
});

test('renombrar un archivo grande conserva su marca', () => {
  const repo = adoptado(undefined, { 'viejo.ts': codigo(40) }, { 'viejo.ts': 40 });
  repo.git('mv', 'viejo.ts', 'nuevo.ts');
  repo.preparar('nuevo.ts', codigo(43));
  assert.equal(repo.intentar().codigo, 0);
  assert.deepEqual(repo.json(BASE), { 'nuevo.ts': 40 });
  repo.preparar('nuevo.ts', codigo(44));
  assert.equal(repo.verificar().codigo, 1);
});

test('partir uno de 4.000 en ocho de 500 pasa sin pedir nada y limpia su marca', () => {
  const repo = adoptado({}, { 'g.ts': codigo(4000) }, { 'g.ts': 4000 });
  repo.git('rm', '-q', 'g.ts');
  for (let i = 0; i < 8; i++) repo.preparar(`parte${i}.ts`, codigo(500, `p${i}_`));
  const { codigo: salida, error } = repo.verificar();
  assert.equal(salida, 0);
  assert.doesNotMatch(error, /✖/);
  assert.deepEqual(repo.enIndice(BASE), {});
});

test('una excepción con motivo y fecha permite hasta su tope', () => {
  const repo = adoptado(undefined, {});
  repo.preparar(
    'arquitectura/excepciones.json',
    JSON.stringify({ 'g.ts': { hasta: 30, motivo: 'tabla', revisar: '2999-01-01' } }),
  );
  repo.preparar('g.ts', codigo(30));
  assert.equal(repo.verificar().codigo, 0);
  repo.preparar('g.ts', codigo(31));
  assert.equal(repo.verificar().codigo, 1);
});

test('una excepción vencida avisa y no bloquea', () => {
  const repo = adoptado(undefined, {});
  repo.preparar(
    'arquitectura/excepciones.json',
    JSON.stringify({ 'g.ts': { hasta: 30, motivo: 'tabla', revisar: '2020-01-01' } }),
  );
  repo.preparar('g.ts', codigo(25));
  const { codigo: salida, error } = repo.verificar();
  assert.equal(salida, 0);
  assert.match(error, /La excepción de g\.ts venció el 2020-01-01/);
});

test('una excepción sin motivo o sin fecha no cuenta', () => {
  const repo = adoptado(undefined, {});
  repo.preparar('arquitectura/excepciones.json', JSON.stringify({ 'g.ts': { hasta: 30 } }));
  repo.preparar('g.ts', codigo(25));
  const { codigo: salida, error } = repo.verificar();
  assert.equal(salida, 1);
  assert.match(error, /no cuenta/);
});

test('sin línea base se crea con lo de hoy y el primer commit pasa', () => {
  const repo = crearRepo({ config: { limite: 10, margen: 3 } });
  repo.preparar('arquitectura/config.json', repo.leer('arquitectura/config.json'));
  repo.preparar('g.ts', codigo(50));
  assert.equal(repo.intentar().codigo, 0);
  assert.deepEqual(JSON.parse(repo.git('show', `HEAD:${BASE}`)), { 'g.ts': 50 });
});

test('adopción: con la línea base recién creada, el primer commit pasa', () => {
  const repo = crearRepo({ config: { limite: 10, margen: 3 } });
  repo.escribir('g.ts', codigo(50));
  repo.escribir(BASE, JSON.stringify({ 'g.ts': 50 }));
  repo.git('add', '-A');
  assert.equal(repo.verificar().codigo, 0);
});

test('lo excluido (pruebas, migraciones, generado) no cuenta', () => {
  const repo = adoptado();
  for (const ruta of ['a.test.ts', 'src/migrations/1.ts', 'x.generated.ts', 'notas.md']) {
    repo.preparar(ruta, codigo(40));
  }
  assert.equal(repo.verificar().codigo, 0);
});

test('rutas con espacios, paréntesis, corchetes y tildes', () => {
  const ruta = 'app (panel)/[id]/página de ñandú.tsx';
  const repo = adoptado(undefined, { [ruta]: codigo(20) }, { [ruta]: 20 });
  repo.preparar(ruta, codigo(24));
  const rechazo = repo.verificar();
  assert.equal(rechazo.codigo, 1);
  assert.ok(rechazo.error.includes(ruta), rechazo.error);
  repo.preparar(ruta, codigo(15));
  assert.equal(repo.intentar().codigo, 0);
  assert.deepEqual(repo.json(BASE), { [ruta]: 15 });
});

test('un repo sin commits también se revisa', () => {
  const repo = crearRepo({ config: { limite: 10 } });
  repo.escribir(BASE, '{}');
  repo.preparar('a.ts', codigo(5));
  assert.equal(repo.verificar().codigo, 0);
});

test('revisar un commit de 30 archivos tarda menos de 1 segundo', () => {
  const repo = adoptado({});
  for (let i = 0; i < 30; i++) repo.escribir(`src/m${i}.ts`, codigo(300));
  repo.git('add', '-A');
  const tiempos = [1, 2, 3].map(() => {
    const inicio = performance.now();
    assert.equal(repo.verificar().codigo, 0);
    return performance.now() - inicio;
  });
  assert.ok(Math.min(...tiempos) < 1000, tiempos.join(', '));
});
