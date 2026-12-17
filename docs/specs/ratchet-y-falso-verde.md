# Corregir el ratchet que se cae y el falso «Todo verde»

**Clasificación**: `fix` · mediano · riesgo medio (se publica en npm) · conocido
**Tier**: 2 · **Origen**: revisión de la política de pruebas, 2026-12-17

## Objetivo

Que la cobertura funcione en proyectos con código crítico, que el mínimo no suba sin límite y que
ninguna herramienta diga «verde» cuando algo falló.

## Qué se reprodujo

- La plantilla de `devground-init` (`...CRITICAL_THRESHOLDS` + `autoUpdate: true`) falla con
  `TypeError: Cannot set properties of undefined (setting 'lines')` en cuanto un archivo de una ruta
  crítica supera su mínimo: Vitest reescribe el config con una transformación estática y no encuentra
  un glob que llega por spread. El piso global tampoco se guarda. Pasa en Vitest 5.0.3 y 3.2.7.
- Con los umbrales críticos copiados a mano, `autoUpdate: true` los sube hasta 100.
- `pruebas.sh --todo` con Turbo fallando imprime «0 archivo(s) de prueba fallando. Todo verde.»
  (sale con 1) y vacía `.pruebas/fallidas.txt`; después `--fallidas` sale con 0.

## Supuestos

1. Tope de 90 para las cuatro métricas, escrito en el config de cada proyecto (editable ahí).
2. Las ramas críticas parten en 85 y pueden subir hasta 90: `autoUpdate` no informa qué métrica procesa.
3. Un piso heredado mayor que 90 no baja.
4. Si no hay pruebas que correr, `pruebas.sh` lo dice y sale con 0 (cambios solo de documentación).

## Escenarios

| #   | Dado                                              | Cuando                    | Entonces                                                       |
| --- | ------------------------------------------------- | ------------------------- | -------------------------------------------------------------- |
| E1  | Proyecto nuevo con `src/auth` al 100 %            | corre `test:coverage`     | sale con 0 y guarda los pisos                                  |
| E2  | Cobertura global de 95 %                          | corre `test:coverage`     | guarda 90; la segunda corrida no cambia el archivo             |
| E3  | Piso heredado de 94                               | mide 95 %                 | conserva 94                                                    |
| E4  | Ramas críticas en 50 %                            | corre `test:coverage`     | falla por el umbral, sin `TypeError`                           |
| E5  | Turbo falla sin dejar reportes                    | `pruebas.sh --todo`       | sale con error, no dice «verde» y explica que falta el detalle |
| E6  | La última corrida falló sin detalle               | `pruebas.sh --fallidas`   | sale con error y pide repetir `--todo`                         |
| E7  | Un reporte está dañado o no corrió ninguna prueba | cualquier modo            | lo informa y no dice «Todo verde»                              |
| E8  | `test:coverage` falla por cualquier motivo        | `git push`                | avisa sin bloquear y sin afirmar qué hará el CI                |
| E9  | `~/.claude` vacío, o con una plantilla propia     | `devground-orchestration` | copia `encargo-reglas.md`, o respeta la existente              |

## Invariantes

- Los umbrales literales de la plantilla coinciden con `CRITICAL_GLOBS`/`CRITICAL_THRESHOLDS` del preset
  → una prueba los compara.
- Un piso nunca baja → E3.
- Una corrida fallida nunca dice «verde» → E5.

## Pre-mortem

- **Caminos**: proyectos nuevos en TS, JS y monorepo. Los existentes quedan fuera (el instalador no
  sobrescribe); el README del preset trae la receta.
- **Fallas**: un reporte ausente, dañado o vacío nunca cuenta como éxito. El hook sigue sin bloquear.
- **Simetrías**: se corrigen todos los modos de `pruebas.sh`, no solo `--todo`.
- **Reutilización**: `copyDirGuarded` ya copia sin sobrescribir.
- **Consumidores**: `validador` y spec-flow leen la salida de `pruebas.sh`; el código de salida de una
  corrida fallida no cambia.
- **Datos reales**: 29 configuraciones locales usan la forma defectuosa; 3 ya tienen código crítico.
- **Variantes**: Vitest 3.2.7 ignora la función de tope, pero con umbrales literales no se cae. El
  preset declara `vitest >=5.0.0`.
- **Afirmaciones**: se corrigen ADR-0025, los comentarios y el «CI SÍ lo va a rechazar» del hook.

## Ejecución

| #   | Tarea                      | Agente            | Archivos                                                  |
| --- | -------------------------- | ----------------- | --------------------------------------------------------- |
| 1   | Cobertura, E1–E4           | codex → ejecutor  | `packages/cli`, `packages/vitest-config`, ADR-0025        |
| 2   | Scripts, E5–E7 y E9        | codex → ejecutor  | `packages/sdd`, `.github/workflows/ci.yml`                |
| 3   | Hook, changeset y mapa, E8 | ejecutor-mecanico | `packages/husky-config`, `.changeset/`, `docs/codemap.md` |

Al integrar, `sync-orchestration.mjs` copia desde `~/.claude` hacia el repo: hay que llevar ahí el
`pruebas.sh` corregido.

## Fuera de alcance

- Reglas de pruebas, criterio de intermitentes y ADR-0052.
- Corregir proyectos existentes; pisos y CI de otros repos.

## Hallazgos durante la implementación

- Si `turbo ls --affected` fallaba, `pruebas.sh` no corría nada y decía «Todo verde». Ahora lo informa y
  sale con error.
- `--fallidas` solo repite una parte: cuando pasa, dice que pasan los archivos que habían fallado y que
  el resto no se volvió a correr, en vez de «Todo verde».
- El README de `husky-config` repetía que el CI exige la cobertura.

## Chequeo de cierre

| Escenario          | Prueba                                                                | Falla sin el arreglo                          |
| ------------------ | --------------------------------------------------------------------- | --------------------------------------------- |
| E1–E4              | `packages/cli/src/installers/vitest-ratchet.test.ts` (ejecuta Vitest) | sí, con `TypeError`                           |
| Literales = preset | mismo archivo, primer caso                                            | sí                                            |
| E5–E7              | `packages/sdd/orchestration/test/pruebas.test.py`                     | sí                                            |
| E8                 | `packages/husky-config/hooks.test.mjs`                                | sí                                            |
| E9                 | `packages/sdd/orchestration/test/setup-orchestration.test.py`         | sí (copia); conservar la propia ya se cumplía |

Typecheck, build, lint, pruebas y cobertura en verde en local. `machine.test.ts` superó su límite de 5 s
por la carga de la máquina; en `main` falla igual y con 60 s de margen pasa.
