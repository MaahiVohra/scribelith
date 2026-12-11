export default {
  extends: ['stylelint-config-standard'],
  rules: {
    'at-rule-no-unknown': [
      true,
      { ignoreAtRules: ['theme', 'custom-variant', 'utility', 'variant'] },
    ],
    'import-notation': 'string',
    'color-no-hex': true,
    'declaration-no-important': true,
  },
  overrides: [{ files: ['src/shared/ui/tokens.css'], rules: { 'color-no-hex': null } }],
};
