#!/usr/bin/env sh

# ADR-0022: gate de cobertura — recordatorio SUAVE antes del push.
# Degradación EXPLÍCITA, nunca silenciosa, y NUNCA bloquea:
#   - hay script `test:coverage` + falla           -> avisa fuerte, DEJA pasar.
#   - no hay script `test:coverage`                -> no hace nada.
#   - SKIP_COVERAGE=1 git push                     -> se omite (escape rápido).
# El objetivo es que VEAS el estado del ratchet sin frenar tu flujo. Este hook no sabe
# si el CI del proyecto mide cobertura: no afirma nada sobre el CI.
if [ "${SKIP_COVERAGE:-0}" = "1" ]; then
  echo "  ! ADR-0022: comprobación de cobertura OMITIDA (SKIP_COVERAGE=1)."
  exit 0
fi

# ¿Existe el script test:coverage? (node lee package.json sin depender de jq)
if node -e "process.exit(((require('./package.json').scripts)||{})['test:coverage']?0:1)" 2>/dev/null; then
  echo "ADR-0022: verificando cobertura (aviso local, no bloquea)..."
  if ! npm run test:coverage --silent; then
    echo ""
    echo "  ! test:coverage falló (ADR-0022). Revisa arriba si fue una prueba, el entorno, la configuración o el umbral."
    echo "    Esto NO bloquea el push. Si tu CI corre test:coverage, también fallará ahí."
    echo "    Para omitir este aviso: 'SKIP_COVERAGE=1 git push'."
    echo "    Pídele a tu agente: \"Revisa por qué falla test:coverage y arréglalo sin bajar los umbrales. Agrega pruebas si quedó un comportamiento sin probar, no para subir el porcentaje\"."
    echo ""
  fi
fi

exit 0
