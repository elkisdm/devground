// `verificar`: revisa el índice. Sale con 1 solo si hay una violación.
const { raizDe, uniones } = require('./git.js');
const { leerConfig } = require('./config.js');
const { revisarTamano, conciliarLineaBase } = require('./tamano.js');
const { revisarCiclos } = require('./revisar-ciclos.js');
const { avisar, deTamano, deCiclo } = require('./mensajes.js');

/** Un fallo de una revisión avisa y no apaga la otra ni frena el commit. */
async function sinFrenar(nombre, revisar) {
  try {
    return await revisar();
  } catch (error) {
    avisar(`no pude revisar ${nombre}, lo dejo pasar: ${error.message}`);
    return { violaciones: [], guardar: () => {} };
  }
}

async function verificar(cwd) {
  const raiz = raizDe(cwd);
  const config = leerConfig(raiz);
  if (!config) return 0;
  const ramas = uniones(raiz);
  if (ramas.length > 0) {
    avisar('hay un merge en curso: no reviso tamaño ni ciclos.');
    conciliarLineaBase(raiz, ramas, avisar);
    return 0;
  }
  const tamano = await sinFrenar('el tamaño', () => revisarTamano(raiz, config, avisar));
  const ciclos = await sinFrenar('los ciclos', () => revisarCiclos(raiz, config, avisar));
  const mensaje = [...deTamano(tamano.violaciones), ...ciclos.violaciones.flatMap(deCiclo)];
  if (mensaje.length > 0) {
    process.stderr.write(mensaje.join('\n') + '\n');
    return 1;
  }
  for (const revision of [tamano, ciclos]) revision.guardar(avisar);
  return 0;
}

module.exports = { verificar };
