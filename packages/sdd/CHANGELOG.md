# @devground/sdd

## 2.2.0

### Minor Changes

- 36b606e: Las reglas de pruebas piden probar comportamientos en vez de cada función, aplicar TDD según el tipo de cambio y no debilitar pruebas ni umbrales para que una corrida pase. Una prueba que falla y después pasa sola se trata como sospechosa, no como intermitente (ADR-0052). Los `AGENTS.md` existentes no cambian.

### Patch Changes

- 5a48c26: `pruebas.sh` nombra los paquetes afectados donde no corrió ninguna prueba en vez de decir «Todo verde». El brief de spec-flow y el aviso del hook `pre-push` dejan de pedir pruebas solo para alcanzar el porcentaje de cobertura (ADR-0052).

## 2.1.1

### Patch Changes

- 9c8906c: La plantilla de Vitest ya no se cae con «Cannot set properties of undefined» cuando hay rutas críticas bien cubiertas, y el ratchet sube solo hasta 90 %. Los pisos mayores se conservan. Los proyectos existentes no se tocan: la receta está en el README de `@devground/vitest-config`.
  pruebas.sh ya no dice «Todo verde» si la corrida falló, si un reporte está dañado o si no corrió ninguna prueba.
  `devground-orchestration` instala también `plantillas/encargo-reglas.md`.
  El hook pre-push ya no afirma que el CI va a rechazar el push.

## 2.1.0

### Minor Changes

- fa344b9: spec-flow 0.10: el ejecutor crítico se asigna solo por invariante nombrado, con escalón `ejecutor` de esfuerzo `high` y un carril de ejecutores externos con respaldo interno (ADR-0049).
  La capa de orquestación suma `encargar.py`, el gate `delegacion-gate.py` y la medición `delegacion-medicion.py`, con parámetros en `delegacion.json`.

## 2.0.1

### Patch Changes

- 060e4ec: `engines.node` ahora es `>=22.22.1`. El mínimo real ya era ese, porque lint-staged 17 exige `>=22.22.1` (y commitlint 21 `>=22.12.0`); con Node 22.0 a 22.22.0 la instalación fallaba con ERESOLVE. Ahora lo declaramos para que el error sea claro. Además se actualizan dependencias (commander 15.1) y las de desarrollo para cerrar avisos de `pnpm audit`.

## 2.0.0

### Major Changes

- e124d86: Sube el mínimo de Node a 22 (`engines.node` pasa de `>=20` a `>=22`) y se prueba en CI con Node 22 y 24. Node 20 salió de soporte en abril de 2026. Si usas Node 20, quédate en la versión anterior o actualiza Node.

### Minor Changes

- 007fbdc: spec-flow 0.9: Definition of Ready para Tier 2–3, línea `Origen` en el brief, plantilla de PRD para iniciativas y DoD del producto (`docs/definition-of-done.md`) sumado al closing check (ADR-0043). El ruteo de modelos lo manda la definición de cada agente, no `policy.json` (ADR-0044). El registro en Pauta sale del núcleo y pasa a un overlay opcional (`~/.claude/spec-flow-overlay.md` o `docs/process/spec-flow-overlay.md`, ADR-0046). Los agentes `ejecutor*` declaran sus herramientas y tienen prohibido hacer push, merge, deploy o publicar. La regla `CLAUDE.rule.md` queda alineada con ADR-0040.

## 1.7.1

### Patch Changes

- be63914: El design gate de spec-flow pregunta en qué capa vive cada valor configurable nuevo (código, env, flag o config en DB), según ADR-0012 de la knowledge base.

## 1.7.0

### Minor Changes

- 38cfdcf: spec-flow 0.8 (ADR-0040): en Tier 2–3 el brief lleva un plan de ejecución con agente, modelo y esfuerzo por tarea (`ejecutor-mecanico` haiku·low, `ejecutor` sonnet·medium, `ejecutor-critico` opus·high; máximo 5), el loop principal orquesta e integra, y al cerrar un cambio sugiere seguir en una sesión nueva. El instalador ahora instala los tres ejecutores junto con la skill.

## 1.6.0

### Minor Changes

- 28cb323: spec-flow 0.7 (ADR-0039): el code review deja de correr por defecto y pasa a ser opt-in (una sola pasada cuando se pide). El cierre es un chequeo de conformidad contra la spec, y el pre-mortem suma Consumidores, Datos reales, Variantes y Afirmaciones (Tier 1 con versión mínima). dev-metrics ya no cuenta un spec 0.7 sin review como "sin cierre" y toma `tests` del evento spec.

## 1.5.0

### Minor Changes

- 913aeef: spec-flow pasa a v0.6: pre-mortem en la spec y cota al ciclo de revisión (ADR-0037), extendiendo el ADR-0036 que puso el review en la Definition of Done.

  La medición del 2026-09-14 mostró por qué los hallazgos por cambio no bajaban: en 73 sesiones con `/code-review` el 44% iteró dos o más veces (máximos de 18 y 14 pasadas), y desde la tercera pasada la mayoría de los hallazgos eran consecuencia de los arreglos de la anterior. La spec no escribía lo que el revisor iba a buscar, y el bucle no tenía cota.
  - **Pre-mortem** (Tier 2+): cinco filas en el brief — caminos, fallas, invariantes → test, simetrías, reutilización — cada una espejo de un ángulo del revisor, respondidas antes de codificar.
  - **Design gate** (Step 3.6): la spec se revisa con esa checklist antes del primer Edit; en Tier 3 se propone delegarla a `planner`.
  - **Tests verificados en ambos sentidos**: un test que protege una guarda cuenta solo si se le vio fallar con el arreglo revertido; los fakes llevan contrato. Valor nuevo `tests:"verified"`.
  - **Review como puerta, no bucle**: pasada 1 → agrupar por causa raíz → cerrar todo con un ledger → pasada 2 (alcance por tier) → regla de parada por hallazgos inducidos → pasada 3 máxima y última.
  - **Telemetría en dos eventos**: el evento `spec` (tras el design gate, commiteado con el cambio) gana `premortem: {na}` y `spec_review`; un evento `review` nuevo (al cerrar el bucle, commiteado con los arreglos, unido por `change`) lleva `passes`, `findings` (solo la primera pasada), `findings_capped`, `found_total`, `induced`, `resolved`, `open` (la deuda, explícita), `redesigned` y `tests`. Un `spec` sin `review` es una revisión que nunca cerró.

  `@devground/dev-metrics` discrimina los eventos por `event` (las reversiones ya no se cuentan como specs de Tier 0), rechaza conteos que no sean enteros no negativos (un `"pending"` deja de valer cero) y añade el bloque "Review loop": por repo, con mediana entre repos y el n de cada métrica; los hallazgos censurados por el tope del revisor se reportan aparte y nunca entran en una media. La comparación central — hallazgos de primera pasada con pre-mortem contra la línea base 0.5 — es la medición que puede refutar v0.6.

## 1.4.0

### Minor Changes

- c8e9718: spec-flow pasa a v0.5: el code review es parte de la Definition of Done (ADR-0036), extendiendo el ADR-0029 que puso ahi los tests.

  Los tests prueban que el codigo hace lo que la spec dijo. No pueden decirte que la spec estaba incompleta, que el cambio rompio un invariante que nadie escribio, o que duplica algo tres modulos mas alla — porque el test se derivo de la misma spec incompleta. Eso lo encuentra un review, y en la practica **siempre** encuentra algo.

  Escalado por tier, como todo en la skill: Tier 0 ninguna, Tier 1 `/code-review medium`, Tier 2 `high`, Tier 3 `max` o deepcheck si cruza modulos. La regla de cierre: corre la revision del tier y cierra todos los hallazgos — arreglandolos, o con una linea que diga por que no es real o no es ahora. No compite con `/code-review` ni con deepcheck: los **agenda**.

  La pieza que importa es la telemetria. El evento `spec` gana `"review": {level, findings, resolved}`, y `dev-metrics` lo parsea tolerando las tres formas que toma (ausente en eventos previos, `"n/a"`, o el objeto). Es el tercer gauge y responde lo que los otros dos no pueden: **¿los cambios estan saliendo mas limpios?** Los hallazgos por cambio deberian bajar con el tiempo; si no bajan, spec-flow produce briefs que parecen completos y no lo son. `findings > resolved` es deuda, y esta pensado para verse.

## 1.3.0

### Minor Changes

- 81b0357: Delegation to subagents is now opt-in per request, not a session default (ADR-0030).
  `CLAUDE.rule.md` splits into two bullets — a base rule that never delegates and an
  add-on that only applies once the orchestration hooks are registered — and the
  installer warns that pasting the add-on without the hooks delegates on every request.
  The `orchestration/` README documents the measured post-mortem: 232 unrequested
  subagent launches in 4 days with the hooks already off, caused by the rule text alone.

### Patch Changes

- 4d30fdb: La capa `orchestration/` documenta el ruteo de modelo al delegar: la llamada a un subagente lleva `model` explícito por naturaleza de la tarea (búsqueda → sonnet, mecánico → haiku, lógica → sonnet, juicio → opus). Es un bullet condicional: no ordena delegar, solo abarata lo que ya se decidió delegar (ADR-0031).

## 1.2.0

### Minor Changes

- bec5e6a: spec-flow v0.4: tests as part of the Definition of Done by tier (Step 4 DoD,
  required Tests section in the brief from Tier 1, hardened orchestration agents)
  - `tests` signal in the spec telemetry event (backward-compatible). Skill
    internal version bumped 0.3 → 0.4.

## 1.1.2

### Patch Changes

- 8ce7b98: orchestrator-gate: resolve the session model from the transcript.

  The previous fail-closed fix (03b66cf) was inert. Hook events never carry
  current_model — verified against real payloads captured from the hook itself on
  Claude Code 2.1.210, where the event keys are cwd, effort, hook_event_name,
  permission_mode, prompt_id, session_id, tool_input, tool_name, tool_use_id and
  transcript_path — and the fallback read `.model` from ~/.claude/settings.json,
  which is null whenever the model is picked with /model instead of pinned in
  settings. Both hooks therefore saw an empty model and let every event through:
  the gate never fired once.

  Both hooks now resolve the model from the transcript: the last `assistant` entry
  with isSidechain != true, field .message.model. The tool_use entry is persisted
  before the tool executes, so the model is always available at PreToolUse. If the
  model still cannot be determined, the gate applies the rule instead of allowing
  (reads are unaffected — only mutations are denied). current_model is still read
  first in case the harness reintroduces it.

## 1.1.1

### Patch Changes

- 6ca4aa7: El gate de orquestación ahora falla-cerrado cuando jq no está instalado: en vez
  de dejar pasar todo en silencio (fail-open), emite un deny pidiendo instalar jq.
  En máquinas con jq el comportamiento no cambia. setup-orchestration valida que el
  directorio orchestration/ exista en el paquete antes de copiarlo y aborta con
  mensaje claro si falta. Se amplió gate.test.sh para cubrir las ramas MCP
  mutante/read-only, el allowlist de file-ops en el scratchpad, el stripping de
  comillas y el nuevo caso de jq ausente.

## 1.1.0

### Minor Changes

- 617adfe: Ship the orchestration hard-rule as an installable, versioned layer.

  Adds the `devground-orchestration` installer (gate + context hooks and the
  planner/planner-deep/ejecutor agents) plus a `sync-orchestration` script, so the
  Fable/Opus orchestration rule that lived only in a single machine's ~/.claude is now
  reproducible for the team. Executes the bus-factor commitment of ADR-0026 §4; the
  full tier model is documented in ADR-0027 (supersedes ADR-0022). Additive: no
  existing behaviour changes.

### Patch Changes

- 03b66cf: orchestrator-gate: fail-closed and correct subagent detection.

  Two fixes to the shipped hooks: (1) when a hook event lacks current_model the
  gate now falls back to the model configured in ~/.claude/settings.json and
  lowercases it before matching — previously such events bypassed the gate
  entirely; (2) subagent tool calls are now recognized by the agent_id field in
  the event payload (transcript_path always points at the main session, so the
  path-based pattern never matched; it remains as a fallback).

## 1.0.0

### Major Changes

- 48dd01b: Declare the package stable at 1.0.0 (ADR-0026, consolidation phase).

  No behaviour changes: the bump is the semver commitment itself. From 1.0.0 on,
  any breaking change to the `devground-sdd` installer, the spec-flow skill
  contract (tiers, telemetry events) or the installed file layout requires a
  major release. Internal adoption depends on this package; `0.x` no longer
  reflects its contract.

### Minor Changes

- 56d7f96: Rebalance simétrico de spec-flow (v0.3): la skill ahora mide los **dos** modos de fallo, no solo la sobre-interrogación.
  - **Telemetría bidireccional**: nuevo evento `assumption_reversed` en `.spec-flow/events.jsonl` como contrapeso de calidad al `questions_asked` (mata el Goodhart de "preguntar 0 = éxito"). Se añade el campo `assumptions` y un discriminador `event` (ausente ⇒ `"spec"`, compatible con eventos previos).
  - **Tier 0 deja de emitir telemetría**: honra su promesa de "no artifacts"; la telemetría corre de Tier 1 en adelante.
  - **Prime Directive simétrico**: nueva sección "The opposite failure" y anti-patrón espejo contra inferir con confianza y equivocarse.
  - **Codemap degradado** de obligatorio a default fuerte (su uso real medido es marginal).
  - El evento de reversión lleva un `task_id` opcional que lo liga al `decisions.jsonl` de model-orchestrator, para atribuir el retrabajo al modelo asignado.

## 0.3.0

### Minor Changes

- 591bac2: Sincroniza spec-flow a v0.3. La skill ahora:
  - Cuida el fallo opuesto a la sobre-interrogación: **inferir con confianza y equivocarse** en
    un desconocido de alto impacto. `questions_asked = 0` deja de ser la meta; la meta es el
    número correcto de preguntas para el riesgo del cambio.
  - Telemetría **bidireccional**: además del evento `spec`, emite `assumption_reversed` cuando
    un supuesto inferido resulta equivocado, para que "preguntó 0 y construyó lo incorrecto" no
    puntúe igual que una corrida limpia. Tier 0 deja de emitir eventos.
  - **Step 3.5** (opcional, Tier 2-3): emite un `tasks.json` machine-readable para orquestar las
    tareas por complejidad con model-orchestrator.
  - **Step 0** relajado: leer el codemap es un default fuerte, ya no un mandato rígido.

## 0.2.0

### Minor Changes

- 8bbaffa: Add `@devground/sdd`: packages the spec-flow intake skill with a `devground-sdd`
  installer (project-level `.claude/skills/spec-flow/`, or `--global`). Step 0 now makes
  reading `docs/codemap.md` mandatory when present.

  dev-metrics: add `orientation` command (orientation cost = output tokens before the
  first edit, plus a size-robust share and a codemap-payoff comparison restricted to
  codemap-having repos) and `spec-flow-impact` (segments spec-flow vs same-repo pre-rollout
  control with strict detectors, baseline-relative aggregation, and recency-matched control).
