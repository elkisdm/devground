# ADR-0053: Las pruebas con base de datos limpian solo lo que usaron

- **Estado**: Propuesto
- **Fecha**: 2026-12-17
- **Decisor**: Elkis
- **Aplica a**: `AGENTS.md` y `PROMPT.md` (`@devground/agents-md`) y todo proyecto con pruebas contra una base real
- **Extiende**: [ADR-0051](0051-validar-solo-lo-necesario.md) (cuánto se corre); este trata de cuánto cuesta cada prueba

## Contexto

Medido el 17 de diciembre de 2026 en un monorepo propio (Vitest y Postgres 18, 311 tablas, unas 19.000
pruebas con base). La Mac estaba cargada con otras sesiones.

- Antes de cada prueba se vaciaban todas las tablas con un `TRUNCATE`: 643 ms, aunque la prueba hubiera
  escrito en dos o tres.
- Borrar solo las tablas con datos tomó unos 4 ms en la misma base.
- Con 4 procesos, vaciar tablas suma cerca de 50 minutos por suite completa (estimado con esas cifras).
- Cada archivo clonaba una base propia, también los que no la usan: 203 de 777 en el paquete más grande.
- Ya corrían en paralelo. Sumar procesos rendía poco, porque todos esperaban al mismo Postgres.

El costo crece con cada tabla nueva, sin que nadie cambie una prueba.

## Decisión

1. **Limpiar solo lo usado.** Entre pruebas se borran las tablas con datos, no todas. En Postgres,
   `pg_relation_size(oid) > 0` las encuentra sin leerlas.
2. **Base propia por proceso, solo para quien la usa.** Se clona de una plantilla ya migrada. Un archivo sin
   base no espera ni crea una. Nunca una base compartida con un candado global.
3. **Postgres de pruebas desechable**: en memoria y sin `fsync`.
4. **Los procesos en paralelo se eligen midiendo.** Primero se baja el costo por prueba y después se comparan
   varios números. Queda el más rápido que no produce fallas por tiempo agotado, dentro del tope de la máquina.
5. **Una suite lenta se mide antes de esperarla o repartirla**: cuánto va en preparar, limpiar y probar.
6. **Acelerar no cambia lo que se prueba.** Antes y después pasan las mismas pruebas, y ninguna se omite.

### Cuidados con Postgres

- `DELETE` no reinicia las secuencias. Si una prueba depende del número, se reinicia esa secuencia.
- Para borrar sin orden de claves foráneas ni disparadores, `session_replication_role = replica` dentro de la
  transacción de limpieza. Necesita un rol con permiso y es solo para la base de pruebas.
- Las filas que siembran las migraciones se conservan o se reponen igual que antes.
- `DELETE` deja el archivo de la tabla con tamaño, así que vuelve a entrar en la limpieza siguiente. Cuesta poco.

## Consecuencias

- El tiempo depende de lo que hace cada prueba y no del tamaño del esquema.
- La limpieza tiene más lógica que un `TRUNCATE` y necesita sus propias pruebas.
- Los proyectos existentes no cambian solos: cada uno adapta su utilidad de pruebas.

## Para aceptarlo

Los 4 ms salen de una medición aislada. Falta aplicarlo en ese monorepo, comparar la suite completa antes y
después, y anotar aquí el tiempo real y el número de procesos elegido.

## Alternativas consideradas

- **Transacción con `ROLLBACK` por prueba**: es rápida, pero no sirve para código que abre sus propias
  transacciones o usa varias conexiones.
- **Clonar la base en cada prueba**: 120 a 300 ms por copia, más lo que tarda borrarla.
- **Más procesos sin tocar la limpieza**: reparte el mismo trabajo y satura Postgres.
- **Reemplazar la base por dobles**: deja sin probar consultas, permisos y restricciones.
