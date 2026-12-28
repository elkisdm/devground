// Busca ciclos y capas en un paquete, con rutas desde la raíz,
// y sin que su fallo afecte a los demás.
const fs = require('node:fs');
const path = require('node:path');
const { lista } = require('./git.js');
const { buscarCli, leeTypeScript, cruzar, enParalelo } = require('./ciclos.js');

const nombrar = (paquete) => (paquete === '.' ? 'la raíz' : paquete);
const dentroDe = (ruta, paquete) => paquete === '.' || ruta.startsWith(`${paquete}/`);

/** El paquete más específico que contiene la ruta. */
function duenoDe(ruta, paquetes) {
  return [...paquetes].sort((a, b) => b.length - a.length).find((p) => dentroDe(ruta, p));
}

/** Carpetas de otros paquetes dentro de este, relativas a él. */
function anidados(paquete, paquetes) {
  return paquetes
    .filter((otro) => otro !== paquete && otro !== '.' && dentroDe(otro, paquete))
    .map((otro) => path.posix.relative(paquete, otro));
}

/** Ejecutable a usar, o `null` (con su aviso) si el paquete no se puede revisar. */
function preparar(raiz, paquete, avisar) {
  const cli = buscarCli(path.join(raiz, paquete), raiz);
  if (!cli) {
    avisar(`sin dependency-cruiser instalado: no revisé ciclos en ${nombrar(paquete)}.`);
    return null;
  }
  const args = [
    '--literal-pathspecs',
    'ls-files',
    '-z',
    '-co',
    '--exclude-standard',
    '--',
    paquete,
  ];
  const hayTs = lista(raiz, args).some((ruta) => /(?<!\.d)\.(?:[cm]?ts|tsx)$/.test(ruta));
  if (hayTs && !leeTypeScript(cli)) {
    avisar(`dependency-cruiser no encuentra typescript: no revisé ciclos en ${nombrar(paquete)}.`);
    return null;
  }
  return cli;
}

/** Violación de dependency-cruiser como entrada, con rutas desde la raíz. */
function entradaDe(violacion, { carpeta, base, raiz }) {
  const desdeRaiz = (modulo) => {
    const absoluta = path.resolve(carpeta, modulo);
    const enBase = path.relative(base, absoluta);
    const relativa = enBase.startsWith('..') ? path.relative(raiz, absoluta) : enBase;
    return relativa.split(path.sep).join('/');
  };
  const { rule, from, to, cycle } = violacion;
  return {
    regla: rule.name,
    desde: desdeRaiz(from),
    hacia: desdeRaiz(to),
    ...(cycle ? { ciclo: cycle.map((paso) => desdeRaiz(paso.name)) } : {}),
  };
}

/**
 * `{ entradas, total }` del paquete, o `null` (con su aviso) si no se pudo.
 * `base` es la raíz a leer: la del proyecto o una copia del índice.
 */
async function buscarEnPaquete(paquete, { raiz, base = raiz, paquetes, avisar, limiteMs }) {
  try {
    const carpeta = path.join(base, paquete);
    if (!fs.existsSync(carpeta)) return null;
    const cli = preparar(raiz, paquete, avisar);
    if (!cli) return null;
    const ajenos = anidados(paquete, paquetes);
    const resultado = await cruzar({ cli, carpeta, raiz: base, ajenos, limiteMs });
    if (resultado === null) {
      avisar(`la búsqueda de ciclos en ${nombrar(paquete)} tardó demasiado: no la revisé.`);
      return null;
    }
    const { violations, totalCruised } = resultado.summary;
    const entradas = violations
      .filter((violacion) => violacion.rule.severity === 'error')
      .map((violacion) => entradaDe(violacion, { carpeta, base, raiz }));
    return { entradas, total: totalCruised };
  } catch (error) {
    avisar(`no pude revisar ciclos en ${nombrar(paquete)}: ${error.message}`);
    return null;
  }
}

/** Aplica `tarea(paquete, resultado)` a los paquetes que se pudieron revisar. */
async function porPaquete(paquetes, contexto, tarea) {
  const resultados = await enParalelo(paquetes, async (paquete) => {
    const resultado = await buscarEnPaquete(paquete, contexto);
    return resultado && tarea(paquete, resultado);
  });
  return resultados.filter(Boolean);
}

module.exports = { duenoDe, porPaquete };
