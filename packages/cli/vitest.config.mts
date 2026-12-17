import { defineConfig } from 'vitest/config';
import base from '@devground/vitest-config';

// El ratchet conserva los pisos que ya superan el tope (ADR-0025).
const TOPE = 90;

export default defineConfig({
  ...base,
  test: {
    ...base.test,
    coverage: {
      ...base.test.coverage,
      thresholds: {
        '**/{payments,pricing,billing,checkout,commission,refund,auth,session,leads,webhooks,risk}/**':
          {
            lines: 90,
            functions: 90,
            statements: 90,
            branches: 85,
          },
        autoUpdate: (nuevo, previo) => Math.max(previo, Math.min(TOPE, nuevo)),
        lines: 88.39,
        functions: 91.2,
        branches: 88.06,
        statements: 89.19,
      },
    },
  },
});
