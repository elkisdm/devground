---
'devground-init': minor
'@devground/vitest-config': patch
'@devground/sdd': patch
'@devground/husky-config': patch
---

La plantilla de Vitest ya no se cae con «Cannot set properties of undefined» cuando hay rutas críticas bien cubiertas, y el ratchet sube solo hasta 90 %. Los pisos mayores se conservan. Los proyectos existentes no se tocan: la receta está en el README de `@devground/vitest-config`.
pruebas.sh ya no dice «Todo verde» si la corrida falló, si un reporte está dañado o si no corrió ninguna prueba.
`devground-orchestration` instala también `plantillas/encargo-reglas.md`.
El hook pre-push ya no afirma que el CI va a rechazar el push.
