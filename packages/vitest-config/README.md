# @devground/vitest-config

Shared [Vitest](https://vitest.dev) configuration for devground packages.

## Install

```bash
pnpm add -D @devground/vitest-config vitest
```

In the monorepo:

```json
{
  "devDependencies": {
    "@devground/vitest-config": "workspace:*"
  }
}
```

## Usage

Extend it with `mergeConfig` so you keep the shared defaults and can override
per package:

```ts
// vitest.config.ts
import { mergeConfig, defineConfig } from 'vitest/config';
import shared from '@devground/vitest-config';

export default mergeConfig(
  shared,
  defineConfig({
    // package-specific overrides go here
  }),
);
```

Or re-export it directly when no overrides are needed:

```ts
export { default } from '@devground/vitest-config';
```

## What it sets

- `environment: 'node'`
- `globals: false` — import test APIs explicitly from `vitest`
- `include: ['src/**/*.test.{ts,tsx}']` (tests `.tsx` corren con environment `node`; para componentes con DOM usa `// @vitest-environment jsdom` o sobreescribe `environment`)
- coverage `include: ['src/**/*.{ts,tsx}']` — código fuera de `src/` (p. ej. `app/`, `lib/`) no se mide salvo que sobreescribas `include`
- v8 coverage profile (`text` + `html` reporters) that excludes build output,
  declarations, configs and the test files themselves

Coverage is opt-in: the v8 provider only loads when you pass `--coverage`, so a
plain `vitest run` works even without `@vitest/coverage-v8` installed.

## Fix an existing coverage ratchet

Vitest rewrites thresholds directly in your config. A spread hides the critical
glob from the rewriter and causes a `TypeError` when coverage improves.

In `vitest.config.mjs`, keep `defineConfig` and the spreads for `base`, `base.test`
and `base.test.coverage`. Apply these changes and keep your existing global floors.

```diff
-import base, { CRITICAL_THRESHOLDS } from '@devground/vitest-config';
+import base from '@devground/vitest-config';
+
+const TOPE = 90;

       thresholds: {
-        ...CRITICAL_THRESHOLDS,
-        autoUpdate: true,
+        '**/{payments,pricing,billing,checkout,commission,refund,auth,session,leads,webhooks,risk}/**': {
+          lines: 90,
+          functions: 90,
+          statements: 90,
+          branches: 85,
+        },
+        autoUpdate: (nuevo, previo) => Math.max(previo, Math.min(TOPE, nuevo)),
```

Run `pnpm test:coverage` with Vitest 5 or later. Adjust `TOPE` per project.
Higher floors stay in place. Vitest 3 ignores the cap function.
