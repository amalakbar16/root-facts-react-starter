import daStyle from 'eslint-config-dicodingacademy';
import pluginReact from 'eslint-plugin-react';
import * as importXPlugin from 'eslint-plugin-import-x';

export default [
  { ignores: ['**/node_modules/', '**/dist/', '**/public/'] },
  daStyle,
  {
    files: ['**/*.{js,jsx}'],
    plugins: {
      react: pluginReact,
      'import-x': importXPlugin,
    },
    languageOptions: {
      parserOptions: {
        ecmaVersion: 'latest',
        sourceType: 'module',
        ecmaFeatures: {
          jsx: true,
        },
        babelOptions: {
          presets: ['@babel/preset-react'],
        },
      },
    },
    settings: {
      react: {
        version: 'detect',
      },
    },
    rules: {
      ...pluginReact.configs.recommended.rules,
      'react/react-in-jsx-scope': 'off',
      'react/prop-types': 'off',
      'camelcase': 'off',
      'no-unused-vars': 'warn',
      'import-x/no-unused-modules': ['warn', {
        unusedExports: true,
        missingExports: false,
        ignoreExports: [
          'src/main.jsx',
          'vite.config.js',
          'eslint.config.mjs',
          'src/hooks/useAppState.js',
          'src/services/CameraService.js',
          'src/services/DetectionService.js',
          'src/services/RootFactsService.js',
        ],
      }],
    },
  },
];
