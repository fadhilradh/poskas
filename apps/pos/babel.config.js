module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    // Migrasi Drizzle (.sql) di-bundle sebagai string.
    plugins: [['inline-import', { extensions: ['.sql'] }]],
  };
};
