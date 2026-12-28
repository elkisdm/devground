// dependency-cruiser lee del disco. Si el disco difiere de lo que se va a
// guardar, se le entrega una copia temporal del índice.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { git, lista } = require('./git.js');
const { CARPETA } = require('./config.js');
const { EXTENSIONES_CODIGO } = require('./patrones.js');

const pertinente = (ruta) =>
  !ruta.startsWith(`${CARPETA}/`) && (EXTENSIONES_CODIGO.test(ruta) || ruta.endsWith('.json'));

/** ¿Hay cambios sin preparar o archivos nuevos que alteren la revisión? */
function difiere(raiz, paquete) {
  const donde = ['--', paquete];
  return [
    ...lista(raiz, ['--literal-pathspecs', 'diff', '--name-only', '-z', ...donde]),
    ...lista(raiz, [
      '--literal-pathspecs',
      'ls-files',
      '-z',
      '--others',
      '--exclude-standard',
      ...donde,
    ]),
  ].some(pertinente);
}

/** Copia el código del índice y enlaza los `node_modules` instalados. */
function copiarIndice(raiz) {
  const destino = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'arquitectura-indice-')));
  const rutas = lista(raiz, ['ls-files', '-z']).filter(pertinente);
  git(raiz, ['checkout-index', `--prefix=${destino}/`, '-z', '--stdin'], rutas.join('\0') + '\0');
  const carpetas = rutas.filter((r) => path.basename(r) === 'package.json').map(path.dirname);
  for (const carpeta of new Set(['.', ...carpetas])) {
    const real = path.join(raiz, carpeta, 'node_modules');
    if (fs.existsSync(real)) {
      fs.mkdirSync(path.join(destino, carpeta), { recursive: true });
      fs.symlinkSync(real, path.join(destino, carpeta, 'node_modules'));
    }
  }
  for (const nombre of fs.readdirSync(raiz)) {
    if (nombre.startsWith('.dependency-cruiser.') && !fs.existsSync(path.join(destino, nombre))) {
      fs.copyFileSync(path.join(raiz, nombre), path.join(destino, nombre));
    }
  }
  return destino;
}

module.exports = { difiere, copiarIndice };
