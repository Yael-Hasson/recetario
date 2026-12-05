const base = require('./app.json');

// EXPO_BASE_URL (p. ej. "/recetario") solo se define al compilar para GitHub Pages.
// En desarrollo local queda vacío y la app sirve desde la raíz.
const baseUrl = (process.env.EXPO_BASE_URL || '').replace(/\/+$/, '');

module.exports = () => ({
  ...base.expo,
  experiments: {
    ...base.expo.experiments,
    ...(baseUrl ? { baseUrl } : {}),
  },
});
