---
'@devground/sdd': patch
'@devground/husky-config': patch
---

`pruebas.sh` nombra los paquetes afectados donde no corrió ninguna prueba en vez de decir «Todo verde». El brief de spec-flow y el aviso del hook `pre-push` dejan de pedir pruebas solo para alcanzar el porcentaje de cobertura (ADR-0052).
