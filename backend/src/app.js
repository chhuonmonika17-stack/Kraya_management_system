const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { clientUrl, isProduction, forceHttps: httpsOnly, trustProxy } = require('./config/env');
const routes = require('./routes');
const ApiError = require('./utils/ApiError');
const errorHandler = require('./middleware/errorHandler');
const { apiLimiter } = require('./middleware/rateLimiter');
const { forceHttps, serveWebsite } = require('./middleware/website');

const app = express();

app.set('trust proxy', trustProxy);
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        'img-src': ["'self'", 'data:', 'blob:'], // photos are shown from blob: addresses
        'style-src': ["'self'", "'unsafe-inline'"], // Element Plus sets inline styles
        'font-src': ["'self'", 'data:'],
        'frame-ancestors': ["'none'"],
        'upgrade-insecure-requests': httpsOnly ? [] : null,
      },
    },
    strictTransportSecurity: httpsOnly,
    xFrameOptions: { action: 'deny' },
  }),
);
app.use((req, res, next) => {
  res.set('Permissions-Policy', 'camera=(self), microphone=(), geolocation=()'); // camera: QR check-in
  next();
});
if (httpsOnly) app.use(forceHttps);
app.use(cors({ origin: clientUrl, credentials: true, exposedHeaders: ['Content-Disposition'] }));
app.use(express.json({ limit: '200kb' }));
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store'); // personal data must not stay in shared computers' caches
  next();
});
app.use('/api', apiLimiter, routes);
app.use('/api', (req, res, next) => next(new ApiError(404, 'Route not found')));
if (isProduction) app.use(serveWebsite());
app.use((req, res, next) => {
  next(new ApiError(404, 'Route not found'));
});
app.use(errorHandler);

module.exports = app;
