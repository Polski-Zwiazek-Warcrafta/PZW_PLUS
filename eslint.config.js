import stylistic from '@stylistic/eslint-plugin';
import tsParser from '@typescript-eslint/parser';
import vueParser from 'vue-eslint-parser';

const functions = [
  'function',
  { selector: 'ExportNamedDeclaration[declaration.type="FunctionDeclaration"]' },
  { selector: 'ExportDefaultDeclaration[declaration.type="FunctionDeclaration"]' },
  {
    selector:
      'VariableDeclaration:has(VariableDeclarator > :matches(ArrowFunctionExpression, FunctionExpression))',
  },
  {
    selector:
      'ExportNamedDeclaration:has(VariableDeclarator > :matches(ArrowFunctionExpression, FunctionExpression))',
  },
  { selector: 'ExpressionStatement:has(CallExpression > ArrowFunctionExpression)' },
];

export default [
  { ignores: ['**/.history/**', '**/dist/**', '**/coverage/**'] },
  {
    files: ['**/*.{js,ts,vue}'],
    languageOptions: { parser: tsParser },
    plugins: { '@stylistic': stylistic },
    rules: {
      '@stylistic/padding-line-between-statements': [
        'error',
        { blankLine: 'always', prev: functions, next: '*' },
        { blankLine: 'always', prev: '*', next: functions },
      ],
      '@stylistic/lines-between-class-members': ['error', 'always'],
    },
  },
  {
    files: ['**/*.vue'],
    languageOptions: { parser: vueParser, parserOptions: { parser: tsParser } },
  },
];
