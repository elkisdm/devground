# ADR-0052: Probar comportamiento, no funciones

- **Estado**: Propuesto
- **Fecha**: 2026-12-17
- **Decisor**: Elkis
- **Aplica a**: `AGENTS.md` y `PROMPT.md` (`@devground/agents-md`), skill spec-flow, agentes y plantilla de encargos (`@devground/sdd`)
- **Enmienda**: [ADR-0025](0025-coverage-ratchet.md) (para qué sirve el piso), [ADR-0051](0051-validar-solo-lo-necesario.md) (pruebas intermitentes)

## Contexto

Revisión de la política de pruebas del 17 de diciembre de 2026, sobre el repo y los proyectos que lo usan:

- spec-flow y los ejecutores pedían una prueba por cada función y ruta nueva. Eso ata las pruebas a la
  forma del código: un refactor las rompe sin que cambie nada para quien lo usa.
- Con pisos cercanos al 100 %, la cobertura pasó de señal a meta: hubo commits solo para «dejar holgura
  sobre los pisos».
- «Prueba primero» se exigía igual para todo, también donde no hay un comportamiento nuevo que definir.
- Una prueba que fallaba en la corrida y pasaba sola tres veces se daba por intermitente. Pero pasar sola
  es justo lo que hace una prueba que depende de otra: estado compartido, orden o base sin limpiar.

## Decisión

1. **Se prueba comportamiento.** Cada comportamiento nuevo o cambiado lleva su prueba, con el caso de error
   o borde que importa, desde donde lo usa quien lo consume. Una función interna queda probada a través de
   él. Se prueba aparte cuando tiene reglas propias que desde afuera no se alcanzan bien.
2. **TDD según el cambio.**

   | Cambio                            | Qué se hace                                                                 |
   | --------------------------------- | --------------------------------------------------------------------------- |
   | Arreglo                           | Primero la prueba que reproduce el error                                    |
   | Comportamiento nuevo o cambiado   | Primero la prueba del contrato                                              |
   | Dinero, leads, auth o invariantes | Siempre prueba primero, y se ve fallar al quitar el arreglo o la protección |
   | Refactor                          | Las pruebas existentes no cambian; si falta red, se agrega antes de tocar   |
   | Exploración                       | Sin pruebas mientras se explora; antes de quedarse, cumple lo de arriba     |
   | Visual, docs o configuración      | Sin pruebas nuevas si no hay lógica; se dice en una línea                   |

3. **Integridad de las pruebas.** Para que una corrida pase no se borra, omite ni debilita una prueba, no se
   baja un umbral y no se excluyen archivos de la medición. Si una prueba quedó obsoleta, se cambia y se
   dice qué comportamiento cambió. No se escriben pruebas solo para subir el porcentaje.
4. **La cobertura es una señal.** El piso avisa que algo quedó sin probar. No demuestra que esté bien
   probado.
5. **Una prueba que falla y después pasa sola es sospechosa, no intermitente.** Se informa con la prueba, el
   error y lo que se vio. Antes de mezclar se busca la causa o queda anotada con responsable. Si toca dinero,
   leads o auth, bloquea la mezcla. Sigue sin repetirse la suite completa por ella (ADR-0051).

## Consecuencias

- Hay menos pruebas que se rompen con un refactor, y el porcentaje puede subir más lento.
- «Comportamiento» pide más criterio que «cada función». Los criterios de aceptación y los escenarios del
  brief son la lista concreta.
- Las sospechosas cuestan trabajo que antes se saltaba.
- Nada de esto se verifica automáticamente: son reglas para personas y agentes. Los proyectos existentes
  conservan su `AGENTS.md`.

## Alternativas consideradas

- **Mantener una prueba por función**: es fácil de revisar, pero premia la cantidad.
- **Mutación automatizada**: mide mejor la calidad, pero cuesta mucho tiempo de máquina. Queda la
  verificación manual de invariantes que spec-flow ya pide.
- **Reintentar solas las pruebas que fallan** (`retry` de Vitest): esconde la causa.
- **Un archivo de política y un ejecutable propios** (`.devground/testing.json`, `devground-coverage`):
  Vitest ya cubre el tope y las rutas críticas en su configuración.
