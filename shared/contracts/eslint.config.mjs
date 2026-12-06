import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['node_modules/', 'src/'] },
  js.configs.recommended,
  { files: ['scripts/**/*.mjs'], languageOptions: { globals: globals.node } },
];
