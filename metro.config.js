const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
config.resolver.sourceExts.push('sql'); // drizzle migrations
config.resolver.assetExts.push('wasm'); // expo-sqlite web worker

// expo-sqlite's sync API on web needs SharedArrayBuffer, which needs a cross-origin isolated page.
config.server.enhanceMiddleware = (middleware) => (req, res, next) => {
  res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  // Phone-simulator extensions show the app in a frame whose parent isn't isolated; this isolates the frame itself (Chrome, Edge).
  res.setHeader('Document-Isolation-Policy', 'isolate-and-credentialless');
  middleware(req, res, next);
};

module.exports = config;
