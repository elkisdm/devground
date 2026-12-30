# ADR-0055: La suite completa se gana por riesgo, no por costumbre

- **Estado**: Aceptado
- **Fecha**: 2026-12-29
- **Decisor**: Elkis
- **Aplica a**: todos los proyectos; skill spec-flow (chequeo de cierre), agente `validador`, script `pruebas.sh`
- **Enmienda**: [ADR-0051](0051-validar-solo-lo-necesario.md), punto 3 («la suite completa corre una vez, antes de mezclar a `main`»)

## Contexto

Elkis, 2026-12-29: «¿siempre es obligatorio correr una suite completa, si solo se está modificando una pequeña parte?…
últimamente subir un cambio demora demasiado».

El ADR-0051 sacó la suite completa del desarrollo, pero la dejó como paso fijo antes de cada mezcla a `main` cuando el CI
no corre. Medido ese día en un monorepo grande, con unas 75.000 pruebas:

- Una pasada completa tardó 40 minutos.
- Con varias sesiones en la misma máquina, 13 de las 23 fallas fueron solo por tiempo agotado y hubo que repetirlas.
- En un cambio ancho (base de datos, dinero y piezas compartidas) sí encontró fallas reales fuera de lo que se miraba.

El costo es el mismo para un texto que para una migración; el riesgo, no.

## Decisión

1. **Antes de mezclar o publicar, se corre según lo que toca el cambio:**

   | El cambio toca | Se corre |
   | --- | --- |
   | Texto, estilo, documentación con código, una pantalla | `pruebas.sh <archivos>`, tipos y lint |
   | La lógica de una sección | `pruebas.sh` (todo lo que usa ese código), tipos y lint |
   | Base de datos o migraciones, dinero, permisos o acceso, piezas compartidas, dependencias, configuración de compilación o de pruebas | `pruebas.sh --todo`, **una vez** |

   «Pieza compartida» es lo que usan varias secciones o paquetes: componentes del sistema de diseño, menú y marco,
   utilidades comunes, contratos entre paquetes. Un cambio que cae en dos filas usa la de más abajo. Si no está claro, también.

2. **Una vez es una vez.** Si `main` avanzó después de la suite, se une y se corren solo las afectadas por la unión. Lo que
   falla se arregla y se repite solo con `--fallidas`.
3. **Una suite completa cada noche** sobre `main`, en cada proyecto que la tenga programada, para lo que las afectadas no
   vean. Lo que aparezca ahí se atiende antes que el trabajo nuevo. Sin suite nocturna, la regla vale igual: la completa se
   corre a mano al menos una vez por semana de trabajo.
4. **Se dice qué se corrió.** Quien publica nombra la fila y el comando. «Pruebas en verde» sin decir cuáles no alcanza.

## Consecuencias

- Un cambio chico se publica en minutos y la máquina compartida queda libre.
- Una falla lejana en un cambio chico puede verse al día siguiente y no antes de publicar. Se acepta: dinero, permisos y
  base de datos siguen con la suite completa.
- Un índice o el esquema de la base arrastra casi todo aun en modo afectadas (ADR-0051): es lo esperado.
- Sigue vigente que una prueba que falla y después pasa sola es sospechosa ([ADR-0052](0052-probar-comportamiento-no-funciones.md)).

## Alternativas consideradas

- **Mantener la suite completa en cada mezcla**: es lo que se corrige.
- **Solo afectadas, siempre**: una migración o un permiso rompen cosas que ningún `import` conecta.
- **Dejar todo al CI**: es lo mejor donde corre; varios repos no lo tienen, y ahí manda esta tabla. Donde el CI corre la
  suite, no se repite en local.
