// Patrones de rutas: `**`, `*`, `?` y `{a,b}`. Lo demás es literal, también los
// corchetes y paréntesis de rutas como `app/(panel)/[id]/page.tsx`.

const EXTENSIONES_CODIGO = /\.(?:[cm]?[jt]s|[jt]sx)$/;

const COMODINES = { '**/': '(?:.*/)?', '**': '.*', '*': '[^/]*', '?': '[^/]' };

function escapar(texto) {
  return texto.replace(/[.+^$()|[\]\\{}]/g, '\\$&');
}

function aExpresion(patron) {
  const cuerpo = patron.replace(/\*\*\/|\*\*|\*|\?|\{[^{}]*\}|[^*?{]+|./g, (parte) => {
    if (Object.hasOwn(COMODINES, parte)) return COMODINES[parte];
    if (parte.length > 1 && parte.startsWith('{')) {
      return `(?:${parte.slice(1, -1).split(',').map(escapar).join('|')})`;
    }
    return escapar(parte);
  });
  return new RegExp(`^${cuerpo}$`);
}

/** Devuelve el filtro de «esta ruta se mide» según `incluir` y `excluir`. */
function filtroDeRutas({ incluir, excluir }) {
  const dentro = incluir.map(aExpresion);
  const fuera = excluir.map(aExpresion);
  return (ruta) => dentro.some((r) => r.test(ruta)) && !fuera.some((r) => r.test(ruta));
}

module.exports = { EXTENSIONES_CODIGO, escapar, filtroDeRutas };
