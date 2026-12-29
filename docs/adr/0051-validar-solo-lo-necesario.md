# ADR-0051: Validar solo lo necesario — `pruebas.sh` y el agente `validador`

- **Estado**: Aceptado
- **Fecha**: 2026-12-09
- **Decisor**: Elkis
- **Aplica a**: skill spec-flow (Paso 3.5 y chequeo de cierre), agente `validador`, script `pruebas.sh` (`@devground/sdd`, instalado por `devground-orchestration` en `~/.claude/scripts/`)
- **Extiende**: [ADR-0040](0040-plan-de-ejecucion-por-agentes-y-contexto-acotado.md), [ADR-0025](0025-coverage-ratchet.md)

## Contexto

Elkis, 2026-12-09: «estamos perdiendo demasiado tiempo en validaciones completas». Medido ese
día en Qodex (monorepo turbo + vitest, 18 paquetes):

- El chequeo de cierre de spec-flow pedía «la suite completa» en cada cambio Tier 1+, y el
  orquestador la repetía tras cada arreglo.
- `turbo run test` corta en el primer paquete que falla: los demás quedan sin correr y hay que
  relanzar todo para saber de ellos.
- Una prueba que falló una vez en la suite y pasó sola 5 de 5 obligó a repetir la suite.
- vitest no recuerda qué archivos fallaron: no había forma de repetir solo eso.

Las herramientas ya resolvían la mitad: `turbo --affected` (paquetes con cambios frente a la
rama base), la caché de turbo (un paquete que pasó con las mismas entradas no se repite) y
`vitest --changed` / `vitest related` (solo las pruebas que importan un archivo cambiado).

## Decisión

1. **`pruebas.sh`** (un script, cuatro modos): `<archivo>…` (relacionadas, solo su paquete;
   vuelta rápida), sin argumentos (paquetes afectados y, en cada uno, solo las pruebas
   afectadas; hito), `--fallidas` (solo los archivos que fallaron en la corrida anterior,
   guardados en `.pruebas/fallidas.txt`) y `--todo` (turbo con `--continue`). Cada corrida
   escribe un reporte JSON por paquete y deja la lista de fallidas.
2. **Agente `validador`** (Haiku · low, sin permiso de edición): elige el modo más chico que
   responde la pregunta, separa fallos reales de intermitentes (3 corridas aisladas) y
   devuelve un veredicto de 12 líneas. No arregla código.
3. **spec-flow**: el chequeo de cierre pide pruebas afectadas, typecheck y lint, no la suite
   completa. Un fallo se arregla y se repite solo lo que falló. La suite completa corre una
   vez, antes de mezclar a `main`, y solo si el CI no corre.

## Consecuencias

- Un cambio que toca un índice (`index.ts`) o el esquema de la base arrastra casi todo: ahí
  el modo afectadas se parece a la suite completa, y es lo esperado (medido en Qodex: un
  cambio en `guardas-qr.ts` arrastraba 241 archivos de la api por los índices). Por eso el
  modo de archivo se limita al paquete del archivo; los dependientes se cubren en el hito.
- La señal de regresión cruzada se mueve al hito y al CI. Una prueba intermitente queda
  anotada en vez de esconderse tras repeticiones.
- `.pruebas/` se agrega a `.git/info/exclude` de cada repo la primera vez.

## Enmienda 2026-12-17

Una prueba que falla en la corrida y pasa sola deja de llamarse intermitente: es sospechosa y se busca su
causa antes de mezclar ([ADR-0052](0052-probar-comportamiento-no-funciones.md)). Sigue sin repetirse la suite por ella.

## Enmienda 2026-12-29

La suite completa antes de mezclar deja de ser un paso fijo: depende de lo que toca el cambio
([ADR-0055](0055-suite-completa-segun-el-riesgo.md)).

## Alternativas consideradas

- **Solo `vitest --changed` en el pre-push**: no sirve en monorepos sin saber qué paquetes
  tocar, y no resuelve repetir lo que falló.
- **`vitest --bail`**: corta antes, pero esconde los demás fallos y obliga a más corridas.
- **Shards en paralelo**: más núcleos, el mismo trabajo; la Mac ya va al tope de 4 núcleos por
  corrida porque varias sesiones corren a la vez.
