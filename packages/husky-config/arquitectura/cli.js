#!/usr/bin/env node
// devground-arquitectura (ADR-0054). Sale con 1 solo por una violación en
// `verificar` y con 2 solo en `hook-agente`: un error propio nunca frena nada.
const { version } = require('../package.json');
const { verificar } = require('./verificar.js');
const { iniciar } = require('./iniciar.js');
const { informe } = require('./informe.js');
const { hookAgente } = require('./hook-agente.js');
const { avisar } = require('./mensajes.js');

const COMANDOS = { iniciar, verificar, informe, 'hook-agente': hookAgente };

function dejarPasar(error) {
  avisar(`error del medidor, lo dejo pasar: ${error?.message ?? error}`);
  process.exit(0);
}

async function main(comando) {
  if (comando === '--version') {
    process.stdout.write(`${version}\n`);
    return 0;
  }
  if (!Object.hasOwn(COMANDOS, comando ?? '')) {
    process.stdout.write(`Uso: devground-arquitectura <${Object.keys(COMANDOS).join('|')}>\n`);
    return 0;
  }
  return COMANDOS[comando](process.cwd());
}

process.on('uncaughtException', dejarPasar);
main(process.argv[2]).then((codigo) => {
  process.exitCode = codigo;
}, dejarPasar);
