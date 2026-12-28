// Configuración y excepciones del proyecto (carpeta `arquitectura/`).
const { versiones, vigente, analizar } = require('./guardado.js');

const CARPETA = 'arquitectura';
const CONFIG = `${CARPETA}/config.json`;
const LINEA_BASE = `${CARPETA}/linea-base.json`;
const EXCEPCIONES = `${CARPETA}/excepciones.json`;

const POR_DEFECTO = {
  limite: 1000,
  margen: 50,
  incluir: ['**/*.{ts,tsx,js,jsx,mjs,cjs,mts,cts}'],
  excluir: [
    '**/{node_modules,dist,build,coverage,.next,vendor}/**',
    '**/{test,tests,__tests__,e2e,migrations,generated}/**',
    '**/*.{test,spec,gen,generated,min}.*',
    '**/*.d.ts',
  ],
  paquetes: ['.'],
};

const rutaDeCiclos = (paquete) => `${CARPETA}/ciclos/${paquete === '.' ? 'raiz' : paquete}.json`;

function completar(datos) {
  const config = { ...POR_DEFECTO, ...datos };
  for (const clave of ['limite', 'margen']) {
    if (!Number.isInteger(config[clave])) throw new Error(`${CONFIG}: «${clave}» no es un entero`);
  }
  for (const clave of ['incluir', 'excluir', 'paquetes']) {
    if (!Array.isArray(config[clave])) throw new Error(`${CONFIG}: «${clave}» no es una lista`);
  }
  return config;
}

/** `null` si el proyecto no adoptó esto. */
function leerConfig(raiz) {
  const contenido = vigente(versiones(raiz, CONFIG));
  return contenido === null ? null : completar(analizar(contenido, CONFIG));
}

/** Solo cuentan las que traen `hasta`, `motivo` y `revisar`. */
function validarExcepciones(datos, avisar) {
  const validas = new Map();
  for (const [ruta, excepcion] of Object.entries(datos)) {
    const { hasta, motivo, revisar } = excepcion ?? {};
    if (Number.isInteger(hasta) && motivo && /^\d{4}-\d{2}-\d{2}$/.test(revisar)) {
      validas.set(ruta, excepcion);
    } else {
      avisar(`La excepción de ${ruta} no cuenta: necesita «hasta», «motivo» y «revisar».`);
    }
  }
  return validas;
}

function vencida(excepcion, hoy = new Date()) {
  return excepcion.revisar < hoy.toLocaleDateString('en-CA');
}

module.exports = {
  CARPETA,
  CONFIG,
  LINEA_BASE,
  EXCEPCIONES,
  POR_DEFECTO,
  rutaDeCiclos,
  completar,
  leerConfig,
  validarExcepciones,
  vencida,
};
