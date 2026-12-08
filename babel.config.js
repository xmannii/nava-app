const babelPresetExpo = require.resolve('babel-preset-expo', {
  paths: [require.resolve('expo')],
});

module.exports = function (api) {
  api.cache(true);
  return {
    presets: [
      [babelPresetExpo, { jsxImportSource: 'nativewind' }],
      'nativewind/babel',
    ],
    plugins: ['./babel/lucide-direct-imports'],
  };
};
