# devground-init

## 2.1.0

### Minor Changes

- 9c8906c: La plantilla de Vitest ya no se cae con «Cannot set properties of undefined» cuando hay rutas críticas bien cubiertas, y el ratchet sube solo hasta 90 %. Los pisos mayores se conservan. Los proyectos existentes no se tocan: la receta está en el README de `@devground/vitest-config`.
  pruebas.sh ya no dice «Todo verde» si la corrida falló, si un reporte está dañado o si no corrió ninguna prueba.
  `devground-orchestration` instala también `plantillas/encargo-reglas.md`.
  El hook pre-push ya no afirma que el CI va a rechazar el push.

### Patch Changes

- @devground/logger@1.0.1

## 2.0.4

### Patch Changes

- 7abfd8e: Al reinstalar, si la skill que ya tienes no coincide con la del paquete (una versión anterior o cambios tuyos), el instalador lo avisa, dice qué archivos difieren y cómo actualizar: borrar `.claude/skills/rueditas/` y correr `npx @devground/rueditas`. Tu progreso en `.devground/rueditas.md` se conserva. No se sobrescribe nada sin que lo decidas. `devground-init` repite el aviso en vez de solo marcarla como omitida.

## 2.0.3

### Patch Changes

- 060e4ec: `engines.node` ahora es `>=22.22.1`. El mínimo real ya era ese, porque lint-staged 17 exige `>=22.22.1` (y commitlint 21 `>=22.12.0`); con Node 22.0 a 22.22.0 la instalación fallaba con ERESOLVE. Ahora lo declaramos para que el error sea claro. Además se actualizan dependencias (commander 15.1) y las de desarrollo para cerrar avisos de `pnpm audit`.
- Updated dependencies [060e4ec]
  - @devground/logger@1.0.1

## 2.0.2

### Patch Changes

- bd6e3d1: Los instaladores de eslint, prettier, vitest, commitlint y lint-staged reconocen todas las variantes de config que cada herramienta carga (`.eslintrc*`, `.prettierrc*`, `vitest.config.ts`, `vite.config.*` con `test`, `.commitlintrc*`, `.lintstagedrc*`, claves de package.json), y ya no instalan dependencias ni escriben una config competidora.
- a5ee105: El preset de Vitest ahora incluye `.tsx`: `test.include` pasa a `src/**/*.test.{ts,tsx}` y `coverage.include` a `src/**/*.{ts,tsx}`. Al actualizar, el porcentaje medido puede bajar (los componentes ahora cuentan) y romper el ratchet, y los tests `.test.tsx` que antes no corrían ahora corren con environment `node`. Para volver a los globs anteriores, sobreescribe `test.include` y `test.coverage.include` en tu config con `src/**/*.test.ts` y `src/**/*.ts`.

  `devground-init` detecta al instalar las raíces de código del proyecto (`src`, `app`, `lib`, `components`, `packages/*/src`) y escribe los globs de test y cobertura con esas raíces (`{ts,tsx}` en TypeScript, `{js,jsx}` en JavaScript) en vez de mirar solo `src/`.
  - @devground/logger@1.0.0

## 2.0.1

### Patch Changes

- 78474c3: `devground-init` funciona a la primera en un proyecto nuevo: los instaladores que delegan en otro paquete (husky, AGENTS.md, guía de arquitectura, ui-conventions y rueditas) ahora llaman a `npx --yes --package=<paquete> <bin>`, así que ya no fallan cuando el paquete todavía no está en `node_modules`. Antes había que correrlo dos veces.

## 2.0.0

### Major Changes

- e124d86: Sube el mínimo de Node a 22 (`engines.node` pasa de `>=20` a `>=22`) y se prueba en CI con Node 22 y 24. Node 20 salió de soporte en abril de 2026. Si usas Node 20, quédate en la versión anterior o actualiza Node.

### Minor Changes

- dc387a9: Nuevo modo rueditas: una skill de proyecto opt-in que guía a quien construye su primer producto en 5 etapas, explica cada concepto una sola vez y gasta pocos tokens (ADR-0048). Se instala con `devground-init --preset rueditas`, que es todo lo de `full` más la skill; `full`, `--yes` y el modo sin TTY no la instalan. También disponible como `npx @devground/rueditas`. Se apaga diciendo «quita las rueditas», que borra `.claude/skills/rueditas/` y conserva el progreso.

### Patch Changes

- Updated dependencies [e124d86]
  - @devground/logger@1.0.0

## 1.5.0

### Minor Changes

- b5ae9f7: Nuevo subcomando `devground-init machine`: instala el estandar UNA VEZ para toda la maquina en vez de repo por repo (ADR-0034).

  El modelo por proyecto no alcanzaba los repos existentes — adoptar el estandar en uno exige tocar su package.json, su lockfile y su CI, y eso compite con el trabajo real y pierde. Medido: 30 de 42 repos sin el estandar, y 7 de los 8 mas caros sin ningun gate de commits.

  Instala despachadores de hooks en `~/.config/devground/hooks` y apunta ahi el `core.hooksPath` global. Tres decisiones de diseno que lo hacen seguro:

  - **Opt-in por repo**: actua solo si el repo cuelga de una raiz configurada (`~/Developer` por defecto) o tiene un archivo `.devground`. Un `.devground-ignore` lo excluye y gana sobre todo lo demas. Los repos de terceros que clones quedan intactos.
  - **Encadena al hook local**: fijar `core.hooksPath` hace que git deje de leer `.git/hooks/` por completo. Se instalan despachadores incluso para eventos donde devground no agrega nada, para que lo que ya vivia ahi siga corriendo.
  - **Impone solo lo que no depende del ecosistema**: gitleaks y validacion de Conventional Commits en shell puro (la razon de ser del hook: los repos que mas lo necesitan no pueden instalar commitlint). El lint y el formato se DELEGAN a las herramientas del proyecto con `--no-install`, nunca a una version global que formatearia distinto que el CI.

  Se niega a pisar un `core.hooksPath` de otra herramienta. Rollback en una linea: `git config --global --unset core.hooksPath`.

### Patch Changes

- Updated dependencies [8a1907e]
  - @devground/logger@0.3.0

## 1.4.1

### Patch Changes

- e365b10: El config de commitlint se escribe como `commitlint.config.cjs`. Exportaba con `module.exports` dentro de un `.js`, así que en cualquier proyecto con `"type": "module"` el hook `commit-msg` moría al cargarlo. Un `commitlint.config.js` que ya exista se sigue respetando, igual que antes.
- 800b76c: El estándar ya no se instala roto en proyectos de JavaScript puro. Dos fallas que solo aparecían sin TypeScript:

  - `@vitest/coverage-v8` se pedía siempre en su última versión, así que un repo con vitest 3 terminaba con el provider v4 y `test:coverage` moría al arrancar (`does not provide an export named 'BaseCoverageProvider'`). Ahora se alinea al rango de vitest que el proyecto ya declara, y vitest no se vuelve a agregar si ya está.
  - Los globs del `vitest.config.mjs` y del `lint-staged.config.cjs` apuntaban solo a `.ts`/`.tsx`: `vitest run` no encontraba un solo test y el pre-commit no linteaba ni formateaba nada. En proyectos sin TypeScript se escriben los globs `.js` (paquete único y monorepo).

## 1.4.0

### Minor Changes

- 8d7f86c: devground-init ahora reporta honestamente en los resúmenes: los instaladores
  que delegan en un bin (husky, agents-md, architecture-guide, ui-conventions)
  cuentan como "skipped" cuando el bin no escribió nada en un re-run, en vez de
  inflar el tally. El instalador de Vitest ya no agrega el script `test:coverage`
  cuando encuentra un `vitest.config.mjs` propio sin provisionar
  `@vitest/coverage-v8` (evita un script que reventaba en runtime); en ese caso
  agrega solo `test`. En un directorio sin package.json (p. ej. un repo Swift-only)
  el CLI sale limpio con un mensaje claro en vez de correr instaladores JS que
  fallaban con ENOENT. Internamente: las dependencias de dev se instalan en UNA
  sola invocación del package manager (antes hasta 8 seriales), se removió la
  detección de stack Swift muerta, y la lógica de exit codes es ahora una función
  pura testeada.

## 1.3.0

### Minor Changes

- 4c97a43: Add Astro support across the toolkit.

  - `@devground/eslint-config` exposes a new `/astro` entry that wires `eslint-plugin-astro`'s recommended flat config. `eslint-plugin-astro` is declared as an optional peer dependency.
  - `@devground/tsconfig` ships two new presets: `astro.json` (dev, extends `astro/tsconfigs/strict`) and `astro-typecheck.json` (CI, disables `incremental`). `astro` is declared as an optional peer dependency.
  - `devground-init` (CLI) detects Astro projects (presence of `astro` in dependencies, after Next.js and before React) and installs the matching ESLint and TSConfig presets automatically, including a `tsconfig.typecheck.json` variant.
  - `@devground/devground` (meta `devground-setup`) mirrors the same Astro detection and writes the same configs.

  Detection precedence is now `next > astro > react > node`. Astro wins over React because any React component inside an Astro project runs as an island, so the Astro preset is the correct umbrella in that case.

## 1.2.0

### Minor Changes

- bab646a: Add the `ui-conventions` installer: installs `@devground/ui-conventions` and runs its bin,
  only when a React/Next.js frontend is detected. Auto-skips (left untouched) on non-frontend
  (Node/library) stacks.
- 01f15a9: Add the `vitest` installer: scaffolds a `vitest.config.mjs` with a coverage ratchet
  (`autoUpdate: true`, seeded at 0 so it never breaks a low-coverage repo) plus the shared
  preset's critical-path thresholds, and fills in `test`/`test:coverage` scripts without
  overwriting existing ones.

  `@devground/vitest-config` now exports `CRITICAL_GLOBS` + `CRITICAL_THRESHOLDS` (90%
  lines/functions/statements, 85% branches on money/leads/auth paths, ADR-0012) and applies
  them by default.

  `@devground/husky-config` adds a `pre-push` hook that runs `test:coverage` when present
  and warns (never blocks) if coverage falls under the ratchet or critical thresholds;
  `SKIP_COVERAGE=1` opts out. CI enforces the gate hard via `pnpm -r test:coverage`.

## 1.1.0

### Minor Changes

- 01762b2: Fase 5 de la iniciativa iOS/Swift: añade `@devground/swift-ci` (plantillas GitHub Actions + Fastlane Match) y detección de stack Swift en `devground-init` — `detectStack` ahora marca `hasSwift` cuando encuentra `Package.swift`/`.xcodeproj`/`.xcworkspace` y tolera repos Swift sin `package.json` sin fallar (ADR-0021).

## 1.0.4

### Patch Changes

- 3f0d6a1: Fix: in a non-interactive environment (CI, piped stdin, some IDE terminals)
  `devground-init` no longer errors out with a hard exit 1 when no `--preset`/`--yes`
  is given. It now defaults to the full preset and logs that choice. The write-guard
  still skips existing files, so re-running on an already-configured project stays
  safe. Use `--preset agents-only` or `--yes` to choose explicitly.

## 1.0.3

### Patch Changes

- 8cb5936: Arregla bugs que rompían la promesa de uso del CLI (hallados y re-verificados auditando el flujo con @devground/deepcheck):
  - **No sobreescribe tus configs.** Los instaladores de archivo de config (ESLint, Commitlint, TypeScript, lint-staged) ahora respetan un archivo preexistente: lo dejan intacto **y no instalan dependencias**, en vez de truncar tu config mientras dicen haberla respetado. Prettier respeta una clave `"prettier"` previa.
  - **lint-staged queda realmente configurado.** Antes escribía `"lint-staged": "@devground/lint-staged-config"` (un string) en package.json, que lint-staged rechaza en runtime. Ahora escribe `lint-staged.config.cjs` que re-exporta el config compartido.
  - **El código de salida refleja los fallos.** Si algún instalador falla, el CLI reporta el conteo real y sale con código distinto de 0 (antes siempre salía 0, ocultando fallos en CI).
  - **`--version` reporta la versión real** leída del package.json, no un literal hardcodeado.
  - **`--preset` inválido falla con un error claro** (`exit 1`) en vez de caer en silencio al prompt interactivo.
  - **Entornos no interactivos (CI / stdin sin TTY)** ahora exigen `--yes` o `--preset` y fallan con mensaje claro, en vez de salir con éxito habiendo instalado cero herramientas.
  - **Los errores de lectura de package.json** se reportan con su causa real (parse/permisos) en vez de culpar siempre a un manifest ausente.
  - **Docs sincronizadas** con el comportamiento real (tabla del CLI incluye Architecture guide; el inventario lista `lint-staged.config.cjs`).
  - **`package.json` inválido (no-objeto) falla con un error claro.** Un `package.json` que es JSON válido pero no un objeto plano (`[]`, escalar, `null`) ya no causa pérdida de datos (un array pasaba el guard y se truncaba al reescribir), ni un `TypeError` engañoso, ni un falso "archivo ausente". `readPackageJson` ahora valida en la raíz y lanza `package.json is not a valid object (got <tipo>)`.
  - **El resumen final ya no cuenta los instaladores omitidos como exitosos.** Antes "N tool(s) configured successfully" incluía los que se saltaron por config preexistente. Ahora el CLI cuenta `installed` / `skipped` / `failed` por separado y reporta honestamente (ej: "2 configured, 1 skipped (already present)"); el `exit 1` sigue solo si hubo fallos.

## 1.0.2

### Patch Changes

- Updated dependencies [38a68ec]
  - @devground/logger@0.2.0

## 1.0.1

### Patch Changes

- ff712ba: Initial public release of the devground toolkit.

  Publishes the 9 packages to the npm registry for the first time:

  - `@devground/devground` — all-in-one meta-package
  - `@devground/prettier-config` — shared Prettier configuration
  - `@devground/eslint-config` — ESLint flat config (base + Next.js)
  - `@devground/tsconfig` — TypeScript presets (base, next, next-typecheck, node)
  - `@devground/commitlint-config` — conventional commits configuration
  - `@devground/lint-staged-config` — staged-files linting rules
  - `@devground/husky-config` — git hooks setup
  - `@devground/agents-md` — AGENTS.md + multi-agent symlinks
  - `@devground/architecture-guide` — knowledge base + ADR generator
  - `devground-init` — interactive CLI scaffolder

  All packages now expose `publishConfig.access: public`, declare `engines.node >= 20`, and point to the correct GitHub repository (`elkisdm/devground`).
