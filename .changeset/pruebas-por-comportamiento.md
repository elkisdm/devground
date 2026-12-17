---
'@devground/agents-md': minor
'@devground/sdd': minor
'@devground/architecture-guide': patch
---

Las reglas de pruebas piden probar comportamientos en vez de cada función, aplicar TDD según el tipo de cambio y no debilitar pruebas ni umbrales para que una corrida pase. Una prueba que falla y después pasa sola se trata como sospechosa, no como intermitente (ADR-0052). Los `AGENTS.md` existentes no cambian.
