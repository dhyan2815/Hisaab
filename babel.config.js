module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    // drizzle/migrations.js imports the generated .sql files as strings.
    plugins: [['inline-import', { extensions: ['.sql'] }]],
  };
};
