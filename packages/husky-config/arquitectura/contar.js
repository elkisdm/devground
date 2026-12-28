// Líneas de código: ni blancos ni líneas que son solo comentario (ADR-0054).
// Un bloque solo se abre si la línea empieza con él (`/*` o `{/*`): así un `/*`
// dentro de una cadena o de una expresión regular no se traga el archivo.

/** Quita los comentarios del principio de la línea y dice si quedó un bloque abierto. */
function sinComentario(linea, abierto) {
  let resto = linea.trim();
  let bloque = abierto;
  for (;;) {
    if (bloque) {
      const fin = resto.indexOf('*/', bloque.desde);
      if (fin < 0) return { resto: '', bloque: { jsx: bloque.jsx, desde: 0 } };
      resto = resto.slice(fin + 2).trim();
      if (bloque.jsx && resto.startsWith('}')) resto = resto.slice(1).trim();
      bloque = null;
    }
    if (resto.startsWith('//')) return { resto: '', bloque: null };
    if (resto.startsWith('/*')) bloque = { jsx: false, desde: 2 };
    else if (resto.startsWith('{/*')) bloque = { jsx: true, desde: 3 };
    else return { resto, bloque: null };
  }
}

function contarLineas(texto) {
  let bloque = null;
  let lineas = 0;
  for (const linea of texto.split('\n')) {
    const actual = sinComentario(linea, bloque);
    bloque = actual.bloque;
    if (actual.resto) lineas += 1;
  }
  return lineas;
}

module.exports = { contarLineas };
