# ADR-0054: Proteger la arquitectura con reglas que tienen fuente y un trinquete

- **Estado**: Propuesto (piloto autorizado el 2026-12-27; pasa a Aceptado con sus resultados)
- **Fecha**: 2026-12-27
- **Decisor**: Elkis Daza
- **Aplica a**: `@devground/husky-config`, `@devground/eslint-config`, `@devground/cli`, `@devground/sdd` y los proyectos JS/TS que los adopten. Reemplazaría al [ADR-0010](0010-limite-tamano-modulo-funcion.md).

## Contexto

El ADR-0010 fijó 400 líneas por archivo y 80 por función, como aviso. En un monorepo en producción, escrito casi todo por agentes, un archivo pasó de 200 a 1.200 líneas en una semana y a 3.900 en once; otro llegó a 20.500. 482 de 5.770 archivos superan las 400. La regla existía y no cambió nada:

1. Era un aviso, y un aviso no detiene a un agente.
2. El bloqueo dependía del CI, que en ese proyecto no corre.
3. Los números no tenían fuente: «son heurísticos», decía el propio ADR. Con 482 archivos en falta, nadie los tomó en serio.

Antes de endurecerla había que responder si un archivo largo es malo.

### Qué dice la evidencia

| Pregunta                             | Respuesta                                                                                                                                                                                                                                              | Fuente                                                                                                                                                                                                                             |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ¿Más de 400 líneas es malo?          | **No está demostrado.** Un archivo más largo tiene más errores porque tiene más código. Por línea ocurre lo contrario: los módulos chicos son proporcionalmente más propensos a defectos, en diez productos abiertos y con réplica en software cerrado | [Koru y otros, 2008](https://link.springer.com/article/10.1007/s10664-008-9080-x), [réplica](https://www.researchgate.net/publication/272361584_Replicating_and_Re-Evaluating_the_Theory_of_Relative_Defect-Proneness) (resúmenes) |
| ¿Hay una norma?                      | Sí, para archivos: **1.000 líneas** como valor por defecto, ajustable (CWE-1080, medida de mantenibilidad de ISO/IEC 5055). No encontramos una para funciones                                                                                          | [CWE-1080](https://cwe.mitre.org/data/definitions/1080.html), [CISQ](https://www.it-cisq.org/coding-rules/)                                                                                                                        |
| ¿Qué hacen las guías grandes?        | Google no fija máximo. En Go desaconseja archivos de «many thousands of lines» y también «many tiny files». En TypeScript, sobre unas 40 líneas pide pensar si conviene dividir la función, sin límite duro                                            | [Go](https://google.github.io/styleguide/go/best-practices.html), [TypeScript](https://google.github.io/styleguide/tsguide.html)                                                                                                   |
| ¿Dividir de más hace daño?           | Sí, según Ousterhout: piezas tan unidas que hay que leerlas juntas. Es argumento, no experimento                                                                                                                                                       | [APOSD vs Clean Code](https://github.com/johnousterhout/aposd-vs-clean-code)                                                                                                                                                       |
| ¿Los ciclos entre módulos son malos? | Los componentes en ciclos concentran la mayoría de los defectos. También está en la norma (CWE-1047)                                                                                                                                                   | [Oyetoyan y otros, 2013](https://www.sintef.no/en/publications/publication/1061195/) (resumen), [CWE-1047](https://cwe.mitre.org/data/definitions/1047.html)                                                                       |
| ¿Qué anticipa defectos?              | Cuánto cambia un componente **en relación con su tamaño**, no el tamaño ni el cambio absoluto: distinguió los propensos a fallar con 89 % de acierto en Windows Server 2003                                                                            | [Nagappan y Ball, 2005](https://www.microsoft.com/en-us/research/wp-content/uploads/2016/02/icse05churn.pdf)                                                                                                                       |
| ¿Cambia algo con agentes de IA?      | Leer más código cuesta más. En tareas sintéticas el acierto cae al crecer el código que hay que comprender; al buscar, no. Un estudio de 465 cambios asocia más líneas con más tokens. No prueban un umbral                                            | [2610.10610](https://arxiv.org/html/2610.10610), [2610.21914](https://arxiv.org/html/2610.21914v1) (prepublicaciones)                                                                                                              |

Lo medimos en el mismo monorepo, en 60 días: 5,3 arreglos por cada 1.000 líneas en los archivos de más de 1.000, 4,7 en los de 400 a 600 y 9,3 en los de menos de 100. Coincide con Koru.

**Conclusión:** el tamaño no es el defecto. Un archivo enorme es caro de leer, choca entre ramas y suele ser la huella de otra cosa: un punto por el que pasa todo. Se limita el extremo, no los 400, y se vigilan las dependencias, donde la evidencia es mejor.

### Cómo se aplican estas reglas hoy

- Lo medible bloquea; un agente revisor parte aconsejando («Keep hard gates deterministic», [InfoQ, 2026](https://infoq.com/articles/agentic-fitness-functions-evolutionary-architecture)).
- El control corre mientras el agente escribe y dice cómo corregir; sin esa instrucción, el agente tendía a subir el umbral ([Böckeler, 2026](https://martinfowler.com/articles/sensors-for-coding-agents.html)).
- Se tolera lo existente y se frena lo nuevo. A Shopify le sirvió para no sumar dependencias; le falló cuando las listas crecieron sin control y nadie sabía cómo corregir ([Packwerk, 2024](https://railsatscale.com/2024-01-26-a-packwerk-retrospective/)).

## Decisión

### Reglas

| Regla                       | Valor inicial | De dónde sale                                      | Efecto                                |
| --------------------------- | ------------- | -------------------------------------------------- | ------------------------------------- |
| Ciclos nuevos entre módulos | 0             | CWE-1047, Oyetoyan                                 | Bloquea                               |
| Saltarse una capa declarada | 0 nuevos      | CWE-1054                                           | Bloquea, si el proyecto declaró capas |
| Líneas por archivo          | 1.000         | CWE-1080                                           | Bloquea                               |
| Parámetros por función      | 7             | CWE-1064                                           | Bloquea en funciones nuevas           |
| Complejidad por función     | 20            | valor por defecto de ESLint; la evidencia es mixta | Informa al agente arquitecto          |
| Líneas por función          | sin límite    | ninguna norma lo fija                              | Se retira la regla de 80              |
| 400 líneas por archivo      | —             | sin evidencia                                      | Se retira el aviso                    |

Todos son ajustables por proyecto. Cambiar uno exige escribir por qué.

### Trinquete

Lo que hoy incumple queda en una línea base versionada que **solo baja**. Un archivo sobre 1.000 puede crecer 50 líneas en total, para arreglos chicos; después, lo nuevo va en otro archivo. Las 50 son criterio propio: sin margen se habría frenado el 24 % de los cambios de dos semanas (447 de 1.808). Una excepción lleva motivo y fecha de revisión, y la decide una persona. No cuentan pruebas, migraciones ni código generado.

Se cuentan líneas de código, sin blancos ni comentarios, como dice la norma: contar comentarios premiaría borrarlos. En el monorepo medido eso baja de 54 a 33 archivos sobre 1.000.

Para los tamaños se usa un medidor propio: las supresiones de ESLint cuentan violaciones por archivo y `max-lines` da una sola, así que uno de 5.000 líneas podría llegar a 9.000 sin aviso. Para ciclos y capas, `dependency-cruiser` con una línea base propia que también solo baja (la suya compara ciclo por ciclo y repite un mismo nudo varias veces), solo en los paquetes que toca el commit (entre 1 y 3 segundos por paquete). Los ciclos que solo existen por tipos no cuentan: desaparecen al compilar.

### Agente `arquitecto`

Solo lectura, una vez por semana o a pedido; nunca bloquea ni edita. Ordena por cambio relativo al tamaño, ciclos y complejidad, y para los cinco primeros responde qué responsabilidades se mezclan y por qué todo pasa por ahí. También dice qué está **demasiado** dividido. Entrega un solo brief, el de mayor beneficio, con la prueba de que nada cambió.

### Antes de escribir

- En spec-flow, «Archivos a tocar» lleva las líneas de hoy; si el cambio pasa un límite, el brief dice cómo se divide.
- Una lista central que crece con cada función (trabajos, rutas, herramientas, tablas) se organiza por dominio desde el segundo dominio.
- Se divide por responsabilidad, nunca para cumplir el número. Si para entender una parte hay que leer la otra, van juntas.

## Consecuencias

**Positivas**: cada regla tiene fuente o dice que es criterio; de cientos de avisos ignorados se pasa a pocas reglas que frenan; funciona sin CI.

**Negativas**

- Un archivo de 900 líneas mal hecho pasa. Lo ve el agente arquitecto, no el bloqueo.
- Partir por partir para no llegar a 1.000. El arquitecto también revisa eso.
- `--no-verify` se salta el hook. El arquitecto lo detecta después.
- Dos semanas del mismo monorepo habrían pedido decidir en 44 archivos: 26 grandes que crecieron más de 50 líneas y 18 que cruzaron las 1.000. Es trabajo real, que hoy se acumula.

## Alternativas consideradas

1. **Subir el aviso de 400 a error**: sin evidencia, y habría tocado el 52 % de los cambios.
2. **Solo un agente que revise cada cambio**: caro y variable; las fuentes lo recomiendan para el juicio, no para lo medible.
3. **SonarQube o CodeScene**: cubren parte, con otro servicio y costo. La cifra más citada, 15 veces más defectos en código de baja calidad ([Code Red](https://arxiv.org/abs/2203.04374)), usa la métrica del propio proveedor y mide defectos por archivo.

## Límites de esta investigación

No abrimos el texto de ISO/IEC 5055, que es de pago: los valores salen de las fichas de CWE, que citan la medida de CISQ. De Koru y Oyetoyan leímos los resúmenes. Los estudios de defectos son asociaciones, no causas, y casi todos son anteriores a los agentes de IA. No encontramos ninguno que muestre que partir un archivo, sin cambiar nada más, reduzca errores.
