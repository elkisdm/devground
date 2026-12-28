// `informe`: archivos sobre el límite, ciclos y excepciones vencidas. No bloquea.
const { raizDe } = require('./git.js');
const { versiones, vigente, analizar } = require('./guardado.js');
const config = require('./config.js');
const { filtroDeRutas } = require('./patrones.js');
const { marcasDeHoy, delIndice } = require('./tamano.js');
const { porPaquete } = require('./paquete.js');
const { avisar, cadenaDe } = require('./mensajes.js');

function seccion(titulo, lineas) {
  const cuerpo = lineas.length > 0 ? lineas.map((linea) => `  ${linea}`) : ['  Ninguno.'];
  return [`${titulo} (${lineas.length})`, ...cuerpo].join('\n');
}

async function informe(cwd) {
  const raiz = raizDe(cwd);
  const propia = config.leerConfig(raiz);
  if (!propia) return 0;
  const grandes = Object.entries(marcasDeHoy(delIndice(raiz, filtroDeRutas(propia)), propia.limite))
    .sort(([, a], [, b]) => b - a)
    .map(([ruta, lineas]) => `${lineas}  ${ruta}`);
  const guardadas = vigente(versiones(raiz, config.EXCEPCIONES)) ?? '{}';
  const excepciones = config.validarExcepciones(analizar(guardadas, config.EXCEPCIONES), avisar);
  const vencidas = [...excepciones]
    .filter(([, excepcion]) => config.vencida(excepcion))
    .map(([ruta, { revisar, motivo }]) => `${ruta}: revisar desde ${revisar} (${motivo})`);
  const { paquetes } = propia;
  const ciclos = await porPaquete(paquetes, { raiz, paquetes, avisar }, (_, { entradas }) =>
    entradas.map(cadenaDe),
  );
  process.stdout.write(
    [
      seccion(`Archivos sobre ${propia.limite} líneas`, grandes),
      seccion('Ciclos y capas', ciclos.flat()),
      seccion('Excepciones vencidas', vencidas),
    ].join('\n') + '\n',
  );
  return 0;
}

module.exports = { informe };
