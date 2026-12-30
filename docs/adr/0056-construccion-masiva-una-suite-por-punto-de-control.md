# ADR-0056: En construcción masiva se unifica y corre una sola suite por punto de control

- **Estado**: Aceptado
- **Fecha**: 2026-12-30
- **Decisor**: Elkis
- **Aplica a**: todos los proyectos con varias sesiones o agentes en la misma máquina; skill spec-flow, agente `validador`
- **Complementa**: [ADR-0051](0051-validar-solo-lo-necesario.md) y [ADR-0055](0055-suite-completa-segun-el-riesgo.md)

## Contexto

Elkis, 2026-12-30: «cuando estemos así en fase de construcción masiva, a menos que pida publicar, prefiero trabajar en
todos los cambios con los agentes, unificar, y solo hacer una suite en ciertos checkpoints; me están petando el
computador todo el rato».

Los ADR-0051 y 0055 dicen qué corre **un** cambio. No dicen qué pasa cuando hay muchos a la vez: cada sesión cumple la
regla por su cuenta y la suma satura la máquina. Medido ese día en una Mac de 18 núcleos:

- Dos sesiones corrían a la vez las suites de sus ramas, más tres revisiones de tipos de otros árboles: carga entre 50 y 100.
- Una de esas suites llevaba 30 minutos sin terminar.
- Cuatro archivos de prueba de una tercera sesión no terminaron en 5 minutos.

## Decisión

Hay **construcción masiva** cuando varias sesiones o agentes construyen a la vez en la misma máquina y nadie pidió publicar.
Mientras dure:

1. **Cada sesión o agente corre solo la prueba nueva o la del archivo tocado**: `pruebas.sh <archivo>`. Ni suite completa,
   ni modo afectadas, ni una base de datos propia si la prueba no la necesita.
2. **Cada rama se cierra con commit y una nota** en el tablero del proyecto (o en el informe al orquestador) que dice qué
   se corrió y qué falta validar. Eso es «construida», no «lista para publicar».
3. **Las ramas se unen en una sola** y ahí corre **una** validación para todas, en el modo que pide la fila más exigente del
   lote según el ADR-0055. Lo que falla se arregla y se repite solo con `--fallidas`.
4. **Puntos de control**: al unir un lote de ramas y antes de publicar. Entre uno y otro no hay validaciones amplias.
5. **Nunca dos validaciones amplias a la vez en la misma máquina.** Antes de lanzar una se mira la carga y si ya hay otra
   (`uptime`; `ps` por `vitest` y `turbo`). Si la hay, se espera o se suma la rama a ese lote. No se detiene la de otra sesión:
   se le avisa.

Si Elkis pide publicar un cambio, ese cambio sale de este modo y sigue el ADR-0055.

## Consecuencias

- La máquina queda disponible para trabajar y las pruebas dejan de fallar solo por tiempo agotado.
- Una falla entre ramas se ve al unir y no en cada rama. Cuesta un poco más saber de cuál viene: por eso la nota de cada
  rama dice qué falta validar.
- Dinero, permisos y base de datos no pierden protección: su prueba de invariante se escribe y se corre al construir, y la
  suite completa corre antes de publicar.
- Un lote demasiado grande vuelve lenta la búsqueda de una falla. Si al unir hay conflictos en varias ramas, se parte el lote.

## Alternativas consideradas

- **Bajar el tope de núcleos por corrida**: ya existe (4 por corrida) y no alcanza, porque el problema es cuántas corridas hay.
- **Un candado global que ponga las suites en fila**: evita el choque, pero sigue corriendo una suite por rama. Puede sumarse
  después para hacer cumplir el punto 5; hoy no está construido.
- **Dejar todo al CI**: donde el CI corre la suite, el punto de control es el CI. Varios repos no lo tienen.
