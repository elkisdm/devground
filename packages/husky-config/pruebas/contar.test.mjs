import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { contarLineas } = createRequire(import.meta.url)('../arquitectura/contar.js');
const contar = (...lineas) => contarLineas(lineas.join('\n'));

test('ni las líneas en blanco ni los comentarios de línea suman', () => {
  assert.equal(contar('', '   ', '// uno', '  // dos', 'const a = 1;', ''), 1);
});

test('los bloques y los JSDoc no suman', () => {
  assert.equal(
    contar('/**', ' * doc', '', ' */', 'const a = 1;', '/* corto */', '/*', 'x', '*/'),
    1,
  );
});

test('un comentario JSX que ocupa la línea no suma, en una o varias líneas', () => {
  assert.equal(contar('  {/* título */}', '  {/*', '    nota', '  */}', '  <div />'), 1);
});

test('una línea con código y comentario cuenta', () => {
  assert.equal(
    contar('const a = 1; // nota', 'const b = 2; /* otra */', '/* antes */ const c = 3;'),
    3,
  );
});

test('el código que sigue al cierre de un bloque cuenta, y el bloque se cierra', () => {
  assert.equal(contar('/*', 'nota */ const a = 1;', 'const b = 2;'), 2);
});

test('un /* en mitad de línea (cadena o expresión regular) no abre un bloque', () => {
  assert.equal(contar("const g = 'src/**/*';", 'const r = /\\/*/;', 'const a = 1;'), 3);
});

test('varios comentarios seguidos en la misma línea no suman', () => {
  assert.equal(contar('/* a */ /* b */ // c', 'x();\r', '\r'), 1);
});
