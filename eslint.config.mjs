import eslint from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: ['dist', 'node_modules', 'coverage', '.turbo', '.codeinsight', 'examples'],
  },
  eslint.configs.recommended,
  ...tseslint.configs.recommended,
);
