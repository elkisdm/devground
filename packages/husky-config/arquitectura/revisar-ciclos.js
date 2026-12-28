// Ciclos y capas solo en los paquetes que toca el commit, con línea base por grupos.
const fs = require('node:fs');
const { cambios } = require('./git.js');
const { versiones, analizar, actualizar } = require('./guardado.js');
const { rutaDeCiclos } = require('./config.js');
const { EXTENSIONES_CODIGO } = require('./patrones.js');
const { duenoDe, porPaquete } = require('./paquete.js');
const { difiere, copiarIndice } = require('./copia.js');
const { ordenar, separar, unoPorNudo } = require('./nudos.js');

/** Cada archivo cuenta para su paquete más específico. */
function paquetesTocados(rutas, paquetes) {
  const duenos = rutas
    .filter((ruta) => EXTENSIONES_CODIGO.test(ruta))
    .map((ruta) => duenoDe(ruta, paquetes));
  return [...new Set(duenos.filter((paquete) => paquete !== undefined))];
}

/** Compara lo de hoy con la línea base del paquete y prepara cómo guardarla. */
function comparar(raiz, paquete, { entradas, total }) {
  const version = versiones(raiz, rutaDeCiclos(paquete));
  const guardada = version.indice ?? version.head ?? version.disco;
  if (guardada === null) {
    const crear = (avisar) => {
      actualizar(raiz, version, () => ordenar(entradas), avisar);
      avisar(`creé ${version.ruta} con los ciclos que hay hoy.`);
    };
    return { violaciones: [], guardar: crear };
  }
  if (total === 0) return null;
  const { nuevas, conocidas } = separar(entradas, analizar(guardada, version.ruta));
  return {
    violaciones: unoPorNudo(nuevas),
    guardar: (avisar) => actualizar(raiz, version, () => conocidas, avisar),
  };
}

async function revisarCiclos(raiz, config, avisar, limiteMs) {
  const rutas = cambios(raiz).flatMap(({ ruta, rutaAntes }) => [ruta, rutaAntes]);
  const { paquetes } = config;
  const tocados = paquetesTocados(rutas, paquetes);
  if (tocados.length === 0) return { violaciones: [], guardar: () => {} };
  const copia = tocados.some((paquete) => difiere(raiz, paquete)) ? copiarIndice(raiz) : null;
  try {
    const contexto = { raiz, base: copia ?? raiz, paquetes, avisar, limiteMs };
    const revisados = await porPaquete(tocados, contexto, (paquete, resultado) => {
      try {
        return comparar(raiz, paquete, resultado);
      } catch (error) {
        avisar(`no pude comparar los ciclos de ${paquete}: ${error.message}`);
        return null;
      }
    });
    return {
      violaciones: revisados.flatMap((r) => r.violaciones),
      guardar: (avisos) => revisados.forEach((r) => r.guardar(avisos)),
    };
  } finally {
    if (copia) fs.rmSync(copia, { recursive: true, force: true });
  }
}

module.exports = { revisarCiclos };
