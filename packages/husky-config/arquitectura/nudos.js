// Nudos de ciclos, sin git ni disco. Una entrada es `{ regla, desde, hacia, ciclo? }`
// con rutas desde la raíz; `ciclo` trae los archivos que lo forman.

/** Junta las listas de archivos que comparten alguno: cada resultado es un nudo. */
function agrupar(entradas) {
  let grupos = [];
  for (const entrada of entradas) {
    const tocados = grupos.filter((g) => entrada.ciclo.some((archivo) => g.archivos.has(archivo)));
    const archivos = new Set([...entrada.ciclo, ...tocados.flatMap((g) => [...g.archivos])]);
    const juntas = [entrada, ...tocados.flatMap((g) => g.entradas)];
    grupos = [...grupos.filter((g) => !tocados.includes(g)), { archivos, entradas: juntas }];
  }
  return grupos;
}

const clave = ({ regla, desde, hacia, ciclo }) =>
  JSON.stringify([regla, ciclo ? [...ciclo].sort() : [desde, hacia]]);

/** Sin repetidos y siempre en el mismo orden, para que la línea base no cambie sola. */
function ordenar(entradas) {
  const unicas = new Map(entradas.map((entrada) => [clave(entrada), entrada]));
  return [...unicas.keys()].sort().map((k) => unicas.get(k));
}

/**
 * Un ciclo es conocido si todos sus archivos están en un mismo grupo conocido;
 * un salto de capa, si ya estaba tal cual.
 */
function separar(actuales, guardadas) {
  const grupos = agrupar(guardadas.filter((e) => e.ciclo));
  const saltos = new Set(guardadas.filter((e) => !e.ciclo).map(clave));
  const esConocida = (entrada) =>
    entrada.ciclo
      ? grupos.some((g) => entrada.ciclo.every((archivo) => g.archivos.has(archivo)))
      : saltos.has(clave(entrada));
  return {
    conocidas: ordenar(actuales.filter(esConocida)),
    nuevas: actuales.filter((entrada) => !esConocida(entrada)),
  };
}

const masCorto = (a, b) => a.ciclo.length - b.ciclo.length || clave(a).localeCompare(clave(b));

/** Un solo ciclo, el más corto, por cada nudo; los saltos de capa quedan todos. */
function unoPorNudo(entradas) {
  const nudos = agrupar(entradas.filter((e) => e.ciclo));
  return [
    ...nudos.map((nudo) => nudo.entradas.sort(masCorto)[0]),
    ...entradas.filter((e) => !e.ciclo),
  ];
}

module.exports = { ordenar, separar, unoPorNudo };
