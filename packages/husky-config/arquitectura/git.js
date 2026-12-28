// Todo lo que se lee o escribe en git. Sin shell y con `-z`: las rutas pueden
// traer espacios, corchetes, paréntesis o tildes.
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

function git(cwd, args, input) {
  return execFileSync('git', args, {
    cwd,
    input,
    maxBuffer: 512 * 1024 * 1024,
    stdio: ['pipe', 'pipe', 'pipe'],
  });
}

const texto = (cwd, args, input) => git(cwd, args, input).toString('utf8');
const lista = (cwd, args) => texto(cwd, args).split('\0').filter(Boolean);

function raizDe(carpeta) {
  return texto(carpeta, ['rev-parse', '--show-toplevel']).replace(/\r?\n$/, '');
}

function hayHead(raiz) {
  try {
    git(raiz, ['rev-parse', '-q', '--verify', 'HEAD']);
    return true;
  } catch {
    return false;
  }
}

/** Commits que se están uniendo; vacío si no hay un merge en curso. */
function uniones(raiz) {
  const marca = texto(raiz, ['rev-parse', '--git-path', 'MERGE_HEAD']).trim();
  const archivo = path.resolve(raiz, marca);
  if (!fs.existsSync(archivo)) return [];
  return fs.readFileSync(archivo, 'utf8').split('\n').filter(Boolean);
}

/** Diferencias entre HEAD y el índice, con renombres. Solo archivos corrientes. */
function cambios(raiz) {
  const base = hayHead(raiz)
    ? 'HEAD'
    : texto(raiz, ['hash-object', '-t', 'tree', '--stdin'], '').trim();
  const args = ['diff', '--cached', '--raw', '-z', '-M', '-l0', '--no-abbrev', '--no-ext-diff'];
  const partes = lista(raiz, [...args, base]);
  const salida = [];
  for (let i = 0; i < partes.length;) {
    const [modoAntes, modo, shaAntes, sha, estado] = partes[i++].slice(1).split(' ');
    const antes = partes[i++];
    const ruta = estado.startsWith('R') || estado.startsWith('C') ? partes[i++] : antes;
    salida.push({
      estado: estado[0],
      rutaAntes: antes,
      ruta,
      shaAntes: modoAntes.startsWith('100') ? shaAntes : null,
      sha: modo.startsWith('100') ? sha : null,
    });
  }
  return salida;
}

/** Contenido de varios objetos (`sha`, `HEAD:ruta`, `:0:ruta`); `null` si no existe. */
function leerObjetos(raiz, nombres) {
  const contenidos = new Map();
  if (nombres.length === 0) return contenidos;
  const salida = git(raiz, ['cat-file', '--batch', '-z'], nombres.join('\0') + '\0');
  let desde = 0;
  for (const nombre of nombres) {
    const esperado = `${nombre} missing\n`;
    if (salida.subarray(desde, desde + Buffer.byteLength(esperado)).toString() === esperado) {
      contenidos.set(nombre, null);
      desde += Buffer.byteLength(esperado);
      continue;
    }
    const fin = salida.indexOf('\n', desde);
    const largo = Number(salida.subarray(desde, fin).toString().split(' ')[2]);
    contenidos.set(nombre, salida.subarray(fin + 1, fin + 1 + largo).toString('utf8'));
    desde = fin + 2 + largo;
  }
  return contenidos;
}

/** Deja `contenido` en el índice sin tocar el archivo en disco. */
function guardarEnIndice(raiz, ruta, contenido) {
  const sha = texto(raiz, ['hash-object', '-w', '--stdin'], contenido).trim();
  git(raiz, ['update-index', '--add', '--cacheinfo', `100644,${sha},${ruta}`]);
}

module.exports = {
  git,
  texto,
  lista,
  raizDe,
  hayHead,
  uniones,
  cambios,
  leerObjetos,
  guardarEnIndice,
};
