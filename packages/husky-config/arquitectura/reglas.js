// La regla de bloqueo y de marcas, sin git ni disco (ADR-0054).

/**
 * Marca que vale para un archivo. `antes` son sus líneas en HEAD (`null` si es
 * nuevo). Sin línea base en HEAD (adopción) manda la que se va a guardar; después
 * solo cuenta para lo que ya estaba sobre el límite, y gana la menor.
 */
function marcaVigente({ antes, enHead, enIndice, adopcion, limite }) {
  if (adopcion && enIndice !== undefined) return enIndice;
  if (antes === null || antes <= limite) return undefined;
  return Math.min(enHead ?? antes, enIndice ?? Infinity);
}

function permitido({ marca, excepcion, limite, margen }) {
  const porMarca = marca === undefined ? 0 : marca + margen;
  return Math.max(limite, porMarca, excepcion?.hasta ?? 0);
}

/** Bloquea solo si pasa lo permitido (nunca menor que el límite) y además creció. */
function bloquea({ ahora, antes, tope }) {
  return ahora > tope && ahora > (antes ?? 0);
}

/** La marca solo baja, y desaparece al llegar al límite. */
function marcaNueva({ marca, ahora, limite }) {
  if (marca === undefined || ahora <= limite) return undefined;
  return Math.min(marca, ahora);
}

module.exports = { marcaVigente, permitido, bloquea, marcaNueva };
