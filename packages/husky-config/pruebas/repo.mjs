// Repos git temporales reales para probar el comando como lo usa quien lo consume.
import { execFileSync, spawnSync } from 'node:child_process';
import {
  cpSync,
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  readFileSync,
  realpathSync,
  symlinkSync,
  existsSync,
  rmSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const paquete = join(dirname(fileURLToPath(import.meta.url)), '..');
export const CLI = join(paquete, 'arquitectura', 'cli.js');

const creados = [];
process.on('exit', () => creados.forEach((d) => rmSync(d, { recursive: true, force: true })));

export const entorno = {
  ...Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_'))),
  GIT_CONFIG_GLOBAL: '/dev/null',
  GIT_CONFIG_NOSYSTEM: '1',
  GIT_AUTHOR_NAME: 'Prueba',
  GIT_AUTHOR_EMAIL: 'prueba@example.com',
  GIT_COMMITTER_NAME: 'Prueba',
  GIT_COMMITTER_EMAIL: 'prueba@example.com',
};

/** Copia del comando en una carpeta sin dependencias alrededor; devuelve su `cli.js`. */
export function cliSuelto() {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'arq-cli-')));
  creados.push(dir);
  cpSync(join(paquete, 'arquitectura'), join(dir, 'arquitectura'), { recursive: true });
  cpSync(join(paquete, 'package.json'), join(dir, 'package.json'));
  return join(dir, 'arquitectura', 'cli.js');
}

/** `n` líneas de código distintas. */
export const codigo = (n, nombre = 'v') =>
  Array.from({ length: n }, (_, i) => `export const ${nombre}${i} = ${i};\n`).join('');

export function crearRepo({ git: conGit = true, config } = {}) {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'arq-')));
  creados.push(dir);
  const repo = {
    dir,
    ruta: (r) => join(dir, r),
    git: (...args) =>
      execFileSync('git', args, { cwd: dir, env: entorno, encoding: 'utf8', stdio: 'pipe' }),
    escribir(r, contenido) {
      mkdirSync(dirname(join(dir, r)), { recursive: true });
      writeFileSync(join(dir, r), contenido);
    },
    leer: (r) => readFileSync(join(dir, r), 'utf8'),
    json: (r) => JSON.parse(readFileSync(join(dir, r), 'utf8')),
    enIndice: (r) => JSON.parse(repo.git('show', `:${r}`)),
    existe: (r) => existsSync(join(dir, r)),
    borrar: (r) => rmSync(join(dir, r)),
    /** Escribe y prepara. */
    preparar(r, contenido) {
      repo.escribir(r, contenido);
      repo.git('--literal-pathspecs', 'add', '--', r);
    },
    /** Guarda sin revisar: deja el punto de partida. */
    commit(mensaje = 'base') {
      repo.git('add', '-A');
      repo.git('commit', '-q', '--no-verify', '--allow-empty', '-m', mensaje);
    },
    correr(comando, entrada, cli = CLI) {
      const r = spawnSync(process.execPath, [cli, ...[comando].flat()], {
        cwd: dir,
        env: entorno,
        input: entrada ?? '',
        encoding: 'utf8',
      });
      return { codigo: r.status, salida: r.stdout, error: r.stderr };
    },
    verificar: () => repo.correr('verificar'),
    /** Verifica y, si pasa, guarda: un commit de punta a punta. */
    intentar(mensaje = 'cambio') {
      const resultado = repo.verificar();
      if (resultado.codigo === 0) {
        repo.git('commit', '-q', '--no-verify', '--allow-empty', '-m', mensaje);
      }
      return resultado;
    },
  };
  if (conGit) repo.git('init', '-q', '-b', 'main');
  if (config) repo.escribir('arquitectura/config.json', JSON.stringify(config));
  return repo;
}

/** Proyecto ya adoptado: configuración y línea base vacía en HEAD. */
export function adoptado(config = { limite: 10, margen: 3 }, archivos = {}, marcas = {}) {
  const repo = crearRepo({ config });
  repo.escribir('arquitectura/linea-base.json', JSON.stringify(marcas));
  for (const [r, contenido] of Object.entries(archivos)) repo.escribir(r, contenido);
  repo.commit();
  return repo;
}

/** Instala en el repo temporal el dependency-cruiser de este paquete. */
export function conDependencyCruiser(repo) {
  mkdirSync(repo.ruta('node_modules'), { recursive: true });
  symlinkSync(
    realpathSync(join(paquete, 'node_modules', 'dependency-cruiser')),
    repo.ruta('node_modules/dependency-cruiser'),
  );
  repo.escribir('.gitignore', 'node_modules\n');
}
