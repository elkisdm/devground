// `iniciar`: configuración y líneas base con lo de hoy. No pisa lo que existe.
const fs = require('node:fs');
const path = require('node:path');
const { raizDe, lista } = require('./git.js');
const { leerDisco, analizar, serializar, escribirDisco } = require('./guardado.js');
const config = require('./config.js');
const { filtroDeRutas } = require('./patrones.js');
const { marcasDeHoy } = require('./tamano.js');
const { porPaquete } = require('./paquete.js');
const { ordenar } = require('./nudos.js');
const { avisar } = require('./mensajes.js');

/** Carpetas con `package.json` y código; la raíz si no hay otras. */
function paquetesDe(rutas, mide) {
  const carpetas = rutas
    .filter((ruta) => path.basename(ruta) === 'package.json' && !ruta.includes('node_modules/'))
    .map(path.dirname)
    .filter((carpeta) => carpeta !== '.')
    .filter((carpeta) => rutas.some((ruta) => ruta.startsWith(`${carpeta}/`) && mide(ruta)));
  return carpetas.length > 0 ? carpetas.sort() : ['.'];
}

async function iniciar(cwd) {
  const raiz = raizDe(cwd);
  const rutas = lista(raiz, [
    'ls-files',
    '-z',
    '--cached',
    '--others',
    '--exclude-standard',
  ]).filter((ruta) => fs.statSync(path.join(raiz, ruta), { throwIfNoEntry: false })?.isFile());
  const crear = (ruta, datos) => {
    if (leerDisco(raiz, ruta) !== null) return;
    escribirDisco(raiz, ruta, serializar(datos));
    process.stdout.write(`  ✓ ${ruta}\n`);
  };
  const paquetes = paquetesDe(rutas, filtroDeRutas(config.POR_DEFECTO));
  crear(config.CONFIG, { ...config.POR_DEFECTO, paquetes });
  const propia = config.completar(analizar(leerDisco(raiz, config.CONFIG), config.CONFIG));
  const archivos = rutas.filter(filtroDeRutas(propia)).map((ruta) => [ruta, leerDisco(raiz, ruta)]);
  crear(config.LINEA_BASE, marcasDeHoy(archivos, propia.limite));
  crear(config.EXCEPCIONES, {});
  const { paquetes: todos } = propia;
  const sinBase = todos.filter((p) => leerDisco(raiz, config.rutaDeCiclos(p)) === null);
  await porPaquete(sinBase, { raiz, paquetes: todos, avisar }, (paquete, { entradas }) =>
    crear(config.rutaDeCiclos(paquete), ordenar(entradas)),
  );
  return 0;
}

module.exports = { iniciar };
