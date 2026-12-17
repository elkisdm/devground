import { defineConfig } from 'vitest/config';

/**
 * Shared Vitest config for devground packages.
 *
 * Authored as plain ESM (.mjs) so it can be imported at config-load time by
 * any supported Node version (un config .ts no carga de forma fiable en todas las versiones soportadas). Node
 * environment, no globals, and an opt-in v8 coverage profile.
 *
 * For autoUpdate, use defineConfig and spread the shared settings outside thresholds.
 */
/**
 * Rutas críticas (ADR-0012). El preset define los mínimos iniciales.
 * Con autoUpdate, Vitest reescribe el config del proyecto de forma estática.
 * Si el glob llega por spread, falla con TypeError al actualizar una métrica.
 * El CLI escribe el glob y sus umbrales como literales para que puedan subir
 * hasta el tope del proyecto (ADR-0025).
 */
export const CRITICAL_GLOBS =
  '**/{payments,pricing,billing,checkout,commission,refund,auth,session,leads,webhooks,risk}/**';

export const CRITICAL_THRESHOLDS = {
  [CRITICAL_GLOBS]: { lines: 90, functions: 90, statements: 90, branches: 85 },
};

export default defineConfig({
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
    environment: 'node',
    globals: false,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      include: ['src/**/*.{ts,tsx}'],
      exclude: [
        'src/**/*.test.ts',
        'src/**/*.test.tsx',
        'src/**/*.d.ts',
        '**/dist/**',
        '**/node_modules/**',
        '**/*.config.*',
      ],
      // Solo se exigen con --coverage. Aquí el spread es seguro porque el
      // preset no activa autoUpdate. El CLI reemplaza thresholds por completo.
      thresholds: {
        ...CRITICAL_THRESHOLDS,
      },
    },
  },
});
