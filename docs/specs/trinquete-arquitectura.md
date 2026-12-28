# Que ningún archivo vuelva a crecer sin que alguien lo decida

**Clasificación**: feat · mediano · riesgo medio (corre en cada commit de todos los proyectos) · conocido · `packages/{husky-config,cli,sdd}`
**Tier**: 2
**Origen**: pedido del 27-12-2026. Decisión: [ADR-0054](../adr/0054-trinquete-de-arquitectura.md), propuesto.
**Estado**: entregas 1 a 3 en piloto desde el 27-12-2026; 4 y 5 escritas, sin publicar en npm; la 6 espera los resultados.

## Objetivo

Que los problemas de arquitectura con evidencia (ciclos, capas saltadas, archivos enormes) se detengan el día que aparecen, y que lo que ya está mal baje por prioridad.

## Criterios de aceptación

- [ ] Un archivo nuevo de 1.001 líneas no entra en un commit; uno de 1.000, sí.
- [ ] Uno de 5.798 en la línea base acepta 5.848 y rechaza 5.849. Al bajar a 3.000, su marca baja y no vuelve a subir.
- [ ] Un ciclo nuevo entre dos módulos no entra; los que ya existían no frenan nada.
- [ ] El mensaje dice qué pasó, el límite, de qué fuente sale y qué hacer, en menos de seis líneas.
- [ ] El tamaño tarda menos de 1 segundo en un commit de 30 archivos; los ciclos, menos de 5 en un paquete de 1.300 módulos, y solo corren en los paquetes tocados.
- [ ] Un comentario o una línea en blanco no suma.
- [ ] Un agente recibe el mismo mensaje al guardar el archivo, no recién en el commit.
- [ ] Desaparecen los avisos de 400 líneas por archivo y 80 por función.

## Entregas

| #   | Qué                                                                                                                            | Dónde                                              |
| --- | ------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------- |
| 1   | `devground-arquitectura`: tamaño, línea base que solo baja, excepciones con motivo y fecha                                     | `packages/husky-config`                            |
| 2   | Ciclos y capas con `dependency-cruiser` en modo `shrink-only`                                                                  | plantilla en `packages/cli`                        |
| 3   | Aviso al agente mientras escribe                                                                                               | `packages/cli`, instalación por máquina            |
| 4   | Agente `arquitecto` y su corrida semanal                                                                                       | `packages/sdd/orchestration/agents`                |
| 5   | Líneas de hoy en «Archivos a tocar» y la regla de las listas centrales                                                         | `packages/sdd/skill`                               |
| 6   | Parámetros por función con `max-params` de ESLint y sus supresiones; retirar `max-lines` y `max-lines-per-function` del preset | `packages/eslint-config` (cambio mayor de versión) |

Piloto de dos semanas en un monorepo con las entregas 1 a 3. Se mide: cambios frenados, excepciones, archivos sobre 1.000 y divisiones que hubo que deshacer. Con eso se confirman o corrigen los números antes de llevarlo al resto.

## Diseño del piloto

Un binario sin dependencias propias, `devground-arquitectura`, en `packages/husky-config/arquitectura/`. En el proyecto deja una carpeta `arquitectura/` versionada:

- `config.json`: `limite` (1000), `margen` (50), `incluir`, `excluir`, `paquetes` (carpetas donde se buscan ciclos).
- `linea-base.json`: `{ "ruta": lineas }`, ordenado por ruta.
- `excepciones.json`: `{ "ruta": { "hasta": lineas, "motivo", "revisar": "AAAA-MM-DD" } }`.
- `ciclos/<paquete>.json`: línea base de ciclos y capas que encontró `dependency-cruiser`.

| Comando       | Qué hace                                                                                                                                  |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `iniciar`     | Crea la configuración y las líneas base con lo de hoy. No pisa lo que existe                                                              |
| `verificar`   | Revisa lo que está en el índice de git. Sale con 1 si algo falla                                                                          |
| `hook-agente` | Lee por la entrada estándar el evento de Claude Code al editar; si el archivo pasa lo permitido, devuelve el mensaje al agente (salida 2) |
| `informe`     | Lista los archivos sobre el límite, los ciclos y las excepciones vencidas                                                                 |

Un archivo bloquea solo si se cumplen las tres: pasa el límite, pasa lo permitido (su marca más el margen, o su excepción) y **creció** respecto de `HEAD`. Así, achicar o tocar sin agrandar siempre pasa. Si el archivo ya estaba sobre el límite y no tiene marca, su marca es el tamaño que tenía en `HEAD`.

La marca baja sola al achicar el archivo, y desaparece cuando queda en el límite o menos; el comando agrega `linea-base.json` al commit. Nada en el comando sube una marca.

Reglas de ciclos:

- Cada paquete sigue e informa solo sus propios módulos, con rutas desde la raíz, también en su línea base; un ciclo que cruza dos paquetes queda fuera del piloto.
- El fallo de un paquete avisa por ese paquete y no apaga la revisión de los demás, ni en `iniciar`, ni en `verificar`, ni en `informe`.
- Los ciclos nuevos que comparten archivos son un solo nudo y se muestra uno, el más corto.
- Los ciclos de la línea base que comparten archivos forman un grupo conocido: uno es conocido si todos sus archivos están en un mismo grupo, y la línea base se reescribe con los conocidos que hay hoy, así que nunca entra uno con un archivo ajeno.

## Invariantes

1. Ninguna secuencia de commits deja un archivo por encima de su marca más baja más el margen, salvo con excepción → prueba que achica, vuelve a crecer y crece de a poco.
2. Un error del medidor nunca impide un commit → prueba con configuración rota, sin `dependency-cruiser` y sin git.
3. Lo revisado es lo que se va a guardar, no lo que hay en disco → prueba con cambios sin preparar.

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

## Resultado sobre un monorepo real (14 días, 400 cambios)

- Tamaño: frenó 75 cambios (19 %), en pocos archivos que concentran casi todo; 0,2 s por cambio. Conviene dividir esos primero, no subir el límite.
- Ciclos: 9 nudos nuevos en el período; 1 a 2 s por paquete.
- La primera versión repetía cada ciclo en cada aplicación que lo importaba y un paquete mal configurado apagaba a otro. Lo mostró la historia real, no las pruebas.

## Fuera

Partir los archivos de cada proyecto (va en cada uno, por prioridad), Swift y Python, y complejidad como bloqueo.
