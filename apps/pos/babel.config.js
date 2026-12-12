module.exports = function (api) {
  api.cache(true);
  return {
    presets: [['babel-preset-expo', { jsxImportSource: 'nativewind' }], 'nativewind/babel'],
    // Migrasi Drizzle (.sql) di-bundle sebagai string.
    plugins: [['inline-import', { extensions: ['.sql'] }]],
  };
};
