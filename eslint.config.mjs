import js from '@eslint/js';
import globals from 'globals';

export default [
  js.configs.recommended,
  { files: ['public/js/**'], languageOptions: { globals: globals.browser } },
  { files: ['src/**'], languageOptions: { globals: globals.serviceworker } },
  { files: ['scripts/**', 'tests/**'], languageOptions: { globals: globals.node } },
  { files: ['tests/browser/**'], languageOptions: { globals: globals.browser } },
  {
    // The tests in tests/logic play the game without a page or a graphics card.
    files: ['public/js/{entities,game,player,world}/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['**/ui/dom.js'], message: 'Show things on the page through ui/, for example Hud.' },
            {
              group: ['**/render/renderer.js', '**/render/postprocessing.js', '**/render/quality.js'],
              message: 'The rules of the game must not need WebGL.',
            },
          ],
        },
      ],
    },
  },
];
