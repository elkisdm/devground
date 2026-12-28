// `hook-agente`: PostToolUse de Claude Code. Mide en disco el archivo recién
// guardado; ante cualquier duda o error no dice nada.
const fs = require('node:fs');
const path = require('node:path');
const { git, raizDe, hayHead, cambios, leerObjetos } = require('./git.js');
const { leerDisco, analizar } = require('./guardado.js');
const config = require('./config.js');
const { contarLineas } = require('./contar.js');
const { filtroDeRutas } = require('./patrones.js');
const { leerMarcas } = require('./tamano.js');
const reglas = require('./reglas.js');
const { deTamano } = require('./mensajes.js');

/** `true` si git ignora el archivo (sale con 1 cuando no). */
function ignorado(raiz, ruta) {
  try {
    git(raiz, ['check-ignore', '-q', '--', ruta]);
    return true;
  } catch {
    return false;
  }
}

/** Violación del archivo tal como quedó en disco, o `null`. */
function revisarArchivo(archivo) {
  const real = fs.realpathSync(archivo);
  const raiz = fs.realpathSync(raizDe(path.dirname(real)));
  const ruta = path.relative(raiz, real).split(path.sep).join('/');
  const guardada = leerDisco(raiz, config.CONFIG);
  if (guardada === null) return null;
  const propia = config.completar(analizar(guardada, config.CONFIG));
  if (!filtroDeRutas(propia)(ruta)) return null;
  const ahora = contarLineas(fs.readFileSync(real, 'utf8'));
  if (ahora <= propia.limite || ignorado(raiz, ruta)) return null;

  const conHead = hayHead(raiz);
  const renombre = conHead ? cambios(raiz).find((c) => c.estado === 'R' && c.ruta === ruta) : null;
  const antesRuta = renombre?.rutaAntes ?? ruta;
  const nombres = conHead ? [`HEAD:${antesRuta}`, `HEAD:${config.LINEA_BASE}`] : [];
  const objetos = leerObjetos(raiz, nombres);
  const previo = objetos.get(`HEAD:${antesRuta}`) ?? null;
  const antes = previo === null ? null : contarLineas(previo);
  const base = objetos.get(`HEAD:${config.LINEA_BASE}`) ?? null;
  const enDisco = leerMarcas(leerDisco(raiz, config.LINEA_BASE));
  const marca = reglas.marcaVigente({
    antes,
    enHead: leerMarcas(base)[antesRuta],
    enIndice: enDisco[ruta] ?? enDisco[antesRuta],
    adopcion: base === null,
    limite: propia.limite,
  });
  const excepciones = analizar(leerDisco(raiz, config.EXCEPCIONES) ?? '{}', config.EXCEPCIONES);
  const excepcion = config.validarExcepciones(excepciones, () => {}).get(ruta);
  const tope = reglas.permitido({ marca, excepcion, ...propia });
  return reglas.bloquea({ ahora, antes, tope }) ? { ruta, ahora, tope, marca } : null;
}

function hookAgente(cwd) {
  try {
    const evento = JSON.parse(fs.readFileSync(0, 'utf8'));
    const archivo = path.resolve(evento.cwd ?? cwd, evento.tool_input.file_path);
    const violacion = revisarArchivo(archivo);
    if (!violacion) return 0;
    process.stderr.write(deTamano([violacion]).join('\n') + '\n');
    return 2;
  } catch {
    return 0;
  }
}

module.exports = { hookAgente };
