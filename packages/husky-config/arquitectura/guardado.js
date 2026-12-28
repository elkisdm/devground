// Los JSON de `arquitectura/`: se revisa lo que se va a guardar (el índice) y al
// escribir no se arrastran al commit cambios que la persona no preparó.
const fs = require('node:fs');
const path = require('node:path');
const { leerObjetos, guardarEnIndice, hayHead } = require('./git.js');

function leerDisco(raiz, ruta) {
  const archivo = path.join(raiz, ruta);
  return fs.existsSync(archivo) ? fs.readFileSync(archivo, 'utf8') : null;
}

/** Las tres versiones de un archivo: HEAD, índice y disco. */
function versiones(raiz, ruta) {
  const nombres = [`:0:${ruta}`, ...(hayHead(raiz) ? [`HEAD:${ruta}`] : [])];
  const objetos = leerObjetos(raiz, nombres);
  return {
    ruta,
    indice: objetos.get(`:0:${ruta}`),
    head: objetos.get(`HEAD:${ruta}`) ?? null,
    disco: leerDisco(raiz, ruta),
  };
}

/** Lo que vale para revisar: el disco solo cuenta si git no sigue el archivo. */
function vigente({ indice, head, disco }) {
  return indice ?? (head === null ? disco : null);
}

function analizar(contenido, ruta) {
  try {
    return JSON.parse(contenido);
  } catch (error) {
    throw new Error(`${ruta} no es JSON válido (${error.message})`);
  }
}

const serializar = (datos) => JSON.stringify(datos, null, 2) + '\n';

function escribirDisco(raiz, ruta, contenido) {
  const archivo = path.join(raiz, ruta);
  fs.mkdirSync(path.dirname(archivo), { recursive: true });
  fs.writeFileSync(archivo, contenido);
}

/**
 * Aplica `cambiar(datos)` al índice y al disco. Si el disco tiene cambios sin
 * preparar, se le aplica lo mismo por separado y se avisa.
 */
function actualizar(raiz, version, cambiar, avisar) {
  const { ruta, indice, head, disco } = version;
  const base = indice ?? head ?? disco;
  const datos = analizar(base ?? 'null', ruta);
  const nuevos = cambiar(structuredClone(datos));
  const igual = JSON.stringify(datos) === JSON.stringify(nuevos);
  const sinSeguimiento = indice === null && head === null && disco !== null;
  if (igual && (indice === base || sinSeguimiento)) return;
  const contenido = serializar(nuevos);
  if (!sinSeguimiento) guardarEnIndice(raiz, ruta, contenido);
  if (disco === null || disco === base) {
    escribirDisco(raiz, ruta, contenido);
    return;
  }
  avisar(`${ruta} tiene cambios sin preparar: al commit solo entra lo que ajustó este comando.`);
  escribirDisco(raiz, ruta, serializar(cambiar(analizar(disco, ruta))));
}

module.exports = { leerDisco, versiones, vigente, analizar, serializar, escribirDisco, actualizar };
