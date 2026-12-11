import js from '@eslint/js';
import eslintReact from '@eslint-react/eslint-plugin';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import playwright from 'eslint-plugin-playwright';
import reactHooks from 'eslint-plugin-react-hooks';
import sonarjs from 'eslint-plugin-sonarjs';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';

export default defineConfig(
  globalIgnores(['dist', 'dev-dist', 'coverage', 'playwright-report', 'test-results']),
  js.configs.recommended,
  tseslint.configs.strictTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: { allowDefaultProject: ['*.mjs'] },
        tsconfigRootDir: import.meta.dirname,
      },
    },
    plugins: { sonarjs },
    rules: {
      complexity: ['error', 15],
      'sonarjs/cognitive-complexity': ['error', 15],
      'no-restricted-syntax': [
        'error',
        {
          selector: 'TSEnumDeclaration[const=true]',
          message: 'Use a union or a plain object, not const enum.',
        },
        {
          selector: "CallExpression[callee.property.name='sort']",
          message: 'Use toSorted(); sort() mutates the array.',
        },
      ],
    },
  },
  {
    files: ['src/**/*.tsx'],
    extends: [
      reactHooks.configs.flat.recommended,
      eslintReact.configs['strict-type-checked'],
      jsxA11y.flatConfigs.strict,
    ],
    rules: {
      '@eslint-react/no-leaked-conditional-rendering': 'error',
      '@eslint-react/dom-no-unsafe-target-blank': 'error',
    },
  },
  { files: ['tests/**'], extends: [playwright.configs['flat/recommended']] },
  // The Steiger plugin types import @steiger/toolkit, which is not installable with Vitest 5.
  { files: ['steiger.config.ts'], extends: [tseslint.configs.disableTypeChecked] },
);
