---
'@devground/husky-config': minor
---

`devground-arquitectura` (piloto, ADR-0054): el `pre-commit` frena archivos sobre 1.000 líneas de código y ciclos nuevos, con una línea base que solo baja. Solo actúa en proyectos con `arquitectura/config.json` (`devground-arquitectura iniciar`), y un error del medidor nunca impide un commit. Los hooks ya instalados no cambian.
