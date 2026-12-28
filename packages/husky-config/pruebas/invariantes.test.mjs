// Las tres invariantes del diseño.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { adoptado, cliSuelto, crearRepo, codigo } from './repo.mjs';

const BASE = 'arquitectura/linea-base.json';
const marcas = (repo) => JSON.parse(repo.git('show', `HEAD:${BASE}`));

function subir(repo, lineas) {
  repo.preparar('g.ts', codigo(lineas));
  return repo.intentar().codigo;
}

test('invariante 1: tras achicar, volver a crecer no recupera la marca vieja', () => {
  const repo = adoptado(undefined, { 'g.ts': codigo(40) }, { 'g.ts': 40 });
  assert.equal(subir(repo, 25), 0);
  assert.equal(subir(repo, 40), 1);
  assert.equal(subir(repo, 29), 1);
  assert.equal(subir(repo, 28), 0);
});

test('invariante 1: crecer de a poco no pasa de la marca más el margen', () => {
  const repo = adoptado(undefined, { 'g.ts': codigo(40) });
  const resultados = [41, 42, 43, 44, 45].map((n) => subir(repo, n));
  assert.deepEqual(resultados, [0, 0, 0, 1, 1]);
  assert.deepEqual(marcas(repo), { 'g.ts': 40 });
});

test('invariante 1: enmendar tampoco sube la marca', () => {
  const repo = adoptado(undefined, { 'g.ts': codigo(40) }, { 'g.ts': 40 });
  assert.equal(subir(repo, 43), 0);
  repo.preparar('g.ts', codigo(44));
  assert.equal(repo.verificar().codigo, 1);
});

test('invariante 1: subir la marca a mano no sirve', () => {
  const repo = adoptado(undefined, { 'g.ts': codigo(40) }, { 'g.ts': 40 });
  repo.preparar(BASE, JSON.stringify({ 'g.ts': 999, 'nuevo.ts': 999 }));
  repo.preparar('g.ts', codigo(44));
  repo.preparar('nuevo.ts', codigo(11));
  const { codigo: salida, error } = repo.verificar();
  assert.equal(salida, 1);
  assert.match(error, /g\.ts mide 44 .* permiten 43/);
  assert.match(error, /nuevo\.ts mide 11 .* permiten 10/);
});

test('invariante 1: una marca subida a mano en un commit aparte se devuelve', () => {
  const repo = adoptado(undefined, { 'g.ts': codigo(40), 'h.ts': codigo(20) }, { 'g.ts': 40 });
  repo.preparar(BASE, JSON.stringify({ 'g.ts': 999, 'h.ts': 999, 'corto.ts': 999 }));
  assert.equal(repo.intentar().codigo, 0);
  assert.deepEqual(marcas(repo), { 'g.ts': 40, 'h.ts': 20 });
  assert.equal(subir(repo, 44), 1);
});

test('invariante 1: borrar la línea base no reinicia las marcas', () => {
  const repo = adoptado(undefined, { 'g.ts': codigo(40) }, { 'g.ts': 30 });
  repo.git('rm', '-q', BASE);
  assert.equal(repo.intentar().codigo, 0);
  assert.deepEqual(marcas(repo), { 'g.ts': 30 });
});

test('invariante 1: quitar una marca a mano no la reinicia', () => {
  const repo = adoptado(undefined, { 'g.ts': codigo(43) }, { 'g.ts': 40 });
  repo.preparar(BASE, '{}');
  assert.equal(repo.intentar().codigo, 0);
  assert.deepEqual(marcas(repo), { 'g.ts': 40 });
  assert.equal(subir(repo, 44), 1);
});

test('invariante 2: una configuración rota avisa y deja pasar', () => {
  const repo = adoptado(undefined, {});
  repo.preparar('arquitectura/config.json', '{ esto no');
  repo.preparar('g.ts', codigo(40));
  const { codigo: salida, error } = repo.verificar();
  assert.equal(salida, 0);
  assert.match(error, /lo dejo pasar.*config\.json no es JSON válido/);
});

test('invariante 2: una línea base rota avisa y deja pasar', () => {
  const repo = adoptado(undefined, {});
  repo.preparar(BASE, '<<<<<<< HEAD');
  repo.preparar('g.ts', codigo(40));
  const { codigo: salida, error } = repo.verificar();
  assert.equal(salida, 0);
  assert.match(error, /no pude revisar el tamaño/);
});

test('invariante 2: sin git, avisa y deja pasar', () => {
  const repo = crearRepo({ git: false, config: { limite: 1 } });
  const { codigo: salida, error } = repo.verificar();
  assert.equal(salida, 0);
  assert.match(error, /lo dejo pasar/);
});

test('invariante 2: sin dependency-cruiser, avisa, deja pasar y sigue midiendo tamaño', () => {
  const repo = adoptado(undefined, {});
  const cli = cliSuelto();
  repo.preparar('a.ts', codigo(2));
  const pasa = repo.correr('verificar', '', cli);
  assert.equal(pasa.codigo, 0);
  assert.match(pasa.error, /sin dependency-cruiser instalado/);
  repo.preparar('g.ts', codigo(40));
  assert.equal(repo.correr('verificar', '', cli).codigo, 1);
});

test('sin configuración, el proyecto no adoptó esto: salida 0 en silencio', () => {
  const repo = crearRepo();
  repo.preparar('g.ts', codigo(5000));
  assert.deepEqual(repo.verificar(), { codigo: 0, salida: '', error: '' });
});

test('invariante 3: se revisa lo preparado aunque el disco sea distinto', () => {
  const repo = adoptado();
  repo.preparar('a.ts', codigo(11));
  repo.escribir('a.ts', codigo(2));
  assert.equal(repo.verificar().codigo, 1);
  repo.preparar('a.ts', codigo(2));
  repo.escribir('a.ts', codigo(40));
  assert.equal(repo.verificar().codigo, 0);
});

test('invariante 3: una excepción sin preparar no cuenta', () => {
  const repo = adoptado(undefined, { 'arquitectura/excepciones.json': '{}' });
  repo.escribir(
    'arquitectura/excepciones.json',
    JSON.stringify({ 'a.ts': { hasta: 30, motivo: 'm', revisar: '2999-01-01' } }),
  );
  repo.preparar('a.ts', codigo(11));
  assert.equal(repo.verificar().codigo, 1);
});

test('la marca que baja no arrastra al commit cambios sin preparar de la línea base', () => {
  const repo = adoptado(undefined, { 'g.ts': codigo(40) }, { 'g.ts': 40, 'otro.ts': 90 });
  repo.escribir(BASE, JSON.stringify({ 'g.ts': 40, 'otro.ts': 90, 'borrador.ts': 70 }));
  repo.preparar('g.ts', codigo(20));
  const { codigo: salida, error } = repo.intentar();
  assert.equal(salida, 0);
  assert.match(error, /cambios sin preparar/);
  assert.deepEqual(marcas(repo), { 'g.ts': 20, 'otro.ts': 90 });
  assert.deepEqual(repo.json(BASE), { 'g.ts': 20, 'otro.ts': 90, 'borrador.ts': 70 });
});

function ramas() {
  const repo = adoptado(undefined, { 'g.ts': codigo(40) }, { 'g.ts': 40 });
  repo.git('checkout', '-q', '-b', 'otra');
  repo.preparar('g.ts', codigo(30));
  repo.preparar('grande.ts', codigo(90));
  repo.preparar(BASE, JSON.stringify({ 'g.ts': 30 }, null, 2) + '\n');
  repo.git('commit', '-q', '--no-verify', '-m', 'otra');
  repo.git('checkout', '-q', 'main');
  repo.preparar(BASE, JSON.stringify({ 'g.ts': 35 }, null, 2) + '\n');
  repo.git('commit', '-q', '--no-verify', '-m', 'main');
  return repo;
}

test('unir ramas: gana la marca menor y no se frena por lo que trae la otra', () => {
  const repo = ramas();
  assert.throws(() => repo.git('merge', '-q', 'otra'));
  repo.preparar(BASE, JSON.stringify({ 'g.ts': 35 }));
  const { codigo: salida, error } = repo.intentar('merge');
  assert.equal(salida, 0);
  assert.match(error, /merge en curso: no reviso tamaño ni ciclos/);
  assert.deepEqual(marcas(repo), { 'g.ts': 30 });
});
