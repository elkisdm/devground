// Textos que ven la persona y su agente: qué pasó, el límite, la fuente y qué hacer.
const avisar = (mensaje) => process.stderr.write(`  ! arquitectura: ${mensaje}\n`);

const lineaDeArchivo = ({ ruta, ahora, tope, marca }) => {
  const origen = marca === undefined ? '' : ` (marca ${marca} más el margen)`;
  return `✖ ${ruta} mide ${ahora} líneas de código y se permiten ${tope}${origen}.`;
};

function deTamano(violaciones) {
  if (violaciones.length === 0) return [];
  return [
    ...violaciones.map(lineaDeArchivo),
    '  Límite por archivo: CWE-1080, medida de mantenibilidad de ISO/IEC 5055.',
    '  Qué hacer: pon lo nuevo en otro archivo, por responsabilidad; no partas solo por el número.',
    '  Una excepción la decide una persona, en arquitectura/excepciones.json.',
  ];
}

const cadenaDe = ({ desde, hacia, ciclo }) => [desde, ...(ciclo ?? [hacia])].join(' → ');

function deCiclo(entrada) {
  if (entrada.ciclo) {
    return [
      `✖ Ciclo nuevo: ${cadenaDe(entrada)}`,
      '  Se permiten 0 ciclos nuevos entre módulos (CWE-1047).',
      '  Qué hacer: mueve lo que comparten a un módulo aparte o invierte una dependencia.',
    ];
  }
  return [
    `✖ Regla «${entrada.regla}» rota: ${cadenaDe(entrada)}`,
    '  Se permiten 0 saltos nuevos entre las capas declaradas (CWE-1054).',
    '  Qué hacer: usa la capa permitida; la regla está en la configuración de dependency-cruiser.',
  ];
}

module.exports = { avisar, deTamano, deCiclo, cadenaDe };
