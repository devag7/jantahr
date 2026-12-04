import nextCoreWebVitals from 'eslint-config-next/core-web-vitals';

// Next 16 removed `next lint`; this is the same `next/core-web-vitals` rule set for the ESLint CLI (`npm run lint`).
const config = [
  { ignores: ['.next/**', 'node_modules/**', 'out/**', 'build/**', 'next-env.d.ts', 'public/**'] },
  ...nextCoreWebVitals,
  {
    // eslint-plugin-react-hooks 7 (with eslint-config-next 16) adds React Compiler rules. This app does not use the
    // compiler, and the patterns they flag (setState in a mount effect, Date.now() for a label, the latest-callback
    // ref) worked the same under Next 14. They stay visible as warnings until those components are reworked.
    rules: {
      'react-hooks/set-state-in-effect': 'warn',
      'react-hooks/purity': 'warn',
      'react-hooks/refs': 'warn',
      'react-hooks/immutability': 'warn',
    },
  },
];

export default config;
