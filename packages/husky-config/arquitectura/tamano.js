// Tamaño por archivo sobre lo que se va a guardar, con la línea base que solo baja.
const { contarLineas } = require('./contar.js');
const { filtroDeRutas } = require('./patrones.js');
const { cambios, leerObjetos, lista, hayHead } = require('./git.js');
const { versiones, vigente, analizar, actualizar } = require('./guardado.js');
const { LINEA_BASE, EXCEPCIONES, validarExcepciones, vencida } = require('./config.js');
const reglas = require('./reglas.js');

const leerMarcas = (contenido) => (contenido === null ? {} : analizar(contenido, LINEA_BASE));

/** `{ ruta: líneas }` de lo que hoy pasa el límite, entre los archivos dados. */
function marcasDeHoy(archivos, limite) {
  const marcas = archivos
    .map(([ruta, contenido]) => [ruta, contarLineas(contenido)])
    .filter(([, lineas]) => lineas > limite)
    .sort(([a], [b]) => a.localeCompare(b));
  return Object.fromEntries(marcas);
}

/** Archivos del índice que se miden, como pares `[ruta, contenido]`. */
function delIndice(raiz, mide) {
  const rutas = lista(raiz, ['ls-files', '-z']).filter(mide);
  const objetos = leerObjetos(
    raiz,
    rutas.map((ruta) => `:0:${ruta}`),
  );
  return rutas.flatMap((ruta) => {
    const contenido = objetos.get(`:0:${ruta}`);
    return contenido === null ? [] : [[ruta, contenido]];
  });
}

/**
 * Qué revisar: lo que cambia en el commit más las marcas tocadas a mano, cada
 * uno como `{ ruta, rutaAntes, ahora, antes }` (`null` = no existe).
 */
function archivosARevisar(raiz, mide, marcasTocadas) {
  const diferencias = cambios(raiz);
  const tocados = diferencias.map(({ estado, ruta, rutaAntes, sha, shaAntes }) => ({
    ruta,
    rutaAntes: estado === 'R' ? rutaAntes : ruta,
    sha: estado !== 'D' && mide(ruta) ? sha : null,
    shaAntes: estado !== 'A' && mide(rutaAntes) ? shaAntes : null,
  }));
  const vistas = new Set(tocados.flatMap((t) => [t.ruta, t.rutaAntes]));
  const sueltas = marcasTocadas.filter((ruta) => !vistas.has(ruta));
  const nombres = tocados.flatMap((t) => [t.sha, t.shaAntes]).filter(Boolean);
  const objetos = leerObjetos(raiz, [...nombres, ...sueltas.map((ruta) => `:0:${ruta}`)]);
  const medir = (nombre) =>
    nombre && objetos.get(nombre) !== null ? contarLineas(objetos.get(nombre)) : null;
  return [
    ...tocados.map((t) => ({ ...t, ahora: medir(t.sha), antes: medir(t.shaAntes) })),
    ...sueltas.map((ruta) => {
      const lineas = mide(ruta) ? medir(`:0:${ruta}`) : null;
      return { ruta, rutaAntes: ruta, ahora: lineas, antes: lineas };
    }),
  ];
}

/** Evalúa un archivo y anota en `resultado` la violación o la marca que queda. */
function evaluar(archivo, contexto, resultado) {
  const { ruta, rutaAntes, ahora, antes } = archivo;
  const { config, deHead, deIndice, excepciones, adopcion } = contexto;
  resultado.borradas.push(ruta, rutaAntes);
  if (ahora === null) return;
  const marca = reglas.marcaVigente({
    antes,
    enHead: deHead[rutaAntes],
    enIndice: deIndice[ruta] ?? deIndice[rutaAntes],
    adopcion,
    limite: config.limite,
  });
  const excepcion = excepciones.get(ruta);
  if (excepcion && vencida(excepcion)) {
    resultado.avisos.push(`La excepción de ${ruta} venció el ${excepcion.revisar}: revísala.`);
  }
  const tope = reglas.permitido({ marca, excepcion, ...config });
  if (reglas.bloquea({ ahora, antes, tope })) {
    resultado.violaciones.push({ ruta, ahora, tope, marca });
  }
  const queda = reglas.marcaNueva({ marca, ahora, limite: config.limite });
  if (queda !== undefined) resultado.marcas[ruta] = queda;
}

/** Aplica las marcas revisadas: nunca sube una que ya exista. */
function ajustar({ borradas, marcas }) {
  return (datos) => {
    const salida = { ...datos };
    for (const ruta of borradas) if (!(ruta in marcas)) delete salida[ruta];
    for (const [ruta, lineas] of Object.entries(marcas)) {
      salida[ruta] = Math.min(salida[ruta] ?? Infinity, lineas);
    }
    return Object.fromEntries(Object.entries(salida).sort(([a], [b]) => a.localeCompare(b)));
  };
}

/** Sin línea base en ninguna parte: se crea con lo de hoy y el commit pasa. */
function crearLineaBase(raiz, version, mide, limite) {
  const marcas = marcasDeHoy(delIndice(raiz, mide), limite);
  return {
    violaciones: [],
    guardar: (avisar) => {
      actualizar(raiz, { ...version, disco: null }, () => marcas, avisar);
      avisar(`creé ${LINEA_BASE} con lo que hay hoy.`);
    },
  };
}

function revisarTamano(raiz, config, avisar) {
  const mide = filtroDeRutas(config);
  const version = versiones(raiz, LINEA_BASE);
  const { indice, head, disco } = version;
  if (indice === null && head === null && disco === null) {
    return crearLineaBase(raiz, version, mide, config.limite);
  }
  const adopcion = head === null;
  const deHead = leerMarcas(head);
  const deIndice = leerMarcas(vigente(version) ?? head);
  // Las subidas o quitadas a mano también se revisan, aunque el archivo no cambie.
  const tocadas = adopcion
    ? []
    : Object.keys({ ...deHead, ...deIndice }).filter((ruta) => deIndice[ruta] !== deHead[ruta]);
  const excepciones = vigente(versiones(raiz, EXCEPCIONES));
  const contexto = {
    config,
    deHead,
    deIndice,
    adopcion,
    excepciones: validarExcepciones(analizar(excepciones ?? '{}', EXCEPCIONES), avisar),
  };
  const resultado = { violaciones: [], avisos: [], borradas: [], marcas: {} };
  for (const archivo of archivosARevisar(raiz, mide, tocadas)) {
    evaluar(archivo, contexto, resultado);
  }
  resultado.avisos.forEach(avisar);
  return {
    violaciones: resultado.violaciones,
    guardar: (avisos) => actualizar(raiz, version, ajustar(resultado), avisos),
  };
}

/** En un merge no se revisa: si las dos ramas marcan un archivo, gana el menor. */
function conciliarLineaBase(raiz, ramas, avisar) {
  if (!hayHead(raiz)) return;
  const version = versiones(raiz, LINEA_BASE);
  if (version.indice === null) return;
  const nombres = ['HEAD', ...ramas].map((rama) => `${rama}:${LINEA_BASE}`);
  const otras = [...leerObjetos(raiz, nombres).values()].map(leerMarcas);
  const elMenor = (datos) =>
    Object.fromEntries(
      Object.entries(datos).map(([ruta, lineas]) => [
        ruta,
        Math.min(lineas, ...otras.map((marcas) => marcas[ruta] ?? Infinity)),
      ]),
    );
  actualizar(raiz, version, elMenor, avisar);
}

module.exports = { revisarTamano, conciliarLineaBase, marcasDeHoy, delIndice, leerMarcas };
