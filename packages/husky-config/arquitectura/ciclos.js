// Ejecuta el dependency-cruiser del proyecto (peerDependency opcional).
const { execFile } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { escapar } = require('./patrones.js');

const PARALELO = 3;
const LIMITE_MS = 30_000;
const CONFIGS_PROPIAS = ['cjs', 'js', 'mjs', 'json'].map((ext) => `.dependency-cruiser.${ext}`);

/** Carpetas del paquete hacia arriba, hasta la raíz del proyecto. */
function haciaLaRaiz(carpeta, raiz) {
  const carpetas = [carpeta];
  while (carpetas.at(-1) !== raiz && carpetas.at(-1) !== path.dirname(carpetas.at(-1))) {
    carpetas.push(path.dirname(carpetas.at(-1)));
  }
  return carpetas.map((dir) => path.join(dir, 'node_modules'));
}

/** Manda el del proyecto; si no tiene, el instalado junto a este comando (instalación global). */
function buscarCli(carpeta, raiz) {
  const propias = require.resolve.paths('dependency-cruiser');
  for (const modulos of [...haciaLaRaiz(carpeta, raiz), ...propias]) {
    const instalado = path.join(modulos, 'dependency-cruiser');
    const manifiesto = path.join(instalado, 'package.json');
    if (fs.existsSync(manifiesto)) {
      const { bin } = JSON.parse(fs.readFileSync(manifiesto, 'utf8'));
      return path.join(fs.realpathSync(instalado), bin['dependency-cruiser']);
    }
  }
  return null;
}

/** Sin TypeScript, dependency-cruiser ignora los `.ts` sin decir nada. */
function leeTypeScript(cli) {
  try {
    require.resolve('typescript', { paths: [path.dirname(cli)] });
    return true;
  } catch {
    return false;
  }
}

/**
 * Solo ciclos que sobreviven a la compilación, más las capas que declare el
 * proyecto. No sigue lo que cae fuera del paquete ni en sus `ajenos`.
 */
function configuracion(carpeta, raiz, ajenos) {
  const propia = [carpeta, raiz]
    .flatMap((dir) => CONFIGS_PROPIAS.map((nombre) => path.join(dir, nombre)))
    .find((archivo) => fs.existsSync(archivo));
  const sinSoloTipos = { circular: true, viaOnly: { dependencyTypesNot: ['type-only'] } };
  const fuera = ['^\\.\\./', 'node_modules', ...ajenos.map((dir) => `^${escapar(dir)}/`)];
  return {
    ...(propia ? { extends: propia } : {}),
    forbidden: [{ name: 'no-circular', severity: 'error', from: {}, to: sinSoloTipos }],
    options: {
      doNotFollow: { path: fuera.join('|') },
      ...(propia ? {} : { exclude: { path: '(^|/)(dist|build|coverage|\\.next)/|\\.d\\.ts$' } }),
      tsPreCompilationDeps: true,
      ...(fs.existsSync(path.join(carpeta, 'tsconfig.json'))
        ? { tsConfig: { fileName: 'tsconfig.json' } }
        : {}),
    },
  };
}

function ejecutar(args, cwd, limiteMs) {
  const opciones = {
    cwd,
    timeout: limiteMs,
    killSignal: 'SIGKILL',
    maxBuffer: 512 * 1024 * 1024,
  };
  return new Promise((resolver, rechazar) => {
    execFile(process.execPath, args, opciones, (error, salida, errores) => {
      if (error?.killed) resolver(null);
      else if (error) rechazar(new Error(errores.trim() || error.message));
      else resolver(salida);
    });
  });
}

/** Corre dependency-cruiser en `carpeta`: su JSON, o `null` si pasó el límite de tiempo. */
async function cruzar({ cli, carpeta, raiz, ajenos, limiteMs = LIMITE_MS }) {
  const temporal = fs.mkdtempSync(path.join(os.tmpdir(), 'arquitectura-'));
  try {
    const config = path.join(temporal, 'config.cjs');
    const datos = configuracion(carpeta, raiz, ajenos);
    fs.writeFileSync(config, `module.exports = ${JSON.stringify(datos)};\n`);
    const args = [cli, '--config', config, '--output-type', 'json', '.'];
    const salida = await ejecutar(args, carpeta, limiteMs);
    return salida === null ? null : JSON.parse(salida);
  } finally {
    fs.rmSync(temporal, { recursive: true, force: true });
  }
}

/** Como `Promise.all`, de a `PARALELO` a la vez. */
async function enParalelo(elementos, tarea) {
  const resultados = [];
  let siguiente = 0;
  const obrero = async () => {
    while (siguiente < elementos.length) {
      const i = siguiente++;
      resultados[i] = await tarea(elementos[i]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(PARALELO, elementos.length) }, obrero));
  return resultados;
}

module.exports = { buscarCli, leeTypeScript, cruzar, enParalelo };
