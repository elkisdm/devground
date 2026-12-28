# Que ningún archivo vuelva a crecer sin que alguien lo decida

**Clasificación**: feat · mediano · riesgo medio (corre en cada commit de todos los proyectos) · conocido · `packages/{husky-config,cli,sdd}`
**Tier**: 2
**Origen**: pedido del 27-12-2026. Decisión: [ADR-0054](../adr/0054-trinquete-de-arquitectura.md), propuesto.
**Estado**: plan. Sin construir.

## Objetivo

Que los problemas de arquitectura con evidencia (ciclos, capas saltadas, archivos enormes) se detengan el día que aparecen, y que lo que ya está mal baje por prioridad.

## Criterios de aceptación

- [ ] Un archivo nuevo de 1.001 líneas no entra en un commit; uno de 1.000, sí.
- [ ] Uno de 5.798 en la línea base acepta 5.848 y rechaza 5.849. Al bajar a 3.000, su marca baja y no vuelve a subir.
- [ ] Un ciclo nuevo entre dos módulos no entra; los que ya existían no frenan nada.
- [ ] El mensaje dice qué pasó, el límite, de qué fuente sale y qué hacer, en menos de seis líneas.
- [ ] Menos de 2 segundos en un commit de 30 archivos de un monorepo de 5.700.
- [ ] Un agente recibe el mismo mensaje al guardar el archivo, no recién en el commit.
- [ ] Desaparecen los avisos de 400 líneas por archivo y 80 por función.

## Entregas

| # | Qué | Dónde |
| --- | --- | --- |
| 1 | `devground-arquitectura`: tamaño y parámetros, línea base que solo baja, excepciones con motivo y fecha | `packages/husky-config` |
| 2 | Ciclos y capas con `dependency-cruiser` en modo `shrink-only` | plantilla en `packages/cli` |
| 3 | Aviso al agente mientras escribe | `packages/cli`, instalación por máquina |
| 4 | Agente `arquitecto` y su corrida semanal | `packages/sdd/orchestration/agents` |
| 5 | Líneas de hoy en «Archivos a tocar» y la regla de las listas centrales | `packages/sdd/skill` |
| 6 | Retirar `max-lines` y `max-lines-per-function` del preset | `packages/eslint-config` (cambio mayor de versión) |

Piloto de dos semanas en un monorepo con las entregas 1 a 3. Se mide: cambios frenados, excepciones, archivos sobre 1.000 y divisiones que hubo que deshacer. Con eso se confirman o corrigen los números antes de llevarlo al resto.

## Escenarios

- **Renombrar**: un archivo grande que se mueve conserva su marca.
- **Partir**: uno de 4.000 que se divide en ocho de 500 pasa sin pedir nada.
- **Unir ramas**: en un choque de la línea base gana el número menor; un merge no se frena por lo que trae la otra rama.
- **Excepción vencida**: avisa, no bloquea, y entra en el informe del arquitecto.
- **Sin línea base**: se crea con lo de hoy y el primer commit pasa.
- **Sin node, o el medidor falla**: avisa y deja pasar.

## Revisión previa

- **Caminos**: commit, `--amend`, merge, rebase, renombre, borrado, agente que edita, proyecto recién adoptado.
- **Fallas**: un error del medidor nunca impide un commit.
- **Reutilización**: el patrón de línea base del ADR-0025 y el hook `pre-commit` de `husky-config`.
- **Consumidores**: proyectos con `husky-config`; los que tienen pasos propios en su `pre-commit` se integran a mano. Quien dependa de los avisos del ADR-0010 deja de verlos.
- **Afirmaciones**: README de `eslint-config`, `docs/usage.md`, el índice de ADRs y la auditoría `aud-limits`.

## Fuera

Partir los archivos de cada proyecto (va en cada uno, por prioridad), Swift y Python, y complejidad como bloqueo.
